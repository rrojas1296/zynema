import type { AudioTrack, SubtitleTrack, VideoPlayer } from "expo-video";
import type { PlaybackServices } from "./playback-services";
import type { PlaybackSource, PlaybackTarget, VideoVersion } from "../types/playback.types";
import { failureCode, seconds, trackKey, videoSource } from "../utils/playback";

const SKIP_DELAY_MS = 300;
const BUFFER_UPDATE_MS = 500;

interface Active extends PlaybackSource {
  target: PlaybackTarget;
  version: VideoVersion;
  expiresAt: number;
  position: number;
  completed: boolean;
}
export interface PlayerState {
  active: { target: PlaybackTarget; version: VideoVersion } | null;
  busy: boolean;
  ready: boolean;
  playing: boolean;
  buffering: boolean;
  ended: boolean;
  endSequence: number;
  position: number;
  duration: number;
  buffered: number;
  skipPreview: { position: number; delta: number } | null;
  rate: number;
  audio: AudioTrack[];
  subtitles: SubtitleTrack[];
  audioId: string | null;
  subtitleId: string | null;
  error: unknown;
  warning: unknown;
}
export const initialPlayerState: PlayerState = {
  active: null,
  busy: false,
  ready: false,
  playing: false,
  buffering: false,
  ended: false,
  endSequence: 0,
  position: 0,
  duration: 0,
  buffered: 0,
  skipPreview: null,
  rate: 1,
  audio: [],
  subtitles: [],
  audioId: null,
  subtitleId: null,
  error: null,
  warning: null,
};

/** One screen's lease. Async work and native listeners may never outlive this owner. */
export class PlayerSession {
  private active: Active | null = null;
  private state = { ...initialPlayerState };
  private disposed = false;
  private generation = 0;
  private heartbeatBusy = false;
  private background = false;
  private wantsToPlay = false;
  private recoverSource = false;
  private progressQueue: Promise<void> = Promise.resolve();
  private pendingResume: { uri: string; position: number; play: boolean; seek: boolean } | null =
    null;
  private subscriptions: { remove(): void }[] = [];
  private timer: ReturnType<typeof setInterval>;
  private bufferTimer: ReturnType<typeof setInterval>;
  private loadTimer: ReturnType<typeof setTimeout> | null = null;
  private skipTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingSkip: { origin: number; offset: number; position: number } | null = null;
  private audioChoice: { language: string; label: string; name?: string } | null = null;
  private subtitleChoice: { language: string; label: string; name?: string } | null = null;

  constructor(
    private player: VideoPlayer,
    private api: PlaybackServices,
    private serverUrl: string,
    private publish: (value: PlayerState) => void,
    private invalidate: () => void,
  ) {
    player.timeUpdateEventInterval = BUFFER_UPDATE_MS / 1000;
    player.staysActiveInBackground = false;
    player.loop = false;
    player.bufferOptions = { preferredForwardBufferDuration: 20, maxBufferBytes: 32 * 1024 * 1024 };
    this.subscriptions = [
      player.addListener("timeUpdate", ({ currentTime, bufferedPosition }) => {
        if (!this.active || this.pendingResume || this.recoverSource || this.state.error) return;
        this.active.position = seconds(currentTime);
        this.emit({ position: this.active.position, buffered: seconds(bufferedPosition) });
      }),
      player.addListener("playingChange", ({ isPlaying }) => {
        this.emit({ playing: isPlaying });
        if (!isPlaying && this.state.ready && !this.state.busy && !this.state.ended)
          void this.save();
      }),
      player.addListener("statusChange", ({ status, error }) => {
        this.emit({ buffering: status === "loading" });
        if (status !== "error" || !this.active || this.state.error) return;
        if (!this.pendingResume && this.active.expiresAt <= Date.now() + 5_000) {
          // Native readers can keep an open request past expiry, but a later range request may fail.
          this.recoverSource = true;
          void this.tick();
        } else {
          this.fail(error ?? new Error("INCOMPATIBLE_VIDEO"));
        }
      }),
      player.addListener("sourceLoad", (event) => {
        const source = event.videoSource;
        const uri =
          typeof source === "string" ? source : typeof source === "object" ? source?.uri : null;
        const resume = this.pendingResume;
        if (!resume || uri !== resume.uri || !this.active) return;
        this.clearLoadTimer();
        this.pendingResume = null;
        const duration = seconds(event.duration) || this.active.version.duration;
        const position = Math.min(
          resume.position,
          resume.seek ? duration : Math.max(0, duration - 0.1),
        );
        this.active.position = position;
        player.currentTime = position;
        player.playbackRate = this.state.rate;
        this.emit({
          ready: true,
          position,
          duration,
          ...(resume.seek ? { ended: false, skipPreview: null } : {}),
          audio: event.availableAudioTracks,
          subtitles: event.availableSubtitleTracks,
        });
        this.restoreTracks();
        if (resume.seek) void this.queueSave(this.active, false);
        if (resume.play && !this.background && !this.state.error) player.play();
      }),
      player.addListener("availableAudioTracksChange", ({ availableAudioTracks }) => {
        this.emit({ audio: availableAudioTracks });
        this.restoreTracks();
      }),
      player.addListener("availableSubtitleTracksChange", ({ availableSubtitleTracks }) => {
        this.emit({ subtitles: availableSubtitleTracks });
        this.restoreTracks();
      }),
      player.addListener("audioTrackChange", ({ audioTrack }) =>
        this.emit({ audioId: audioTrack ? trackKey(audioTrack) : null }),
      ),
      player.addListener("subtitleTrackChange", ({ subtitleTrack }) =>
        this.emit({ subtitleId: subtitleTrack ? trackKey(subtitleTrack) : null }),
      ),
      player.addListener("playbackRateChange", ({ playbackRate }) =>
        this.emit({ rate: playbackRate }),
      ),
      player.addListener("playToEnd", () => {
        if (!this.active || this.pendingResume || this.recoverSource || this.state.error) return;
        this.active.position = seconds(player.currentTime);
        this.active.completed = true;
        this.wantsToPlay = false;
        this.cancelSkip();
        this.emit({
          ended: true,
          endSequence: this.state.endSequence + 1,
          playing: false,
          position: this.active.position,
        });
        void this.save(true).then(() => this.invalidate());
      }),
    ];
    this.timer = setInterval(() => void this.tick(), 20_000);
    // Native time updates need not fire while paused, even as the buffer fills.
    this.bufferTimer = setInterval(() => {
      if (
        !this.state.ready ||
        this.state.playing ||
        this.state.error ||
        this.background ||
        this.recoverSource
      )
        return;
      const buffered = seconds(player.bufferedPosition);
      if (buffered !== this.state.buffered) this.emit({ buffered });
    }, BUFFER_UPDATE_MS);
  }

  private emit(patch: Partial<PlayerState>) {
    if (this.disposed) return;
    this.state = { ...this.state, ...patch };
    this.publish(this.state);
  }

  private fail(error: unknown) {
    if (this.disposed) return;
    ++this.generation;
    this.heartbeatBusy = false;
    this.recoverSource = false;
    this.wantsToPlay = false;
    this.clearLoadTimer();
    this.pendingResume = null;
    this.cancelSkip();
    this.emit({ error, buffering: false, buffered: 0, busy: false });
    this.player.pause();
  }

  private snapshot() {
    if (
      this.active &&
      this.state.ready &&
      !this.pendingResume &&
      !this.recoverSource &&
      !this.state.error
    )
      this.active.position = seconds(this.player.currentTime);
  }

  isBusy() {
    return this.disposed || this.state.busy || this.heartbeatBusy;
  }

  isDisposed() {
    return this.disposed;
  }

  private queueSave(entry: Active, completed = entry.completed) {
    const input = { sessionId: entry.sessionId, position: seconds(entry.position), completed };
    this.progressQueue = this.progressQueue
      .then(() => this.api.progress(input))
      .then(() => {
        this.emit({ warning: null });
      })
      .catch((warning: unknown) => {
        this.emit({ warning });
      });
    return this.progressQueue;
  }

  async save(completed = false) {
    const entry = this.active;
    if (this.disposed || !entry || !this.state.ready || this.pendingResume) return;
    this.snapshot();
    entry.completed ||= completed;
    await this.queueSave(entry);
  }

  async start(target: PlaybackTarget, version: VideoVersion, preserve = false, autoplay?: boolean) {
    if (this.disposed || this.state.busy || this.heartbeatBusy) return false;
    const generation = ++this.generation;
    this.cancelSkip();
    this.snapshot();
    const previous = this.active;
    const same = previous?.target.id === target.id && previous.target.kind === target.kind;
    const position = preserve && same ? previous.position : undefined;
    const play = autoplay ?? (preserve && same ? this.state.playing : true);
    this.wantsToPlay = play;
    this.recoverSource = false;
    this.emit({ busy: true, error: null, warning: null });
    this.player.pause();
    try {
      if (previous) await this.queueSave(previous);
      if (this.disposed || generation !== this.generation) return false;
      const source = await this.api.authorize({
        ...target,
        fileId: version.id,
        previousId: previous?.sessionId,
      });
      if (this.disposed || generation !== this.generation) {
        await this.api.end(source.sessionId).catch(() => undefined);
        return false;
      }
      this.active = {
        ...source,
        target,
        version,
        position: position ?? source.position,
        completed: false,
        expiresAt: Date.now() + source.expiresIn * 1000,
      };
      this.emit({
        active: { target, version },
        ready: false,
        ended: false,
        duration: version.duration,
        position: this.active.position,
        buffered: 0,
        audio: [],
        subtitles: [],
        audioId: null,
        subtitleId: null,
      });
      await this.load(this.active, play);
      return !this.disposed && generation === this.generation && !this.state.error;
    } catch (error) {
      if (generation === this.generation) this.fail(error);
      return false;
    } finally {
      if (generation === this.generation) this.emit({ busy: false });
    }
  }

  private async load(entry: Active, play: boolean, seekTo?: number) {
    const source = videoSource(entry.url, this.serverUrl, entry.version.mimeType);
    // videoSource always returns an object; do not fetch/blob/cache the media in JS.
    const uri = typeof source === "object" && source ? source.uri : undefined;
    if (!uri) throw new Error("INVALID_PLAYBACK_URL");
    this.clearLoadTimer();
    if (seekTo === undefined) this.cancelSkip();
    const resume = { uri, position: seekTo ?? entry.position, play, seek: seekTo !== undefined };
    this.pendingResume = resume;
    this.loadTimer = setTimeout(() => {
      if (this.pendingResume === resume) this.fail(new Error("PLAYBACK_LOAD_TIMEOUT"));
    }, 30_000);
    this.emit({ ready: false, buffering: true, buffered: 0 });
    await this.player.replaceAsync(source);
  }

  private clearLoadTimer() {
    if (this.loadTimer) clearTimeout(this.loadTimer);
    this.loadTimer = null;
  }

  async tick(forceRenew = false, seekTo?: number) {
    const entry = this.active;
    if (
      this.disposed ||
      !entry ||
      this.state.busy ||
      this.heartbeatBusy ||
      this.background ||
      this.state.error
    )
      return;
    this.heartbeatBusy = true;
    this.emit({ busy: true });
    const generation = this.generation;
    const isCurrent = () =>
      !this.disposed && this.active === entry && generation === this.generation;
    try {
      // Keep a healthy stream open. Only ask for a new URL for seek/resume or after a media error.
      const renew = forceRenew || this.recoverSource;
      let source;
      try {
        source = await this.api.heartbeat({ sessionId: entry.sessionId, renew });
      } catch (error) {
        if (!isCurrent()) return;
        if (failureCode(error) !== "PLAYBACK_EXPIRED") throw error;
        if (this.background) return; // The foreground heartbeat can replace the expired lease.
        // One replacement attempt; the server still enforces session ownership and stream limits.
        const replacement = await this.api.authorize({
          ...entry.target,
          fileId: entry.version.id,
          previousId: entry.sessionId,
        });
        if (!isCurrent()) {
          await this.api.end(replacement.sessionId).catch(() => undefined);
          return;
        }
        entry.sessionId = replacement.sessionId;
        source = { url: replacement.url, expiresIn: replacement.expiresIn };
      }
      if (!isCurrent()) return;
      if (source) {
        this.snapshot();
        this.recoverSource = false;
        const play = this.wantsToPlay && !this.state.ended && !this.background;
        if (seekTo !== undefined) entry.completed = false;
        this.player.pause();
        Object.assign(entry, source, { expiresAt: Date.now() + source.expiresIn * 1000 });
        await this.load(entry, play, seekTo);
      } else if (renew) {
        throw new Error("INVALID_PLAYBACK_SOURCE");
      }
      if (seekTo === undefined && isCurrent() && !this.recoverSource) await this.save();
      return Boolean(source);
    } catch (error) {
      if (generation === this.generation) this.fail(error);
    } finally {
      if (generation === this.generation) {
        this.heartbeatBusy = false;
        this.emit({ busy: false });
        // A native range request can fail while an ordinary heartbeat is in flight.
        if (this.recoverSource) void this.tick();
        else this.flushSkip();
      }
    }
  }

  async toggle() {
    if (!this.active || !this.state.ready || this.state.busy || this.state.error) return;
    if (this.player.playing) {
      this.wantsToPlay = false;
      this.player.pause();
      await this.save();
      return;
    }
    const entry = this.active;
    const generation = this.generation;
    await this.tick(entry.expiresAt <= Date.now() + 45_000);
    if (
      this.disposed ||
      this.active !== entry ||
      generation !== this.generation ||
      this.state.error ||
      this.background
    )
      return;
    if (this.state.ended) {
      if (this.pendingResume) this.pendingResume.position = 0;
      else this.player.currentTime = 0;
      entry.position = 0;
      entry.completed = false;
      this.emit({ ended: false, position: 0 });
    }
    // A replacement may still await metadata; its sourceLoad callback owns resume.
    this.wantsToPlay = true;
    if (this.pendingResume) this.pendingResume.play = true;
    else this.player.play();
  }

  skipBy(delta: number) {
    if (
      !this.active ||
      !this.state.ready ||
      this.state.busy ||
      this.state.ended ||
      this.state.error ||
      this.background ||
      !this.state.duration
    )
      return;
    const origin =
      this.pendingSkip?.origin ?? Math.min(seconds(this.player.currentTime), this.state.duration);
    const offset = (this.pendingSkip?.offset ?? 0) + delta;
    const position = Math.min(seconds(origin + offset), this.state.duration);
    this.pendingSkip = { origin, offset, position };
    if (this.skipTimer !== null) clearTimeout(this.skipTimer);
    this.skipTimer = setTimeout(() => {
      this.skipTimer = null;
      this.flushSkip();
    }, SKIP_DELAY_MS);
    this.emit({ skipPreview: position === origin ? null : { position, delta: position - origin } });
  }

  cancelSkip() {
    if (this.skipTimer !== null) clearTimeout(this.skipTimer);
    this.skipTimer = null;
    this.pendingSkip = null;
    if (this.state.skipPreview) this.emit({ skipPreview: null });
  }

  private flushSkip() {
    const skip = this.pendingSkip;
    if (!skip || this.skipTimer !== null || this.state.busy) return;
    this.pendingSkip = null;
    if (skip.position !== skip.origin) void this.commitSeek(skip.position);
  }

  async seek(position: number) {
    this.cancelSkip();
    await this.commitSeek(position);
  }

  private async commitSeek(position: number) {
    const entry = this.active;
    if (!entry || !this.state.ready || this.state.busy || this.state.error || this.background)
      return;
    const value = Math.min(seconds(position), this.state.duration);
    const generation = this.generation;
    const replaced = await this.tick(entry.expiresAt <= Date.now() + 45_000, value);
    if (
      this.disposed ||
      this.active !== entry ||
      generation !== this.generation ||
      this.state.error ||
      this.background
    )
      return;
    // On renewal, sourceLoad owns both the final seek and its progress update.
    if (replaced) return;
    const buffered =
      value >= this.state.position && value <= this.state.buffered ? this.state.buffered : 0;
    entry.position = value;
    entry.completed = false;
    this.player.currentTime = value;
    this.emit({ position: value, buffered, ended: false, skipPreview: null });
    await this.queueSave(entry);
  }

  setRate(rate: number) {
    if (this.isBusy() || !this.state.ready) return;
    this.player.playbackRate = rate;
    this.emit({ rate });
  }
  selectAudio(track: AudioTrack) {
    if (this.isBusy() || !this.state.ready) return;
    this.audioChoice = { language: track.language, label: track.label, name: track.name };
    this.player.audioTrack = track;
  }
  selectSubtitle(track: SubtitleTrack | null) {
    if (this.isBusy() || !this.state.ready) return;
    this.subtitleChoice = track
      ? { language: track.language, label: track.label, name: track.name }
      : null;
    this.player.subtitleTrack = track;
  }
  private restoreTracks() {
    if (this.pendingResume || !this.state.ready) return;
    const audio = this.state.audio.find(
      (track) =>
        track.language === this.audioChoice?.language &&
        track.label === this.audioChoice.label &&
        track.name === this.audioChoice.name,
    );
    const subtitle = this.state.subtitles.find(
      (track) =>
        track.language === this.subtitleChoice?.language &&
        track.label === this.subtitleChoice.label &&
        track.name === this.subtitleChoice.name,
    );
    if (audio && (!this.player.audioTrack || trackKey(this.player.audioTrack) !== trackKey(audio)))
      this.player.audioTrack = audio;
    if (!this.subtitleChoice) {
      if (this.player.subtitleTrack) this.player.subtitleTrack = null;
    } else if (
      subtitle &&
      (!this.player.subtitleTrack || trackKey(this.player.subtitleTrack) !== trackKey(subtitle))
    )
      this.player.subtitleTrack = subtitle;
  }

  setBackground(background: boolean) {
    if (this.disposed) return;
    this.background = background;
    if (background) {
      this.cancelSkip();
      this.wantsToPlay = false;
      if (this.pendingResume) this.pendingResume.play = false;
      this.player.pause();
      void this.save();
    } else void this.tick();
  }

  async stop() {
    ++this.generation;
    this.heartbeatBusy = false;
    this.clearLoadTimer();
    this.cancelSkip();
    const entry = this.active;
    if (!this.disposed) this.snapshot();
    this.recoverSource = false;
    this.wantsToPlay = false;
    this.active = null;
    this.pendingResume = null;
    if (!this.disposed) this.player.pause();
    this.emit({ active: null, ready: false, playing: false, busy: false, buffered: 0 });
    if (entry) {
      await this.queueSave(entry);
      await this.api.end(entry.sessionId).catch((warning: unknown) => this.emit({ warning }));
      this.invalidate();
    }
  }

  dispose() {
    if (this.disposed) return;
    // The focus owner calls dispose before release, so final progress is exact.
    this.snapshot();
    this.disposed = true;
    this.player.pause();
    this.clearLoadTimer();
    clearInterval(this.timer);
    clearInterval(this.bufferTimer);
    this.subscriptions.forEach((subscription) => subscription.remove());
    this.subscriptions = [];
    void this.stop();
  }
}
