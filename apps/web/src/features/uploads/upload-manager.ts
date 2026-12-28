import type { BrowserInspection, QueueInput, UploadJob, UploadSnapshot, UploadTarget } from "./types";
import type { QueueTransport } from "./services/queue-transport";
import { chunkChecksum, readQueue, writeQueue } from "./utils/queue-persistence.ts";
import type { QueueStorage } from "./utils/queue-persistence.ts";

export interface UploadManagerDependencies {
  transport: QueueTransport;
  resolve: (job: UploadJob, signal: AbortSignal) => Promise<UploadTarget>;
  lock: (id: string, signal: AbortSignal, run: () => Promise<void>) => Promise<void>;
  storage: QueueStorage;
  publish: (jobs: UploadJob[], warning?: string) => void;
  ready: () => void;
  checksum?: (blob: Blob) => Promise<string>;
  inspect?: (file: File, signal: AbortSignal) => Promise<BrowserInspection | undefined>;
}
function code(error: unknown) {
  const candidate = (error as { response?: { data?: { message?: unknown } } })?.response?.data
    ?.message;
  if (typeof candidate === "string" && /^[A-Z][A-Z0-9_]{1,80}$/.test(candidate)) return candidate;
  if (error instanceof Error && /^UPLOAD_[A-Z_]+$/.test(error.message)) return error.message;
  return "UPLOAD_NETWORK_ERROR";
}
function transient(error: unknown) {
  const status = (error as { response?: { status?: number } })?.response?.status;
  return status === undefined
    ? code(error) === "UPLOAD_NETWORK_ERROR"
    : status === 408 || status === 423 || status === 429 || status >= 500;
}
export class UploadManager {
  jobs: UploadJob[] = [];
  private owner: string | null = null;
  private allowed = false;
  private storageKey: string | null = null;
  private generation = 0;
  private active: { id: string; controller: AbortController; done?: Promise<void> } | null = null;
  private requests = new Set<AbortController>();
  private retryAt = new Map<string, number>();
  private attempts = new Map<string, number>();
  private syncing = false;
  private cancelling = new Set<string>();
  private revisions = new Map<string, number>();
  private warning?: string;
  private readonly dependencies: UploadManagerDependencies;
  constructor(dependencies: UploadManagerDependencies) {
    this.dependencies = dependencies;
  }

  bind(owner: string | null, storageKey: string | null) {
    if (owner === this.owner) return;
    this.generation++;
    this.active?.controller.abort();
    this.active = null;
    for (const controller of this.requests) controller.abort();
    this.requests.clear();
    this.owner = owner;
    this.allowed = false;
    this.storageKey = storageKey;
    this.retryAt.clear();
    this.attempts.clear();
    this.cancelling.clear();
    this.revisions.clear();
    this.syncing = false;
    this.warning = undefined;
    try {
      this.jobs = storageKey ? readQueue(this.dependencies.storage, storageKey) : [];
    } catch {
      this.jobs = [];
      this.warning = "UPLOAD_PERSISTENCE_UNAVAILABLE";
    }
    this.emit();
  }
  setAllowed(allowed: boolean) {
    if (allowed === this.allowed) return;
    this.allowed = allowed;
    if (!allowed) {
      if (this.active) {
        this.pause(this.active.id);
        this.active.controller.abort();
      }
      for (const controller of this.requests) controller.abort();
    } else {
      void this.sync();
      this.pump();
    }
  }
  private ensure(generation: number, signal?: AbortSignal) {
    if (generation !== this.generation || !this.owner || !this.allowed || signal?.aborted)
      throw new DOMException("Aborted", "AbortError");
  }
  private emit() {
    if (this.storageKey) {
      try {
        writeQueue(this.dependencies.storage, this.storageKey, this.jobs);
      } catch {
        this.warning = "UPLOAD_PERSISTENCE_UNAVAILABLE";
      }
    }
    this.dependencies.publish(this.jobs, this.warning);
  }
  private patch(id: string, patch: Partial<UploadJob>, persist = true) {
    this.jobs = this.jobs.map((job) => (job.id === id ? { ...job, ...patch } : job));
    if (persist) this.emit();
    else this.dependencies.publish(this.jobs, this.warning);
  }
  enqueue(inputs: QueueInput[]) {
    if (!this.owner || !this.allowed) throw new Error("UPLOAD_SESSION_REQUIRED");
    if (
      this.jobs.filter((job) => !["READY", "CANCELLED"].includes(job.state)).length +
        inputs.length >
      100
    )
      throw new Error("UPLOAD_QUEUE_LIMIT");
    for (const input of inputs) {
      if (
        !/\.(mp4|m4v|mov|webm|mkv)$/i.test(input.file.name) ||
        input.file.size <= 0 ||
        input.file.size > 64 * 1024 ** 3 ||
        input.file.name.length > 255
      )
        throw new Error("UPLOAD_INVALID_FILE");
    }
    for (const input of inputs) {
      if (this.jobs.some((job) => job.id === input.id)) continue;
      this.jobs = [
        ...this.jobs,
        {
          ...input,
          name: input.file.name,
          size: input.file.size,
          lastModified: input.file.lastModified,
          state: "PENDING",
          bytes: 0,
          speed: 0,
        },
      ];
    }
    while (this.jobs.length > 100) {
      const finished = this.jobs.findIndex((job) => ["READY", "CANCELLED"].includes(job.state));
      if (finished < 0) break;
      this.jobs.splice(finished, 1);
    }
    this.emit();
    this.pump();
  }
  pause(id: string) {
    const job = this.jobs.find((job) => job.id === id);
    if (!job || ["READY", "CANCELLED", "CANCELLING", "QUEUED", "PROCESSING"].includes(job.state))
      return;
    this.patch(id, { state: "PAUSED", speed: 0 });
    if (this.active?.id === id) this.active.controller.abort();
  }
  resume(id: string) {
    const job = this.jobs.find((job) => job.id === id);
    if (!job || ["READY", "CANCELLED", "CANCELLING", "QUEUED", "PROCESSING"].includes(job.state))
      return;
    if (!job.file && !this.fullyReceived(job.server)) {
      if (!job.remote) this.patch(id, { state: "NEEDS_FILE" });
      return;
    }
    this.attempts.delete(id);
    this.patch(id, { state: "PENDING", error: undefined });
    this.pump();
  }
  attach(id: string, file: File) {
    const job = this.jobs.find((job) => job.id === id);
    if (
      !job ||
      this.active?.id === id ||
      ["READY", "CANCELLED", "CANCELLING", "QUEUED", "PROCESSING"].includes(job.state)
    )
      return;
    if (file.size !== job.size) {
      this.patch(id, { error: "UPLOAD_FILE_MISMATCH" });
      return;
    }
    // Name/mtime are only hints. All confirmed chunk digests are verified before any new bytes.
    this.patch(id, { file, remote: false, state: "PENDING", error: undefined });
    this.pump();
  }
  async retry(id: string) {
    const job = this.jobs.find((job) => job.id === id);
    if (!job) return;
    if (job.server?.status !== "ERROR") {
      this.resume(id);
      return;
    }
    this.revisions.set(id, (this.revisions.get(id) ?? 0) + 1);
    const generation = this.generation;
    await this.action(id, async (signal) => this.dependencies.transport.retry(id, signal));
    const repaired = this.jobs.find((job) => job.id === id);
    if (generation === this.generation && repaired?.server?.status === "UPLOADING" && repaired.file)
      this.resume(id);
  }
  async cancel(id: string, broadcast = true) {
    const generation = this.generation;
    const job = this.jobs.find((job) => job.id === id);
    if (!job || this.cancelling.has(id) || ["READY", "CANCELLED"].includes(job.state)) return;
    this.cancelling.add(id);
    this.revisions.set(id, (this.revisions.get(id) ?? 0) + 1);
    this.retryAt.delete(id);
    this.patch(id, { state: "CANCELLING", speed: 0, error: undefined });
    if (broadcast && this.storageKey) {
      try {
        this.dependencies.storage.setItem(`${this.storageKey}:cancel:${id}`, "1");
      } catch {
        this.warning = "UPLOAD_PERSISTENCE_UNAVAILABLE";
      }
    }
    try {
      if (this.active?.id === id) {
        this.active.controller.abort();
        await this.active.done;
      }
      this.ensure(generation);
      await this.action(
        id,
        async (signal) => {
          try {
            await this.dependencies.transport.cancel(id, signal);
          } catch (error) {
            if ((error as { response?: { status?: number } })?.response?.status !== 404)
              throw error;
          }
          return undefined;
        },
        true,
      );
    } catch {
      /* owner/permission changed: leave durable intent for the next session */
    } finally {
      if (generation === this.generation) this.cancelling.delete(id);
    }
  }
  storageChanged(key: string | null, value: string | null) {
    const prefix = this.storageKey ? `${this.storageKey}:cancel:` : null;
    if (prefix && key?.startsWith(prefix) && value === "1")
      void this.cancel(key.slice(prefix.length), false);
  }
  private async action(
    id: string,
    run: (signal: AbortSignal) => Promise<UploadSnapshot | undefined>,
    cancelled = false,
  ) {
    const generation = this.generation;
    const controller = new AbortController();
    this.requests.add(controller);
    try {
      this.ensure(generation, controller.signal);
      const snapshot = await run(controller.signal);
      this.ensure(generation, controller.signal);
      if (snapshot) this.adopt(snapshot);
      else if (cancelled)
        this.patch(id, { state: "CANCELLED", file: undefined, speed: 0, error: undefined });
    } catch (error) {
      if (generation === this.generation && !controller.signal.aborted)
        this.patch(id, { error: code(error) });
    } finally {
      this.requests.delete(controller);
    }
  }
  private fullyReceived(snapshot?: UploadSnapshot) {
    return Boolean(
      snapshot &&
      snapshot.parts.reduce((sum, part) => sum + part.size, 0) === Number(snapshot.size),
    );
  }
  private adopt(snapshot: UploadSnapshot) {
    const previous = this.jobs.find((job) => job.id === snapshot.id);
    if (previous?.server && previous.server.updatedAt > snapshot.updatedAt) return;
    if (
      previous?.state === "CANCELLED" &&
      snapshot.status !== "READY" &&
      snapshot.status !== "CANCELLED"
    )
      return;
    const terminal = snapshot.status === "READY" || snapshot.status === "CANCELLED";
    const remote = previous?.remote ?? !previous;
    let state: UploadJob["state"] = snapshot.status;
    if (snapshot.status === "UPLOADING")
      state =
        previous?.state === "PAUSED"
          ? "PAUSED"
          : previous?.file
            ? previous.state === "ERROR"
              ? "PAUSED"
              : previous.state
            : this.fullyReceived(snapshot)
              ? "PAUSED"
              : remote
                ? "REMOTE"
                : "NEEDS_FILE";
    if (!terminal && (previous?.state === "CANCELLING" || this.cancelRequested(snapshot.id)))
      state = "CANCELLING";
    const job: UploadJob = {
      id: snapshot.id,
      name: snapshot.originalName,
      size: Number(snapshot.size),
      lastModified: snapshot.lastModified ?? previous?.lastModified ?? 0,
      target: {
        storageId: snapshot.storageId,
        targetId: snapshot.targetId,
        kind: snapshot.kind,
        folder: snapshot.folder,
      },
      assignment: previous?.assignment,
      file: terminal ? undefined : previous?.file,
      state,
      bytes:
        terminal && snapshot.status === "READY"
          ? Number(snapshot.size)
          : snapshot.parts.reduce((sum, part) => sum + part.size, 0),
      speed: 0,
      server: snapshot,
      remote,
      error: terminal
        ? undefined
        : previous?.error === "UPLOAD_FILE_MISMATCH"
          ? previous.error
          : (snapshot.error ?? undefined),
    };
    if (!previous && this.jobs.length >= 100) {
      if (terminal) return;
      const finished = this.jobs.findIndex((item) => ["READY", "CANCELLED"].includes(item.state));
      if (finished < 0) return;
      this.jobs = this.jobs.filter((_, index) => index !== finished);
    }
    this.jobs = previous
      ? this.jobs.map((item) => (item.id === job.id ? job : item))
      : [...this.jobs, job];
    if (snapshot.status === "READY" && previous?.state !== "READY") this.dependencies.ready();
    this.emit();
  }
  private cancelRequested(id: string) {
    try {
      return Boolean(
        this.storageKey && this.dependencies.storage.getItem(`${this.storageKey}:cancel:${id}`),
      );
    } catch {
      return false;
    }
  }
  async track(id: string) {
    const existing = this.jobs.find((job) => job.id === id);
    if (existing && existing.state !== "READY" && existing.state !== "CANCELLED") return true;
    const generation = this.generation;
    this.ensure(generation);
    const controller = new AbortController();
    this.requests.add(controller);
    try {
      const snapshot = await this.dependencies.transport.status(id, controller.signal);
      this.ensure(generation, controller.signal);
      const terminal = snapshot.status === "READY" || snapshot.status === "CANCELLED";
      this.adopt(snapshot);
      if (terminal) return false;
      if (!this.jobs.some((job) => job.id === id)) throw new Error("UPLOAD_QUEUE_LIMIT");
      return true;
    } finally {
      this.requests.delete(controller);
    }
  }
  async sync() {
    if (!this.owner || !this.allowed || this.syncing) return;
    this.syncing = true;
    const generation = this.generation;
    const revisions = new Map(this.revisions);
    const controller = new AbortController();
    this.requests.add(controller);
    try {
      const watch = this.jobs.filter((job) => job.state !== "READY" && job.state !== "CANCELLED")
        .slice(-100).map((job) => job.id);
      const snapshots = await this.dependencies.transport.list(controller.signal, watch);
      this.ensure(generation, controller.signal);
      this.warning = undefined;
      for (const snapshot of snapshots) {
        if (
          this.active?.id !== snapshot.id &&
          (this.revisions.get(snapshot.id) ?? 0) === (revisions.get(snapshot.id) ?? 0)
        ) {
          this.adopt(snapshot);
        }
      }
      // Replay local cancellation even when creation never reached the server.
      for (const job of this.jobs) {
        if (job.state === "CANCELLING") void this.cancel(job.id, false);
      }
      this.emit();
    } catch (error) {
      if (generation === this.generation && !controller.signal.aborted) {
        this.warning = code(error);
        this.emit();
      }
    } finally {
      this.requests.delete(controller);
      if (generation === this.generation) this.syncing = false;
    }
  }
  tick() {
    for (const [id, at] of this.retryAt) {
      if (at <= Date.now()) {
        this.retryAt.delete(id);
        if (this.jobs.find((job) => job.id === id)?.state === "RETRY_WAIT")
          this.patch(id, { state: "PENDING" });
      }
    }
    this.pump();
  }
  private pump() {
    if (!this.owner || !this.allowed || this.active) return;
    const job = this.jobs.find(
      (job) =>
        job.state === "PENDING" &&
        !this.cancelling.has(job.id) &&
        !this.cancelRequested(job.id) &&
        (job.file || this.fullyReceived(job.server)),
    );
    if (!job) return;
    const generation = this.generation;
    const operation = {
      id: job.id,
      controller: new AbortController(),
      done: undefined as Promise<void> | undefined,
    };
    this.active = operation;
    operation.done = this.dependencies
      .lock(job.id, operation.controller.signal, () =>
        this.transfer(job.id, generation, operation.controller.signal),
      )
      .catch((error: unknown) => {
        if (generation !== this.generation || operation.controller.signal.aborted) return;
        const attempts = (this.attempts.get(job.id) ?? 0) + 1;
        this.attempts.set(job.id, attempts);
        if (transient(error) && attempts <= 5) {
          this.retryAt.set(job.id, Date.now() + Math.min(60_000, 2000 * 2 ** attempts));
          this.patch(job.id, { state: "RETRY_WAIT", error: code(error), speed: 0 });
        } else
          this.patch(job.id, {
            state: code(error) === "UPLOAD_OTHER_TAB" ? "OTHER_TAB" : "ERROR",
            error: code(error),
            speed: 0,
          });
      })
      .finally(() => {
        if (this.active === operation) {
          this.active = null;
          this.pump();
        }
      });
  }
  private async transfer(id: string, generation: number, signal: AbortSignal) {
    const current = () => {
      this.ensure(generation, signal);
      const job = this.jobs.find((item) => item.id === id);
      if (!job) throw new DOMException("Aborted", "AbortError");
      return job;
    };
    let job = current();
    this.patch(id, { state: "PREPARING", error: undefined });
    const inspection = job.file && !job.server?.hasBrowserInspection
      ? this.dependencies.inspect?.(job.file, signal).catch(() => undefined)
      : undefined;
    if (!job.target.targetId) {
      const target = await this.dependencies.resolve(job, signal);
      current();
      this.patch(id, { target });
      job = current();
    }
    const browserInspection = await inspection;
    current();
    await this.dependencies.transport.start(
      { ...job.target, id, originalName: job.name, size: job.size, lastModified: job.lastModified, browserInspection },
      signal,
    );
    current();
    let snapshot = await this.dependencies.transport.status(id, signal);
    current();
    this.adopt(snapshot);
    if (snapshot.status !== "UPLOADING") return;
    if (
      !Number.isSafeInteger(snapshot.partSize) ||
      snapshot.partSize < 1 ||
      snapshot.partSize > 64 * 1024 ** 2
    )
      throw new Error("UPLOAD_INVALID_MANIFEST");
    const file = current().file;
    if (!file && !this.fullyReceived(snapshot)) throw new Error("UPLOAD_FILE_REQUIRED");
    const checksum = this.dependencies.checksum ?? chunkChecksum;
    const known = new Map(snapshot.parts.map((part) => [part.number, part]));
    if (file) {
      this.patch(id, { state: "VERIFYING" });
      // Verify EVERY retained part before sending anything from a reselected file.
      for (const part of snapshot.parts) {
        const digest = await checksum(
          file.slice((part.number - 1) * snapshot.partSize, part.number * snapshot.partSize),
        );
        current();
        if (digest !== part.checksum) throw new Error("UPLOAD_FILE_MISMATCH");
      }
    }
    let confirmed = snapshot.parts.reduce((sum, part) => sum + part.size, 0);
    this.patch(id, { state: "UPLOADING", bytes: confirmed });
    const started = Date.now();
    const initialBytes = confirmed;
    for (let offset = 0, number = 1; offset < job.size; offset += snapshot.partSize, number++) {
      current();
      if (known.has(number)) continue;
      if (!file) throw new Error("UPLOAD_FILE_REQUIRED");
      const chunk = file.slice(offset, offset + snapshot.partSize);
      const digest = await checksum(chunk);
      current();
      await this.dependencies.transport.part(
        id,
        number,
        chunk,
        digest,
        snapshot.mode,
        signal,
        (bytes) => {
          if (generation !== this.generation || signal.aborted) return;
          const loaded = Math.min(job.size, confirmed + bytes);
          this.patch(
            id,
            {
              bytes: loaded,
              speed:
                Math.max(0, loaded - initialBytes) / Math.max(1, (Date.now() - started) / 1000),
            },
            false,
          );
        },
      );
      current();
      confirmed += chunk.size;
      this.patch(id, { bytes: confirmed });
    }
    snapshot = await this.dependencies.transport.complete(id, signal);
    current();
    this.adopt(snapshot);
  }
}
