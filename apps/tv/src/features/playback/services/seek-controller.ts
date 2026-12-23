export type SeekPreview = {
  mode: "select" | "quick" | "applying";
  origin: number;
  destination: number;
};

type SeekContext = { position: number; duration: number; playing: boolean };
type SeekActions = {
  preview: (value: SeekPreview | null) => void;
  pause: () => void;
  restore: (playing: boolean) => void;
  apply: (position: number, resume: boolean | null, valid: () => boolean) => Promise<void>;
};

// One draft for both remote scrubbing and debounced transport buttons.
export class SeekController {
  private draft: SeekPreview | null = null;
  private resume: boolean | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private direction = 0;
  private heldSince = 0;
  private holdTimer: ReturnType<typeof setInterval> | undefined;
  private queued: SeekPreview | null = null;
  private queuedAt = 0;
  private generation = 0;

  private actions: SeekActions;

  constructor(actions: SeekActions) {
    this.actions = actions;
  }

  updateActions(actions: SeekActions) {
    this.actions = actions;
  }

  private publish(value: SeekPreview | null) {
    this.draft = value;
    this.actions.preview(value);
  }

  private clearTimer() {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private clamp(value: number, duration: number) {
    return Math.max(0, Math.min(Math.max(0, duration - 0.05), value));
  }

  select(context: SeekContext, offset = 0) {
    if (this.draft?.mode === "applying") return;
    this.clearTimer();
    if (this.draft?.mode !== "select") {
      const destination = this.draft?.destination ?? context.position;
      this.resume = context.playing;
      this.actions.pause();
      this.publish({ mode: "select", origin: context.position, destination });
    }
    this.publish({
      ...this.draft!,
      destination: this.clamp(this.draft!.destination + offset, context.duration),
    });
  }

  step(direction: number, repeat: boolean, context: SeekContext) {
    if (this.draft?.mode === "applying") return;
    if (repeat && this.direction === direction) return;
    this.release();
    this.direction = direction;
    this.heldSince = Date.now();
    this.select(context, direction * 10);
    this.holdTimer = setInterval(() => {
      const held = Date.now() - this.heldSince;
      const seconds = held >= 3000 ? 60 : held >= 1000 ? 30 : 10;
      this.select(context, direction * seconds);
    }, 180);
  }

  release() {
    clearInterval(this.holdTimer);
    this.holdTimer = undefined;
    this.direction = 0;
  }

  quick(offset: number, context: SeekContext) {
    if (this.draft?.mode === "applying") {
      this.queued = {
        mode: "quick",
        origin: this.queued?.origin ?? this.draft.destination,
        destination: this.clamp((this.queued?.destination ?? this.draft.destination) + offset, context.duration),
      };
      this.queuedAt = Date.now();
      this.publish({ ...this.draft, destination: this.queued.destination });
      return;
    }
    if (this.draft?.mode === "select") {
      this.select(context, offset);
      return;
    }
    this.clearTimer();
    this.publish({
      mode: "quick",
      origin: this.draft?.origin ?? context.position,
      destination: this.clamp((this.draft?.destination ?? context.position) + offset, context.duration),
    });
    this.timer = setTimeout(() => void this.confirm(), 300);
  }

  async confirm() {
    if (!this.draft || this.draft.mode === "applying") return;
    this.clearTimer();
    this.release();
    const { destination } = this.draft;
    const generation = this.generation;
    this.publish({ ...this.draft, mode: "applying" });
    try {
      await this.actions.apply(destination, this.resume, () => generation === this.generation);
    } finally {
      if (generation === this.generation) {
        this.resume = null;
        const queued = this.queued;
        this.queued = null;
        this.publish(queued);
        if (queued)
          this.timer = setTimeout(() => void this.confirm(), Math.max(0, 300 - (Date.now() - this.queuedAt)));
      }
    }
  }

  cancel() {
    if (!this.draft || this.draft.mode === "applying") return false;
    const resume = this.resume;
    this.reset();
    if (resume !== null) this.actions.restore(resume);
    return true;
  }

  reset() {
    this.generation++;
    this.clearTimer();
    this.resume = null;
    this.queued = null;
    this.release();
    this.publish(null);
  }
}
