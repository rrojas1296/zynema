export interface PlaybackTarget {
  profileId: string;
  kind: "movie" | "episode";
  id: string;
}
export interface VideoVersion {
  id: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  codec: string | null;
  codecString?: string | null;
  tracks?: { type: string; codecString?: string | null }[];
  bitrate: number | null;
  duration: number;
}
export interface Source {
  url: string;
  expiresIn: number;
}
export interface PlaybackSource extends Source {
  sessionId: string;
  position: number;
}
export interface SaveProgress {
  sessionId: string;
  position: number;
  completed: boolean;
}
