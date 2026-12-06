import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { BrowseStorageRequest } from "@/features/storage/types/storage.types";
import {
  createStorageDirectoryService,
  createStorageService,
  fetchStorageEntriesService,
  fetchStorageService,
  scanStorageService,
  fetchStorageDetailService,
  updateStorageService,
  removeStorageService,
} from "@/features/storage/services/storage-services";

export function useFetchStorageDetail(id: string) {
  return useQuery({
    queryKey: ["admin", "storage", id],
    queryFn: ({ signal }) => fetchStorageDetailService(id, signal),
    enabled: Boolean(id),
  });
}
export function useUpdateStorage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: updateStorageService,
    onSuccess: async () => {
      await Promise.all(
        [["admin", "storage"], ["catalog"], ["home"], ["media"]].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}
export function useRemoveStorage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: removeStorageService,
    onSuccess: async () => {
      await Promise.all(
        [["admin", "storage"], ["admin", "trash"], ["catalog"], ["home"], ["media"]].map(
          (queryKey) => client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}

export function useScanStorage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: scanStorageService,
    onSuccess: async () => {
      await Promise.all(
        [["admin", "dashboard"], ["admin", "media"], ["home"], ["catalog"], ["media"]].map(
          (queryKey) => client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}

export function useFetchStorage(q = "", page = 1) {
  return useQuery({
    queryKey: ["admin", "storage", q, page],
    queryFn: ({ signal }) => fetchStorageService({ q, page }, signal),
  });
}
export function useCreateStorage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: createStorageService,
    gcTime: 0,
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "storage"] }),
  });
}
export function useFetchStorageEntries(id: string, input: BrowseStorageRequest) {
  return useQuery({
    queryKey: ["admin", "storage-entries", id, input],
    queryFn: ({ signal }) => fetchStorageEntriesService(id, input, signal),
    enabled: Boolean(id),
  });
}
export function useCreateStorageDirectory(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: createStorageDirectoryService,
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "storage-entries", id] }),
  });
}
