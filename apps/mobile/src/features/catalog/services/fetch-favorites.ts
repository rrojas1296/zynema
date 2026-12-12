import { api } from "@/lib/api";
import type { HttpResponse, PaginatedResponse } from "@/types/http";
import type { Locale, MediaCard } from "../types/catalog.types";

export async function fetchFavorites(
  profileId: string,
  locale: Locale,
  page: number,
  q: string,
  signal?: AbortSignal,
) {
  const { data } = await api.get<HttpResponse<PaginatedResponse<MediaCard>>>("/favorites", {
    params: { profileId, locale, page, q },
    signal,
  });
  return data.data;
}
