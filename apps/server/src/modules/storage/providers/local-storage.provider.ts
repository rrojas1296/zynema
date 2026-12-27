import { createHash, randomUUID } from "node:crypto";
import { constants, createWriteStream } from "node:fs";
import { Transform } from "node:stream";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { link, lstat, mkdir, open, opendir, readFile, realpath, rename, rmdir, unlink, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, sep } from "node:path";
import { ConflictException, ForbiddenException, UnprocessableEntityException } from "@nestjs/common";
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

  private async ensureDirectory(key: string) {
    const segments = key.split("/");
    for (let depth = 1; depth <= segments.length; depth++) {
      try {
        await this.createDirectory(segments.slice(0, depth).join("/"));
      } catch (error) {
        if (!(error instanceof ConflictException)) throw error;
      }
      // Persist each directory entry as well as the file/leaf directory before confirming a part.
      await this.syncPath(await this.existingPath(segments.slice(0, depth - 1).join("/")));
    }
    return this.existingPath(key);
  }

  private stagingKey(id: string) {
    if (!/^[a-f0-9-]{36}$/i.test(id)) throw new ForbiddenException("INVALID_STORAGE_PATH");
    return `..zynema-uploads/${id}`;
  }

  private async syncPath(path: string) {
    const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      await handle.sync();
    } finally {
      await handle.close();
    }
  }

  /** Only a verified, fsynced part is atomically installed under its stable name. */
  async writePart(id: string, number: number, source: Readable, size: number, checksum: string,
    guard?: { assertHeld(): Promise<void>; signal: AbortSignal }) {
    const key = this.stagingKey(id);
    const directory = await this.ensureDirectory(key);
    const temporary = join(directory, `.part-${randomUUID()}`);
    let written = 0;
    const hash = createHash("sha256");
    const limiter = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        written += chunk.length;
        hash.update(chunk);
        callback(written > size ? new Error("Upload too large") : null, chunk);
      },
    });
    try {
      const handle = await open(temporary, "wx", 0o600);
      await pipeline(source, limiter, handle.createWriteStream(), {
        signal: AbortSignal.any([AbortSignal.timeout(60 * 60_000), ...(guard ? [guard.signal] : [])]),
      });
      if (written !== size || hash.digest("hex") !== checksum)
        throw new UnprocessableEntityException("UPLOAD_CHECKSUM_MISMATCH");
      await this.syncPath(temporary);
      // Recheck containment before publishing; rename never follows a destination symlink.
      await this.existingPath(key);
      await guard?.assertHeld();
      await rename(temporary, join(directory, String(number)));
      await this.syncPath(directory);
    } finally {
      await unlink(temporary).catch(() => undefined);
    }
  }

  async partExists(id: string, number: number, size: number) {
    try {
      const stat = await lstat(await this.existingPath(`${this.stagingKey(id)}/${number}`));
      return stat.isFile() && stat.size === size;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
      throw error;
    }
  }

  async managedExists(key: string, size: number) {
    try {
      const stat = await lstat(await this.existingPath(key));
      if (!stat.isFile() || stat.size !== size) throw new Error("Upload size mismatch");
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
      throw error;
    }
  }

  async publishParts(
    id: string,
    key: string,
    parts: { number: number; size: number; checksum: string }[],
    guard?: { assertHeld(): Promise<void>; signal: AbortSignal },
  ) {
    const segments = key.split("/");
    const name = segments.pop()!;
    const directory = await this.ensureDirectory(segments.join("/"));
    await guard?.assertHeld();
    // A unique attempt name prevents a stale operation's finally block unlinking its successor.
    const temporary = join(directory, `.assemble-${id}-${randomUUID()}`);
    await this.discardAssemblies(id, key, guard);
    const existingPath = (key: string) => this.existingPath(key);
    const stagingKey = this.stagingKey(id);
    async function* chunks() {
      for (const part of parts) {
        await guard?.assertHeld();
        const path = await existingPath(`${stagingKey}/${part.number}`);
        const hash = createHash("sha256");
        let size = 0;
        const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
        try {
          if (!(await handle.stat()).isFile()) throw new Error("Invalid upload part");
          for await (const chunk of handle.createReadStream()) {
            size += chunk.length;
            if (size > part.size) throw new Error("Upload size mismatch");
            hash.update(chunk);
            yield chunk;
          }
        } finally {
          await handle.close();
        }
        if (size !== part.size || hash.digest("hex") !== part.checksum)
          throw new Error("Upload checksum mismatch");
      }
    }
    try {
      const handle = await open(temporary, "wx", 0o640);
      await pipeline(chunks(), handle.createWriteStream(), {
        signal: AbortSignal.any([AbortSignal.timeout(60 * 60_000), ...(guard ? [guard.signal] : [])]),
      });
      await this.syncPath(temporary);
      await this.existingPath(segments.join("/"));
      await guard?.assertHeld();
      // Hard-link publication is atomic and refuses to replace an existing managed object.
      // Retrying after an uncertain acknowledgement validates it against the verified assembly.
      try {
        await link(temporary, join(directory, name));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
        const existing = await this.existingPath(key);
        const digest = async (path: string) => {
          const hash = createHash("sha256");
          const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
          try {
            for await (const chunk of handle.createReadStream()) hash.update(chunk);
          } finally {
            await handle.close();
          }
          return hash.digest("hex");
        };
        if ((await digest(existing)) !== (await digest(temporary)))
          throw new Error("Existing upload object mismatch");
      }
      await this.syncPath(directory);
    } finally {
      await unlink(temporary).catch(() => undefined);
    }
  }

  async discardAssemblies(id: string, key: string, guard?: { assertHeld(): Promise<void> }) {
    this.stagingKey(id); // validate the session identifier before matching internal artifact names
    const segments = key.split("/");
    segments.pop();
    let directory: string;
    try {
      directory = await this.existingPath(segments.join("/"));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
      throw error;
    }
    const prefix = `.assemble-${id}`;
    for await (const entry of await opendir(directory)) {
      if (entry.name !== prefix && !(entry.name.startsWith(`${prefix}-`) && /^[a-f0-9-]{36}$/.test(entry.name.slice(prefix.length + 1)))) continue;
      await guard?.assertHeld();
      if (!entry.isFile()) throw new ForbiddenException("INVALID_STORAGE_PATH");
      await this.discardManaged([...segments, entry.name].join("/"));
    }
  }

  async discardParts(id: string, guard?: { assertHeld(): Promise<void> }) {
    const key = this.stagingKey(id);
    let path: string;
    try {
      path = await this.existingPath(key);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
      throw error;
    }
    for await (const entry of await opendir(path)) {
      if (!entry.isFile() || !/^(?:[1-9][0-9]{0,3}|\.part-[a-f0-9-]{36})$/.test(entry.name))
        throw new ForbiddenException("INVALID_STORAGE_PATH");
      await guard?.assertHeld();
      await this.discardManaged(`${key}/${entry.name}`);
    }
    await guard?.assertHeld();
    await rmdir(path);
    await this.syncPath(await this.existingPath("..zynema-uploads"));
  }

  async discardManaged(key: string) {
    try {
      const path = await this.existingPath(key);
      await unlink(path);
      await this.syncPath(join(path, ".."));
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
    }
  }
}
