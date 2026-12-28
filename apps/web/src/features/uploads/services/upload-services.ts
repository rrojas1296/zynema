import axios from "axios";
import { api } from "@/lib/axios";
import type { HttpResponse } from "@/types/http.types";
import type { BrowserInspection, UploadTarget } from "../types";

interface StartUpload extends UploadTarget {
  id: string;
  originalName: string;
  size: number;
  lastModified?: number;
  browserInspection?: BrowserInspection;
}
interface UploadPlan {
  id: string;
  mode: "multipart" | "local";
  partSize: number;
}
export async function startUploadService(input: StartUpload, signal?: AbortSignal) {
  const { data } = await api.post<HttpResponse<UploadPlan>>("/uploads", input, {
    signal,
    timeout: 20_000,
  });
  return data;
}
export async function signPartService(
  id: string,
  part: number,
  checksum: string,
  signal: AbortSignal,
) {
  const { data } = await api.post<HttpResponse<{ url: string }>>(
    `/uploads/${id}/parts/${part}`,
    { checksum },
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
