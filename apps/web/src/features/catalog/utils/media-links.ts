import type { MediaType } from "@/features/catalog/types/catalog.types";

export const mediaPath = (type: MediaType, id: string) =>
  `/${type === "MOVIE" ? "movie" : "series"}/${id}`;
export const watchPath = (kind: "movie" | "episode", id: string, seriesId?: string) =>
  `/watch/${kind}-${id}${seriesId ? `?series=${encodeURIComponent(seriesId)}` : ""}`;
