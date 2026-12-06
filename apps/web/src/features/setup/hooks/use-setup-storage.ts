import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createSetupDirectoryService,
  listSetupStorageService,
  testSetupStorageService,
} from "@/features/setup/services/setup-services";
import type {
  BrowseStorageRequest,
  StorageCredentials,
} from "@/features/storage/types/storage.types";

export interface SetupStorageSource {
  id: string;
  credentials: StorageCredentials;
  token: string;
}

export function useTestSetupStorage() {
  return useMutation({
    mutationFn: (execute: () => ReturnType<typeof testSetupStorageService>) => execute(),
    gcTime: 0,
  });
}

export function useListSetupStorage(
  source: SetupStorageSource | null,
  input: BrowseStorageRequest,
) {
  return useQuery({
    queryKey: ["setup-storage", source?.id, input],
    queryFn: ({ signal }) => {
      if (!source) throw new Error("VALIDATION_FAILED");
      return listSetupStorageService(input, source.credentials, source.token, signal);
    },
    enabled: Boolean(source),
    gcTime: 0,
  });
}

export function useCreateSetupDirectory(source: SetupStorageSource | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { path: string; name: string }) => {
      if (!source) throw new Error("VALIDATION_FAILED");
      return createSetupDirectoryService(input, source.credentials, source.token);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["setup-storage", source?.id] }),
  });
}
