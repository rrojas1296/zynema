import type { VideoVersion } from "@/features/player/types/playback.types";

export function compatibleVersions(versions: VideoVersion[], video: HTMLVideoElement | null) {
  const element = video ?? document.createElement("video");
  return versions.filter(({ mimeType, codecString, tracks }) => {
    // Unknown decoder profiles are not evidence of Direct Play support.
    if (!codecString || !tracks || !element.canPlayType(mimeType)) return false;
    const audio = tracks.filter((track) => track.type === "audio");
    if (audio.some((track) => !track.codecString)) return false;
    const codecs = [codecString, ...audio.map((track) => track.codecString)].join(",");
    return Boolean(element.canPlayType(`${mimeType}; codecs="${codecs}"`));
  });
}

export function preferredVersion(versions: VideoVersion[], preferred = "auto") {
  const connection = (navigator as Navigator & { connection?: { downlink?: number } }).connection;
  const downlink = connection?.downlink;
  const budget = downlink ? downlink * 1_000_000 * 0.72 : Infinity;
  const viewport = Math.max(720, Math.min(2160, screen.height * devicePixelRatio));
  const sorted = [...versions].sort(
    (a, b) => (b.height ?? 0) - (a.height ?? 0) || (a.bitrate ?? 0) - (b.bitrate ?? 0),
  );
  return (
    (preferred !== "auto"
      ? sorted.find((version) => version.height === Number(preferred))
      : undefined) ??
    sorted.find(
      (version) => (version.height ?? 0) <= viewport && (version.bitrate ?? 0) <= budget,
    ) ??
    sorted.at(-1)
  );
}
