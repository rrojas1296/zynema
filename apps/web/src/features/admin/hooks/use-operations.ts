import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addEpisodeService,
  createDraftService,
  createGenreService,
  fetchActivityService,
  fetchAdminGenreService,
  fetchAdminGenresService,
  fetchProcessingService,
  fetchTrashService,
  restoreResourceService,
  updateGenreService,
  updateSettingsService,
} from "@/features/admin/services/operations-services";
import type { TrashKind } from "@/features/admin/services/operations-services";
import {
  refreshMediaMetadataService,
  updateMediaGenresService,
} from "@/features/admin/services/admin-services";

export function useRefreshMediaMetadata(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: refreshMediaMetadataService,
    onSuccess: async () => {
      await Promise.all(
        [["admin", "media", id], ["media"], ["catalog"], ["home"], ["favorites"]].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}

export function useUpdateMediaGenres() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: updateMediaGenresService,
    onSuccess: async (_, { id }) => {
      await Promise.all(
        [["admin", "media", id], ["media"], ["catalog"], ["genres"], ["home"], ["favorites"]].map(
          (queryKey) => client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}

export function useFetchActivity(
  q: string,
  page: number,
  enabled: boolean,
  filters: import("../services/operations-services").OperationFilters = {},
) {
  return useQuery({
    queryKey: ["admin", "activity", q, page, filters],
    queryFn: ({ signal }) => fetchActivityService({ q, page, ...filters }, signal),
    enabled,
  });
}
export function useFetchProcessing(q: string, page: number, enabled: boolean) {
  return useQuery({
    queryKey: ["admin", "processing", q, page],
    queryFn: ({ signal }) => fetchProcessingService({ q, page }, signal),
    enabled,
  });
}
export function useFetchTrash(
  kind: TrashKind,
  q: string,
  page: number,
  filters: import("../services/operations-services").OperationFilters = {},
) {
  return useQuery({
    queryKey: ["admin", "trash", kind, q, page, filters],
    queryFn: ({ signal }) => fetchTrashService(kind, { q, page, ...filters }, signal),
  });
}
export function useRestoreResource() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: restoreResourceService,
    onSuccess: async () => {
      await Promise.all(
        [["admin"], ["catalog"], ["home"], ["media"], ["favorites"], ["genres"]].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}
export function useFetchAdminGenres(q: string, page: number) {
  return useQuery({
    queryKey: ["admin", "genres", q, page],
    queryFn: ({ signal }) => fetchAdminGenresService({ q, page }, signal),
  });
}
export function useFetchAdminGenre(id: string) {
  return useQuery({
    queryKey: ["admin", "genres", id],
    queryFn: ({ signal }) => fetchAdminGenreService(id, signal),
    enabled: Boolean(id),
  });
}
export function useCreateGenre() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: createGenreService,
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "genres"] }),
  });
}
export function useUpdateGenre() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: updateGenreService,
    onSuccess: async () => {
      await Promise.all(
        [["admin", "genres"], ["genres"], ["home"], ["media"]].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}
export function useCreateDraft() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: createDraftService,
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "media"] }),
  });
}
export function useAddEpisode() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: addEpisodeService,
    onSuccess: (_, { id }) => client.invalidateQueries({ queryKey: ["admin", "media", id] }),
  });
}
export function useUpdateSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: updateSettingsService,
    onSuccess: () => client.invalidateQueries({ queryKey: ["server", "discovery"] }),
  });
}
