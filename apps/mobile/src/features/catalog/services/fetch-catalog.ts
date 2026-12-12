import { api } from "@/lib/api";
import type { HttpResponse, PaginatedResponse } from "@/types/http";
import type { CatalogQuery, MediaCard } from "../types/catalog.types";

export async function fetchCatalog(params: CatalogQuery, signal?: AbortSignal) {
  const path =
    params.type === "MOVIE" ? "/movies" : params.type === "SERIES" ? "/series" : "/search";
  const { data } = await api.get<HttpResponse<PaginatedResponse<MediaCard>>>(path, {
    params,
    signal,
  });
  return data.data;
}
