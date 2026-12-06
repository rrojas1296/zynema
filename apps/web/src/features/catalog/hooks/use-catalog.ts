import { useAuthStore } from "@/stores/auth-store";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CatalogQuery, Locale, MediaType } from "@/features/catalog/types/catalog.types";
import {
  fetchCatalogService,
  fetchFavoritesService,
  fetchGenresService,
  fetchHomeService,
  fetchMediaService,
  setFavoriteService,
} from "@/features/catalog/services/catalog-services";

export function useFetchCatalog(input: CatalogQuery) {
  const profileId = useAuthStore((state) => state.profileId);
  return useQuery({
    queryKey: ["catalog", profileId, input],
    queryFn: ({ signal }) => fetchCatalogService(input, signal),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === profileId ? keepPreviousData(previous) : undefined,
  });
}

export function useFetchMedia(
  type: MediaType,
  id: string,
  locale: Locale,
  profileId: string,
  enabled = true,
) {
  return useQuery({
    queryKey: ["media", type, id, locale, profileId],
    queryFn: ({ signal }) => fetchMediaService(type, id, locale, profileId, signal),
    enabled: Boolean(id && profileId && enabled),
  });
}

export function useFetchGenres(locale: Locale) {
  const profileId = useAuthStore((state) => state.profileId);
  return useQuery({
    queryKey: ["genres", profileId, locale],
    queryFn: ({ signal }) => fetchGenresService(locale, signal),
  });
}

export function useFetchHome(profileId: string, locale: Locale) {
  return useQuery({
    queryKey: ["home", profileId, locale],
    queryFn: ({ signal }) => fetchHomeService(profileId, locale, signal),
    enabled: Boolean(profileId),
  });
}

export function useFetchFavorites(profileId: string, locale: Locale, page: number, q: string) {
  return useQuery({
    queryKey: ["favorites", profileId, locale, page, q],
    queryFn: ({ signal }) => fetchFavoritesService(profileId, locale, page, q, signal),
    enabled: Boolean(profileId),
  });
}

export function useSetFavorite() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: setFavoriteService,
    onSuccess: async () => {
      await Promise.all(
        ["home", "favorites", "media"].map((key) => client.invalidateQueries({ queryKey: [key] })),
      );
    },
  });
}
