import { api } from "@/lib/axios";
import type { HttpResponse } from "@/types/http.types";
import type { UploadSnapshot } from "@/features/uploads/types";
import { startUploadService, signPartService, putRemotePartService } from "./upload-services";

export const queueTransport = {
  async list(signal: AbortSignal, watch: string[] = []) {
    const { data } = await api.get<HttpResponse<UploadSnapshot[]>>("/uploads", {
      signal,
      params: watch.length ? { watch: watch.join(",") } : undefined,
    });
    return data.data;
  },
  start: startUploadService,
  async status(id: string, signal: AbortSignal) {
    const { data } = await api.get<HttpResponse<UploadSnapshot>>(`/uploads/${id}`, { signal });
    return data.data;
  },
  async part(
    id: string,
    number: number,
    chunk: Blob,
    checksum: string,
    mode: "local" | "multipart",
    signal: AbortSignal,
    progress: (bytes: number) => void,
  ) {
    if (mode === "multipart") {
      const { data } = await signPartService(id, number, checksum, signal);
      await putRemotePartService(data.url, chunk, signal, progress);
      await api.post(
        `/uploads/${id}/parts/${number}/confirm`,
        { checksum },
        { signal, timeout: 60_000 },
      );
    } else {
      await api.put(`/uploads/${id}/parts/${number}`, chunk, {
        signal,
        timeout: 180_000,
        headers: { "Content-Type": "application/octet-stream", "X-Upload-Checksum": checksum },
        onUploadProgress: ({ loaded }) => progress(loaded),
      });
    }
  },
  async complete(id: string, signal: AbortSignal) {
    const { data } = await api.post<HttpResponse<UploadSnapshot>>(`/uploads/${id}/complete`, null, {
      signal,
      timeout: 30_000,
    });
    return data.data;
  },
  async retry(id: string, signal: AbortSignal) {
    const { data } = await api.post<HttpResponse<UploadSnapshot>>(`/uploads/${id}/retry`, null, {
      signal,
    });
    return data.data;
  },
  async cancel(id: string, signal: AbortSignal) {
    await api.delete(`/uploads/${id}`, { signal, timeout: 30_000 });
  },
};
export type QueueTransport = typeof queueTransport;
