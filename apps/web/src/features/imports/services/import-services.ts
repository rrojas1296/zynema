import type { Locale, MediaType } from "@/features/catalog/types/catalog.types";
import { api } from "@/lib/axios";
import type { HttpResponse, PaginatedResponse } from "@/types/http.types";

export interface TmdbMatch {
  id: number;
  title: string;
  year: number | null;
  poster: string | null;
}
export interface TmdbSeason {
  episodes: {
    number: number;
    still: string | null;
    translations: { locale: Locale; title: string; overview: string }[];
  }[];
}

export async function fetchTmdbSeasonService(tmdbId: number, season: number, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<TmdbSeason>>("/admin/tmdb/season", {
    params: { tmdbId, season },
    signal,
  });
  return data;
}

export interface ImportSummary {
  id: string;
  type: MediaType;
  status: string;
  createdAt: string;
}
export interface ImportDetails extends ImportSummary {
  items: { id: string; key: string; status: string; error: string | null }[];
}
export interface ImportRequest {
  type: MediaType;
  storageId: string;
  tmdbId?: number;
  mediaId?: string;
  title?: string;
  year?: number;
  files: {
    key: string;
    season?: number;
    episode?: number;
    tmdbId?: number;
    title?: string;
    year?: number;
  }[];
}

export async function searchTmdbService(
  params: { type: MediaType; locale: Locale; q: string; page: number },
  signal?: AbortSignal,
) {
  const { data } = await api.get<HttpResponse<{ items: TmdbMatch[]; totalPages: number }>>(
    "/admin/tmdb/search",
    { params, signal },
  );
  return data;
}
export async function importMediaService(payload: ImportRequest) {
  const { data } = await api.post<HttpResponse<ImportDetails>>("/imports", payload, {
    timeout: 180_000,
  });
  return data;
}
export async function fetchImportsService(
  params: { q: string; page: number },
  signal?: AbortSignal,
) {
  const { data } = await api.get<HttpResponse<PaginatedResponse<ImportSummary>>>("/imports", {
    params,
    signal,
  });
  return data;
}
export async function fetchImportService(id: string, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<ImportDetails>>(`/imports/${id}`, { signal });
  return data;
}
