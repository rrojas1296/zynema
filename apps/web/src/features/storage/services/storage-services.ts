import type {
  BrowseStorageRequest,
  StorageInput,
  StoragePage,
  StorageType,
} from "@/features/storage/types/storage.types";
import { api } from "@/lib/axios";
import type { HttpResponse, PaginatedResponse } from "@/types/http.types";

export interface StorageSummary {
  id: string;
  name: string;
  type: StorageType;
  enabled: boolean;
  createdAt: string;
}
export interface ScanSummary {
  newFiles: string[];
  missing: string[];
  changed: string[];
  truncated: boolean;
}

export async function scanStorageService({ id, path }: { id: string; path: string }) {
  const { data } = await api.post<HttpResponse<ScanSummary>>(
    `/storage/${id}/scan`,
    { path },
    { timeout: 120_000 },
  );
  return data;
}

export async function fetchStorageDetailService(id: string, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<StorageSummary>>(`/storage/${id}`, { signal });
  return data;
}

export async function updateStorageService({
  id,
  body,
}: {
  id: string;
  body: { name: string; enabled: boolean };
}) {
  const { data } = await api.patch<HttpResponse<StorageSummary>>(`/storage/${id}`, body);
  return data;
}

export async function removeStorageService(id: string) {
  await api.delete<void>(`/storage/${id}`);
}

export async function fetchStorageService(
  params: { q: string; page: number },
  signal?: AbortSignal,
) {
  const { data } = await api.get<HttpResponse<PaginatedResponse<StorageSummary>>>("/storage", {
    params,
    signal,
  });
  return data;
}
export async function createStorageService(input: StorageInput) {
  const { data } = await api.post<HttpResponse<StorageSummary>>("/storage", input, {
    timeout: 30_000,
  });
  return data;
}
export async function fetchStorageEntriesService(
  id: string,
  params: BrowseStorageRequest,
  signal?: AbortSignal,
) {
  const { data } = await api.get<HttpResponse<StoragePage>>(`/storage/${id}/entries`, {
    params,
    signal,
  });
  return data;
}
export async function createStorageDirectoryService({
  id,
  ...input
}: {
  id: string;
  path: string;
  name: string;
}) {
  const { data } = await api.post<HttpResponse<null>>(`/storage/${id}/directories`, input);
  return data;
}
