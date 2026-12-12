import { router } from "expo-router";
import type { MediaCard } from "../types/catalog.types";

export function openMedia(media: Pick<MediaCard, "type" | "id">) {
  router.push({
    pathname: media.type === "MOVIE" ? "/movie/[id]" : "/show/[id]",
    params: { id: media.id },
  });
}
export function playMedia(kind: "movie" | "episode", id: string, mediaId: string, title: string) {
  router.push({ pathname: "/player/[id]", params: { id, kind, mediaId, title } });
}
