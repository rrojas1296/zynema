import { api } from "@/lib/api";
import type { HttpResponse } from "@/types/http";
import type { Genre, Locale } from "../types/catalog.types";

export async function fetchGenres(locale: Locale, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<Genre[]>>("/genres", { params: { locale }, signal });
  return data.data;
}
