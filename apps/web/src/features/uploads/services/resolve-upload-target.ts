import { api } from "@/lib/axios";
import type { HttpResponse } from "@/types/http.types";
import type { MediaType } from "@/features/catalog/types/catalog.types";

export async function resolveUploadTarget(
  input: {
    type: MediaType;
    operationId?: string;
    mediaId?: string;
    tmdbId?: number;
    title?: string;
    year?: number;
  },
  signal?: AbortSignal,
) {
  const { data } = await api.post<HttpResponse<{ id: string }>>("/imports/target", input, {
    signal,
    timeout: 30_000,
  });
  return data.data.id;
}
