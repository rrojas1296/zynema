export type Target = { id: string; kind: "movie" | "episode"; profileId: string };
export interface Version {
  id: string;
  mimeType: string;
  height: number | null;
  codec: string | null;
}
export interface Source {
  url: string;
  expiresIn: number;
}
export interface Lease extends Source {
  sessionId: string;
  position: number;
}
