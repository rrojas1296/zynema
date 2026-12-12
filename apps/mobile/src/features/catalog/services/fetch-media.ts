import { api } from "@/lib/api";
import type { HttpResponse } from "@/types/http";
import type { Details, Locale, MediaType } from "../types/catalog.types";

export async function fetchMedia(
  type: MediaType,
  id: string,
  locale: Locale,
  profileId: string,
  signal?: AbortSignal,
) {
  const { data } = await api.get<HttpResponse<Details>>(
    `/${type === "MOVIE" ? "movies" : "series"}/${encodeURIComponent(id)}`,
    {
      params: { locale, profileId },
      signal,
    },
  );
  return data.data;
}
