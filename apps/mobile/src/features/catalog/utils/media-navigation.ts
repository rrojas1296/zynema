import { router, type Href } from "expo-router";
import type { MediaCard } from "../types/catalog.types";

export function mediaDetailsHref(media: Pick<MediaCard, "type" | "id">): Href {
  return {
    pathname: media.type === "MOVIE" ? "/movie/[id]" : "/show/[id]",
    params: { id: media.id },
  };
}

export function openMedia(media: Pick<MediaCard, "type" | "id">) {
  router.push(mediaDetailsHref(media));
}
export function playMedia(kind: "movie" | "episode", id: string, mediaId: string, title: string) {
  router.push({ pathname: "/player/[id]", params: { id, kind, mediaId, title } });
}
