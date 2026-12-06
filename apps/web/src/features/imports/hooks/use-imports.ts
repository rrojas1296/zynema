import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchImportService,
  fetchImportsService,
  importMediaService,
  searchTmdbService,
} from "@/features/imports/services/import-services";
import type { Locale, MediaType } from "@/features/catalog/types/catalog.types";

export function useSearchTmdb(
  type: MediaType,
  locale: Locale,
  q: string,
  page: number,
  enabled: boolean,
) {
  const params = { type, locale, q, page };
  return useQuery({
    queryKey: ["tmdb", params],
    queryFn: ({ signal }) => searchTmdbService(params, signal),
    enabled: enabled && q.trim().length >= 2,
  });
}
export function useImportMedia() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: importMediaService,
    onSuccess: async () => {
      await Promise.all(
        [["imports"], ["admin", "dashboard"], ["admin", "media"], ["catalog"], ["home"]].map(
          (queryKey) => client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}
export function useFetchImports(q: string, page: number) {
  return useQuery({
    queryKey: ["imports", q, page],
    queryFn: ({ signal }) => fetchImportsService({ q, page }, signal),
  });
}
export function useFetchImport(id: string) {
  return useQuery({
    queryKey: ["imports", id],
    queryFn: ({ signal }) => fetchImportService(id, signal),
    enabled: Boolean(id),
  });
}
