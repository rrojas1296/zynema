import { api } from "@/lib/api";
import type { HttpResponse } from "@/types/http";
import type { FavoriteInput } from "../types/catalog.types";

export async function setFavorite(input: FavoriteInput, signal?: AbortSignal) {
  const { data } = await api.put<HttpResponse<{ favorite: boolean }>>("/favorites", input, {
    signal,
  });
  return data.data;
}
