import { mkdtemp, open, rm, statfs } from "node:fs/promises";
import type { FileHandle } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const stagingBudget = 8n * 1024n ** 3n;
const diskHeadroom = 256n * 1024n ** 2n;

export class UploadProbeFile {
  private closed = false;
  private removal?: Promise<boolean>;

  constructor(
    readonly path: string,
    private readonly directory: string,
    private readonly handle: FileHandle,
    private readonly release: () => void,
  ) {}

  async write(chunk: Buffer, position: number) {
    // A retry can start at a prior part boundary: overwrite, never append.
    let offset = 0;
    while (offset < chunk.length) {
      const { bytesWritten } = await this.handle.write(chunk, offset, chunk.length - offset, position + offset);
      if (bytesWritten === 0) throw new Error("Temporary probe write made no progress");
      offset += bytesWritten;
    }
  }

  async finish(expectedSize: bigint) {
    if ((await this.handle.stat({ bigint: true })).size !== expectedSize)
      throw new Error("Temporary probe file size mismatch");
    await this.handle.close();
    this.closed = true;
  }

  dispose() {
    return this.removal ??= this.remove();
  }

  private async remove() {
    try {
      if (!this.closed) await this.handle.close().catch(() => {});
      await rm(this.directory, { recursive: true, force: true });
      return true;
    } catch {
      return false;
    } finally {
      this.release();
    }
  }
}

export class UploadProbeStaging {
  private reserved = 0n;

  constructor(private readonly root = tmpdir()) {}

  async open(size: bigint) {
    if (size <= 0n || size > stagingBudget) return undefined;
    const space = await statfs(this.root, { bigint: true }).catch(() => undefined);
    // Reserve before any further await, so parallel jobs cannot overcommit this worker.
    if (!space || this.reserved + size > stagingBudget ||
      this.reserved + size + diskHeadroom > space.bavail * space.bsize) return undefined;
    this.reserved += size;
    const release = () => { this.reserved -= size; };
    let directory: string | undefined;
    try {
      directory = await mkdtemp(join(this.root, "zynema-upload-probe-"));
      const path = join(directory, "source");
      const handle = await open(path, "wx", 0o600);
      return new UploadProbeFile(path, directory, handle, release);
    } catch {
      if (directory) await rm(directory, { recursive: true, force: true }).catch(() => {});
      release();
      return undefined;
    }
  }
}
