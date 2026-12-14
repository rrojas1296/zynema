import { useAuthStore } from "@/stores/auth-store";
import {
  keepPreviousData,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  CatalogQuery,
  Details,
  Locale,
  MediaType,
} from "@/features/catalog/types/catalog.types";
import type { HttpResponse } from "@/types/http.types";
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

export function useSetFavorite(type: MediaType, mediaId: string) {
  const client = useQueryClient();
  const profileId = useAuthStore((state) => state.profileId);
  const revision = useAuthStore((state) => state.revision);
  const isCurrent = () => {
    const auth = useAuthStore.getState();
    return Boolean(profileId && auth.profileId === profileId && auth.revision === revision);
  };
  const filter = {
    queryKey: ["media", type, mediaId],
    predicate: ({ queryKey }: { queryKey: readonly unknown[] }) => queryKey[4] === profileId,
  };
  const mutationKey = ["set-favorite", profileId, mediaId, revision] as const;
  const isSaving = useIsMutating({ mutationKey, exact: true }) > 0;
  const patch = (favorite: boolean) => {
    client.setQueriesData<HttpResponse<Details>>(
      filter,
      (result) => result && { ...result, data: { ...result.data, favorite } },
    );
  };
  const mutation = useMutation({
    mutationKey,
    mutationFn: (favorite: boolean) => {
      if (!profileId || !isCurrent()) throw new Error("CATALOG_SCOPE_CHANGED");
      return setFavoriteService({ mediaId, profileId, favorite });
    },
    onMutate: async (favorite) => {
      await client.cancelQueries(filter);
      if (!isCurrent()) return;
      const previous = client.getQueriesData<HttpResponse<Details>>(filter);
      patch(favorite);
      return previous;
    },
    onError: (_error, favorite, previous) => {
      if (!isCurrent()) return;
      for (const [key, snapshot] of previous ?? []) {
        if (!snapshot) continue;
        client.setQueryData<HttpResponse<Details>>(key, (result) =>
          result?.data.favorite === favorite
            ? { ...result, data: { ...result.data, favorite: snapshot.data.favorite } }
            : result,
        );
      }
    },
    onSuccess: ({ data }) => {
      if (!isCurrent()) return;
      patch(data.favorite);
      void client.invalidateQueries({ queryKey: ["home", profileId] });
      void client.invalidateQueries({ queryKey: ["favorites", profileId] });
    },
  });
  return {
    error: mutation.error,
    isSaving,
    setFavorite(next: boolean) {
      if (isCurrent() && !client.isMutating({ mutationKey, exact: true })) mutation.mutate(next);
    },
  };
}
