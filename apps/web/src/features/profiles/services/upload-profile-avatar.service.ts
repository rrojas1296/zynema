import { api } from "@/lib/axios";
import type { HttpResponse } from "@/types/http.types";

export async function uploadProfileAvatarService(file: File, signal?: AbortSignal) {
  const { data } = await api.post<HttpResponse<{ url: string }>>("/profiles/avatar", file, {
    headers: { "Content-Type": file.type },
    signal,
    timeout: 45_000,
  });
  return data;
}
