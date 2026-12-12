import type { Details, Progress } from "../types/catalog.types";

export function progressPercent(progress?: Progress) {
  if (!progress || !Number.isFinite(progress.position) || !(progress.duration > 0)) return 0;
  return Math.round(Math.min(1, Math.max(0, progress.position / progress.duration)) * 100);
}
export function playbackTarget(detail: Details) {
  if (detail.type === "MOVIE") {
    const progress = detail.progress.find((entry) => entry.episodeId === null);
    return {
      kind: "movie" as const,
      id: detail.id,
      resuming: Boolean(progress && !progress.completed && progress.position > 0),
    };
  }
  const episodes = detail.seasons.flatMap((season) => season.episodes);
  const pending = detail.progress.find(
    (entry) =>
      entry.episodeId &&
      !entry.completed &&
      entry.position > 0 &&
      episodes.some((episode) => episode.id === entry.episodeId),
  );
  const completed = new Set(
    detail.progress.filter((entry) => entry.completed).map((entry) => entry.episodeId),
  );
  const selected =
    episodes.find((episode) => episode.id === pending?.episodeId) ??
    episodes.find((episode) => !completed.has(episode.id)) ??
    episodes[0];
  return selected
    ? { kind: "episode" as const, id: selected.id, resuming: pending?.episodeId === selected.id }
    : null;
}
