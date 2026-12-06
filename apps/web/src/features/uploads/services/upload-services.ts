import axios from "axios";
import { api } from "@/lib/axios";
import type { HttpResponse } from "@/types/http.types";

interface StartUpload {
  id: string;
  storageId: string;
  targetId: string;
  kind: "movie" | "episode";
  folder: string;
  originalName: string;
  size: number;
}
interface UploadPlan {
  id: string;
  mode: "multipart" | "local";
  partSize: number;
}

export async function startUploadService(input: StartUpload) {
  const { data } = await api.post<HttpResponse<UploadPlan>>("/uploads", input, {
    timeout: 20_000,
  });
  return data;
}
export async function signPartService(id: string, part: number, signal: AbortSignal) {
  const { data } = await api.post<HttpResponse<{ url: string }>>(
    `/uploads/${id}/parts/${part}`,
    null,
    { signal },
  );
  return data;
}
export async function putRemotePartService(
  url: string,
  part: Blob,
  signal: AbortSignal,
  progress: (loaded: number) => void,
) {
  await axios.put<void>(url, part, {
    signal,
    timeout: 180_000,
    onUploadProgress: ({ loaded }) => progress(loaded),
  });
}
export async function putLocalBytesService(
  id: string,
  file: File,
  signal: AbortSignal,
  progress: (loaded: number) => void,
) {
  await api.put<HttpResponse<{ id: string; status: string }>>(`/uploads/${id}/data`, file, {
    signal,
    timeout: 3_600_000,
    headers: { "Content-Type": "application/octet-stream" },
    onUploadProgress: ({ loaded }) => progress(loaded),
  });
}
export async function completeUploadService(id: string, signal: AbortSignal) {
  const { data } = await api.post<HttpResponse<{ id: string; status: string }>>(
    `/uploads/${id}/complete`,
    null,
    { signal, timeout: 180_000 },
  );
  return data;
}
async function uploadReady(id: string) {
  try {
    const { data } = await api.get<HttpResponse<{ status: string }>>(`/uploads/${id}`, {
      timeout: 180_000,
    });
    return data.data.status === "READY";
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return false;
    throw error;
  }
}
export async function abortUploadService(id: string): Promise<"READY" | "CANCELED"> {
  if (await uploadReady(id)) return "READY";
  try {
    await api.delete<void>(`/uploads/${id}`, { timeout: 180_000 });
  } catch (error) {
    if (!axios.isAxiosError(error) || error.response?.status !== 404) throw error;
    if (await uploadReady(id)) return "READY";
  }
  return "CANCELED";
}
