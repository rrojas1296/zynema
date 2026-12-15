import type { Details } from "@/features/catalog/types/catalog";

export type WatchTitle = (
  title: string,
  kind: "movie" | "episode",
  id: string,
  seasons?: Details["seasons"],
) => void;
