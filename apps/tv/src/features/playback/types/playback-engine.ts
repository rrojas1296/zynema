export interface PlaybackEngine {
  load(url: string, signal: AbortSignal): Promise<void>;
  play(): Promise<void>;
  pause(): void;
  seek(seconds: number): void;
  position(): number;
  duration(): number;
  paused(): boolean;
  release(): void;
}
