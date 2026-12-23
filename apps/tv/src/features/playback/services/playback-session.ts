import type { Lease, Source, Target, Version } from "@/features/playback/types/playback";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { PlaybackEngine } from "../types/playback-engine";
import { ApiError } from "@/shared/http/api-error";
import { mediaUrl } from "@/shared/http/urls";
import { query } from "@/shared/http/query";

export class PlaybackSession {
  private lease?: Lease;
  private fileId?: string;
  private expiresAt = 0;
  private leaseTouched = 0;
  private disposed = false;
  private closing?: Promise<void>;
  private completed = false;
  private changing = false;
  private refresh?: Promise<void>;
  private readonly loader = new AbortController();
  private progress = Promise.resolve();
  private timer?: number;
  private readonly visibility = () => {
    if (document.hidden) this.engine.pause();
    void this.save();
  };

  private readonly engine: PlaybackEngine;
  private readonly api: AuthenticatedClient;
  private readonly target: Target;

  constructor(engine: PlaybackEngine, api: AuthenticatedClient, target: Target) {
    this.engine = engine;
    this.api = api;
    this.target = target;
    document.addEventListener("visibilitychange", this.visibility);
  }

  versions(signal: AbortSignal) {
    return this.api.call<Version[]>(query("/playback/versions", this.target), { signal });
  }

  async start(fileId: string) {
    if (this.changing || this.disposed) return;
    this.changing = true;
    try {
      await this.refresh?.catch(() => undefined);
      if (this.disposed) return;
      const previous = this.lease;
      const position = previous ? this.position() : undefined;
      if (previous) await this.save();
      if (this.disposed) return;
      const lease = await this.authorize(fileId, previous?.sessionId);
      if (this.disposed) {
        await this.end(lease.sessionId);
        return;
      }
      this.lease = lease;
      this.leaseTouched = Date.now();
      this.fileId = fileId;
      this.completed = false;
      this.timer ??= window.setInterval(() => {
        if (this.changing) return;
        void this.save();
        void this.extend(false).catch(() => {
          /* Play/seek explicitly recovers an expired lease. */
        });
      }, 20000);
      await this.replace(lease, position ?? lease.position, true);
    } finally {
      this.changing = false;
    }
  }

  private authorize(fileId: string, previousId?: string) {
    // Do not abort an in-flight authorization: a late response can be explicitly ended.
    return this.api.call<Lease>("/playback", {
      method: "POST",
      body: { ...this.target, fileId, previousId },
    });
  }

  private async replace(source: Source, position: number, play: boolean) {
    const url = mediaUrl(source.url, this.api.server.url);
    if (!url) throw new ApiError(0, "INVALID_MEDIA");
    this.expiresAt = Date.now() + source.expiresIn * 1000;
    await this.engine.load(url, this.loader.signal);
    if (this.disposed) return;
    if (position > 0) this.engine.seek(this.clamp(position));
    if (play && !document.hidden)
      await this.engine.play().catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === "NotAllowedError")) throw error;
      });
  }

  private extend(renew: boolean): Promise<void> {
    if (this.refresh)
      return renew
        ? this.refresh.then(() => {
            if (!this.disposed && this.nearExpiry()) return this.extend(true);
          })
        : this.refresh;
    const lease = this.lease;
    if (!lease || this.disposed) return Promise.resolve();
    this.refresh = this.api
      .call<Source | null>("/playback/heartbeat", {
        method: "POST",
        body: { sessionId: lease.sessionId, renew },
      })
      .then(async (source) => {
        if (this.disposed || this.lease !== lease) return;
        this.leaseTouched = Date.now();
        if (source) await this.replace(source, this.position(), !this.engine.paused());
      })
      .catch(async (error: unknown) => {
        if (
          !renew ||
          this.disposed ||
          !(error instanceof ApiError) ||
          error.message !== "PLAYBACK_EXPIRED" ||
          !this.fileId
        )
          throw error;
        const restore = this.position();
        const wasPlaying = !this.engine.paused();
        const next = await this.authorize(this.fileId, lease.sessionId);
        if (this.disposed) {
          await this.end(next.sessionId);
          return;
        }
        this.lease = next;
        this.leaseTouched = Date.now();
        await this.replace(next, restore, wasPlaying);
      })
      .finally(() => {
        this.refresh = undefined;
      });
    return this.refresh;
  }

  private nearExpiry() {
    const now = Date.now();
    return now + 45000 >= this.expiresAt || now - this.leaseTouched >= 55000;
  }

  async toggle(intent?: "play" | "pause", valid = () => true) {
    if (!this.lease || this.disposed || this.changing || !valid()) return;
    if (intent === "pause" || (intent !== "play" && !this.engine.paused())) {
      this.engine.pause();
      void this.save();
    } else {
      if (this.nearExpiry()) await this.extend(true);
      if (!this.disposed && !document.hidden && valid()) await this.engine.play();
    }
  }

  async seek(position: number, valid = () => true) {
    if (!this.lease || this.disposed || this.changing || !valid()) return;
    if (this.nearExpiry()) await this.extend(true);
    if (this.disposed || !valid()) return;
    this.completed = false;
    this.engine.seek(this.clamp(position));
    void this.save();
  }

  async recover() {
    if (this.changing || this.refresh || this.disposed) return true;
    if (this.nearExpiry()) {
      await this.extend(true);
      return true;
    }
    return false;
  }

  private position() {
    return Number.isFinite(this.engine.position()) ? this.engine.position() : 0;
  }
  private clamp(position: number) {
    const duration = this.engine.duration();
    return Math.max(
      0,
      Number.isFinite(duration) ? Math.min(Math.max(0, duration - 0.05), position) : position,
    );
  }

  save(completed = false) {
    const lease = this.lease;
    if (!lease) return Promise.resolve();
    this.completed ||= completed;
    const body = {
      sessionId: lease.sessionId,
      position: Math.max(0, Math.min(86400, this.position())),
      completed: this.completed,
    };
    this.progress = this.progress
      .then(() => this.api.call("/playback/progress", { method: "POST", body }))
      .then(
        () => undefined,
        () => undefined,
      );
    return this.progress;
  }

  private end(sessionId: string) {
    return this.api
      .call<void>("/playback/end", { method: "POST", body: { sessionId } })
      .catch(() => undefined);
  }

  dispose() {
    if (this.closing) return this.closing;
    this.disposed = true;
    window.clearInterval(this.timer);
    document.removeEventListener("visibilitychange", this.visibility);
    this.loader.abort();
    const lease = this.lease;
    const end = lease ? this.save().then(() => this.end(lease.sessionId)) : undefined;
    this.closing = Promise.all([end, this.refresh?.catch(() => undefined)]).then(() => undefined);
    this.engine.release();
    return this.closing;
  }
}
