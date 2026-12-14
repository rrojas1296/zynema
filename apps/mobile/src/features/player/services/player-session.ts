import type { AudioTrack, SubtitleTrack, VideoPlayer } from "expo-video";
import type { PlaybackServices } from "./playback-services";
import type { PlaybackSource, PlaybackTarget, VideoVersion } from "../types/playback.types";
import { failureCode, seconds, trackKey, videoSource } from "../utils/playback";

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
  private pendingResume: { uri: string; position: number; play: boolean } | null = null;
  private subscriptions: { remove(): void }[] = [];
  private timer: ReturnType<typeof setInterval>;
  private loadTimer: ReturnType<typeof setTimeout> | null = null;
  private audioChoice: { language: string; label: string; name?: string } | null = null;
  private subtitleChoice: { language: string; label: string; name?: string } | null = null;

  constructor(
    private player: VideoPlayer,
    private api: PlaybackServices,
    private serverUrl: string,
    private publish: (value: PlayerState) => void,
    private invalidate: () => void,
  ) {
    player.timeUpdateEventInterval = 0.5;
    player.staysActiveInBackground = false;
    player.loop = false;
    player.bufferOptions = { preferredForwardBufferDuration: 20, maxBufferBytes: 32 * 1024 * 1024 };
    this.subscriptions = [
      player.addListener("timeUpdate", ({ currentTime, bufferedPosition }) => {
        if (!this.active || this.pendingResume || this.recoverSource || this.state.error) return;
        this.active.position = seconds(currentTime);
        this.emit({ position: seconds(currentTime), buffered: Math.max(0, bufferedPosition) });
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
        const position = Math.min(resume.position, Math.max(0, duration - 0.1));
        this.active.position = position;
        player.currentTime = position;
        player.playbackRate = this.state.rate;
        this.emit({
          ready: true,
          position,
          duration,
          audio: event.availableAudioTracks,
          subtitles: event.availableSubtitleTracks,
        });
        this.restoreTracks();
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
    this.emit({ error, buffering: false, busy: false });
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

  private async load(entry: Active, play: boolean) {
    const source = videoSource(entry.url, this.serverUrl, entry.version.mimeType);
    // videoSource always returns an object; do not fetch/blob/cache the media in JS.
    const uri = typeof source === "object" && source ? source.uri : undefined;
    if (!uri) throw new Error("INVALID_PLAYBACK_URL");
    this.clearLoadTimer();
    const resume = { uri, position: entry.position, play };
    this.pendingResume = resume;
    this.loadTimer = setTimeout(() => {
      if (this.pendingResume === resume) this.fail(new Error("PLAYBACK_LOAD_TIMEOUT"));
    }, 30_000);
    this.emit({ ready: false, buffering: true });
    await this.player.replaceAsync(source);
  }

  private clearLoadTimer() {
    if (this.loadTimer) clearTimeout(this.loadTimer);
    this.loadTimer = null;
  }

  async tick(forceRenew = false) {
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
        this.player.pause();
        Object.assign(entry, source, { expiresAt: Date.now() + source.expiresIn * 1000 });
        await this.load(entry, play);
      } else if (renew) {
        throw new Error("INVALID_PLAYBACK_SOURCE");
      }
      if (isCurrent() && !this.recoverSource) await this.save();
    } catch (error) {
      if (generation === this.generation) this.fail(error);
    } finally {
      if (generation === this.generation) {
        this.heartbeatBusy = false;
        this.emit({ busy: false });
        // A native range request can fail while an ordinary heartbeat is in flight.
        if (this.recoverSource) void this.tick();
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

  async seek(position: number) {
    if (!this.active || !this.state.ready || this.state.busy || this.state.error) return;
    const value = Math.min(seconds(position), this.state.duration);
    const entry = this.active;
    const generation = this.generation;
    await this.tick(entry.expiresAt <= Date.now() + 45_000);
    if (
      this.disposed ||
      this.active !== entry ||
      generation !== this.generation ||
      this.state.error
    )
      return;
    entry.position = value;
    entry.completed = false;
    if (this.pendingResume) this.pendingResume.position = value;
    else this.player.currentTime = value;
    this.emit({ position: value, ended: false });
    if (!this.pendingResume) await this.save();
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
    const entry = this.active;
    if (!this.disposed) this.snapshot();
    this.recoverSource = false;
    this.wantsToPlay = false;
    this.active = null;
    this.pendingResume = null;
    if (!this.disposed) this.player.pause();
    this.emit({ active: null, ready: false, playing: false, busy: false });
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
    this.subscriptions.forEach((subscription) => subscription.remove());
    this.subscriptions = [];
    void this.stop();
  }
}
