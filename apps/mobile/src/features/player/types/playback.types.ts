export interface PlaybackTarget {
  profileId: string;
  kind: "movie" | "episode";
  id: string;
}

export interface VideoVersion {
  id: string;
  mimeType: string;
  duration: number;
  width: number | null;
  height: number | null;
  codec: string | null;
  codecString?: string | null;
  tracks?: { type: string; codecString?: string | null }[];
  bitrate: number | null;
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

// Deliberately local, read-only subset of GET /series/:mediaId. No catalog ownership.
export interface PlayerEpisode {
  id: string;
  number: number;
  title: string;
  still: string | null;
}
export interface PlayerSeason {
  id: string;
  number: number;
  episodes: PlayerEpisode[];
}
export interface SeriesDetails {
  title: string;
  seasons: PlayerSeason[];
}
export interface PlayerContext {
  serverId: string;
  serverUrl: string;
  accountId: string;
  profileId: string;
}
export type PlayerLocale = "es" | "en" | "pt";
