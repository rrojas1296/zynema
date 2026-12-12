import { api } from "@/lib/api";
import type { HttpResponse } from "@/types/http";
import type { Preferences } from "@/features/settings/types/preferences";

export async function fetchPreferences(signal?: AbortSignal): Promise<Preferences> {
  const { data } = await api.get<HttpResponse<Preferences>>("/account/preferences", { signal });
  return data.data;
}

export async function savePreferences(input: Preferences): Promise<Preferences> {
  const { data } = await api.put<HttpResponse<Preferences>>("/account/preferences", input);
  return data.data;
}
