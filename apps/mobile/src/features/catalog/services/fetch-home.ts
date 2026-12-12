import { api } from "@/lib/api";
import type { HttpResponse } from "@/types/http";
import type { HomeResponse, Locale } from "../types/catalog.types";

export async function fetchHome(profileId: string, locale: Locale, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<HomeResponse>>("/home", {
    params: { profileId, locale },
    signal,
  });
  return data.data;
}
