import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { Transform } from "node:stream";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { lstat, mkdir, opendir, readFile, realpath, unlink, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, sep } from "node:path";
import { ConflictException, ForbiddenException } from "@nestjs/common";
import type { StorageEntry, StoragePage, StorageProvider } from "../interfaces/storage-provider.js";

function inside(root: string, target: string) {
  const path = relative(root, target);
  return path === "" || (!isAbsolute(path) && path !== ".." && !path.startsWith(`..${sep}`));
}

export class LocalStorageProvider implements StorageProvider {
  constructor(
    private readonly root: string,
    private readonly allowedRoots: string[],
  ) {}

  async existingPath(key: string) {
    if (!isAbsolute(this.root)) throw new ForbiddenException("LOCAL_STORAGE_NOT_ALLOWED");
    const configuredRoots = await Promise.all(
      this.allowedRoots.map((root) => (isAbsolute(root) ? realpath(root).catch(() => null) : null)),
    );
    const root = await realpath(this.root);
    if (root === sep) throw new ForbiddenException("LOCAL_STORAGE_NOT_ALLOWED");
    if (!configuredRoots.some((allowed) => allowed && allowed !== sep && inside(allowed, root))) {
      throw new ForbiddenException("LOCAL_STORAGE_NOT_ALLOWED");
    }
    let current = root;
    for (const segment of key ? key.split("/") : []) {
      const next = join(current, segment);
      const stat = await lstat(next);
      if (stat.isSymbolicLink() || !inside(root, next))
        throw new ForbiddenException("INVALID_STORAGE_PATH");
      current = next;
    }
    if ((await realpath(current)) !== current) throw new ForbiddenException("INVALID_STORAGE_PATH");
    return current;
  }

  async testConnection() {
    const root = await this.existingPath("");
    const directory = await opendir(root);
    await directory.close();
    const temporary = join(root, `.zynema-${randomUUID()}`);
    try {
      await writeFile(temporary, "zynema", { flag: "wx", mode: 0o600 });
      if ((await readFile(temporary, "utf8")) !== "zynema")
        throw new Error("Storage read verification failed");
    } finally {
      await unlink(temporary).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== "ENOENT") throw error;
      });
    }
  }

  async browse(path: string, search: string, cursor?: string): Promise<StoragePage> {
    const root = await this.existingPath(path);
    const offset = cursor && /^\d{1,7}$/.test(cursor) ? Number(cursor) : 0;
    const items: StorageEntry[] = [];
    let matched = 0;
    const query = search.toLowerCase();
    for await (const item of await opendir(root)) {
      if (item.name.startsWith("..") || (!item.isDirectory() && !item.isFile())) continue;
      if (!item.name.toLowerCase().includes(query)) continue;
      if (matched++ < offset) continue;
      if (items.length === 100) return { items, cursor: String(offset + items.length) };
      const metadata = item.isFile() ? await lstat(join(root, item.name), { bigint: true }) : null;
      if (metadata && !metadata.isFile()) continue;
      items.push({
        name: item.name,
        key: path ? `${path}/${item.name}` : item.name,
        kind: item.isDirectory() ? "directory" : "file",
        bytes: metadata?.size.toString() ?? null,
      });
    }
    return { items, cursor: null };
  }

  async createDirectory(path: string) {
    const parts = path.split("/");
    const name = parts.pop() ?? "";
    const parent = await this.existingPath(parts.join("/"));
    try {
      await mkdir(join(parent, name), { mode: 0o750 });
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "EEXIST") {
        throw new ConflictException("DIRECTORY_EXISTS");
      }
      throw error;
    }
  }

  async writeManaged(key: string, source: Readable, size: number, signal?: AbortSignal) {
    const segments = key.split("/");
    const name = segments.pop() ?? "";
    for (let depth = 1; depth <= segments.length; depth++) {
      try {
        await this.createDirectory(segments.slice(0, depth).join("/"));
      } catch (error) {
        if (!(error instanceof ConflictException)) throw error;
      }
    }
    const directory = await this.existingPath(segments.join("/"));
    const target = join(directory, name);
    let written = 0;
    let opened = false;
    const destination = createWriteStream(target, { flags: "wx", mode: 0o640 });
    destination.once("open", () => {
      opened = true;
    });
    const limiter = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        written += chunk.length;
        callback(written > size ? new Error("Upload too large") : null, chunk);
      },
    });
    try {
      await pipeline(source, limiter, destination, {
        signal: AbortSignal.any([AbortSignal.timeout(60 * 60_000), ...(signal ? [signal] : [])]),
      });
      if (written !== size) throw new Error("Upload size mismatch");
    } catch (error) {
      if (opened) await unlink(target).catch(() => undefined);
      throw error;
    }
  }

  async discardManaged(key: string) {
    try {
      await unlink(await this.existingPath(key));
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
    }
  }
}
