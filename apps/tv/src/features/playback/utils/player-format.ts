import type { Version } from "@/features/playback/types/playback";
import { ApiError, describe } from "@/shared/http/api-error";

export function preferredVersion(items: Version[], video: HTMLVideoElement) {
  const compatible = items.filter((version) => video.canPlayType(version.mimeType));
  const pool = compatible.length ? compatible : items;
  const ranked = pool
    .filter((version) => version.height != null)
    .sort((a, b) => (b.height ?? 0) - (a.height ?? 0));
  // Start at 720p when available; otherwise use the best known height below it or the smallest above it.
  const preferred =
    ranked.find((version) => (version.height ?? 0) <= 720) ?? ranked[ranked.length - 1];
  if (preferred) return preferred;
  return (
    pool.find(
      (version) => version.mimeType === "video/mp4" && /^(h264|avc)/i.test(version.codec ?? ""),
    ) ?? pool[0]
  );
}

export function stamp(seconds: number) {
  const value = Math.floor(Math.max(0, seconds));
  const two = (number: number) => String(number).padStart(2, "0");
  const hours = Math.floor(value / 3600);
  return `${hours ? `${hours}:` : ""}${two(Math.floor(value / 60) % 60)}:${two(value % 60)}`;
}

export function playerError(error: unknown) {
  return error instanceof ApiError
    ? describe(error)
    : "El televisor no pudo reproducir este archivo. Prueba otra versión si está disponible.";
}
