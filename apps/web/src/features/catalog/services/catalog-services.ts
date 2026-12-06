import { api } from "@/lib/axios";
import type {
  CatalogQuery,
  Details,
  Genre,
  HomeResponse,
  Locale,
  MediaCard,
  MediaType,
} from "@/features/catalog/types/catalog.types";
import type { HttpResponse, PaginatedResponse } from "@/types/http.types";

export async function fetchCatalogService(params: CatalogQuery, signal?: AbortSignal) {
  const path =
    params.type === "MOVIE" ? "/movies" : params.type === "SERIES" ? "/series" : "/search";
  const { data } = await api.get<HttpResponse<PaginatedResponse<MediaCard>>>(path, {
    params,
    signal,
  });
  return data;
}

export async function fetchMediaService(
  type: MediaType,
  id: string,
  locale: Locale,
  profileId: string,
  signal?: AbortSignal,
) {
  const { data } = await api.get<HttpResponse<Details>>(
    `/${type === "MOVIE" ? "movies" : "series"}/${id}`,
    {
      params: { locale, profileId },
      signal,
    },
  );
  return data;
}

export async function fetchGenresService(locale: Locale, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<Genre[]>>("/genres", { params: { locale }, signal });
  return data;
}

export async function fetchHomeService(profileId: string, locale: Locale, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<HomeResponse>>("/home", {
    params: { profileId, locale },
    signal,
  });
  return data;
}

export async function fetchFavoritesService(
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
  return data;
}

export async function setFavoriteService(input: {
  profileId: string;
  mediaId: string;
  favorite: boolean;
}) {
  const { data } = await api.put<HttpResponse<{ favorite: boolean }>>("/favorites", input);
  return data;
}
