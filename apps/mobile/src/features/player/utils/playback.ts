import type { AudioTrack, SubtitleTrack, VideoSource } from "expo-video";
import type { VideoVersion } from "../types/playback.types";

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function seconds(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(86_400, value)) : 0;
}

export function formatTime(value: number) {
  const total = Math.floor(seconds(value));
  const minutes = Math.floor(total / 60);
  const rest = String(total % 60).padStart(2, "0");
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${rest}`
    : `${minutes}:${rest}`;
}

export function preferredVersion(
  versions: VideoVersion[],
  quality: "auto" | "720" | "1080" | "2160",
) {
  if (quality === "auto") return versions[0];
  const limit = Number(quality);
  const candidates = versions
    .filter((version) => version.height !== null && version.height > 0)
    .sort((a, b) => (a.height ?? 0) - (b.height ?? 0));
  return (
    candidates.filter((version) => (version.height ?? 0) <= limit).at(-1) ??
    candidates[0] ??
    versions[0]
  );
}

export function versionLabel(version: VideoVersion) {
  return [
    version.height ? `${version.height}p` : version.mimeType,
    version.codec,
    version.bitrate ? `${(version.bitrate / 1_000_000).toFixed(1)} Mbps` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

// SDK 58 track IDs are optional (notably on iOS). Do not treat undefined as "off".
export function trackKey(track: AudioTrack | SubtitleTrack) {
  return track.id ?? `${track.language}|${track.label}|${track.name ?? ""}`;
}

export function videoSource(url: string, serverUrl: string, mimeType: string): VideoSource {
  const uri = new URL(url, `${serverUrl.replace(/\/$/, "")}/`);
  if (!["http:", "https:"].includes(uri.protocol) || uri.username || uri.password)
    throw new Error("INVALID_PLAYBACK_URL");
  // Insecure streaming inherits only the explicit consent for the selected local API origin.
  // A signed URL is a credential too: never silently accept a remote HTTP downgrade.
  if (
    uri.protocol === "http:" &&
    (uri.origin !== new URL(serverUrl).origin || !serverUrl.startsWith("http://"))
  )
    throw new Error("INVALID_PLAYBACK_URL");
  // Signed local tickets and S3 URLs authenticate themselves. NO bearer/cookies/axios here.
  return {
    uri: uri.href,
    useCaching: false,
    contentType: /mpegurl/i.test(mimeType) ? "hls" : /dash\+xml/i.test(mimeType) ? "dash" : "auto",
  };
}

export function failureCode(error: unknown): string {
  const response = (error as { response?: { data?: { message?: unknown }; status?: number } })
    ?.response;
  const message = response?.data?.message;
  return typeof message === "string"
    ? message
    : error instanceof Error
      ? error.message
      : "PLAYBACK_FAILED";
}
