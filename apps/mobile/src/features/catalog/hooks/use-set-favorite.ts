import { useIsMutating, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { setFavorite } from "../services/set-favorite";
import type { Details, MediaType } from "../types/catalog.types";
import { useCatalogScope } from "./use-catalog-scope";
import { assertCatalogScope } from "../utils/assert-catalog-scope";

export function useSetFavorite(type: MediaType, mediaId: string) {
  const scope = useCatalogScope();
  const queryKey = [...scope.root, "media", type, mediaId] as const;
  const mutationKey = [...scope.root, "set-favorite", mediaId] as const;
  const isSaving = useIsMutating({ mutationKey, exact: true }) > 0;
  const mutation = useMutation({
    mutationKey,
    mutationFn: (favorite: boolean) => {
      assertCatalogScope(scope);
      return setFavorite({ mediaId, favorite, profileId: scope.profileId });
    },
    onMutate: async (favorite) => {
      assertCatalogScope(scope);
      await queryClient.cancelQueries({ queryKey });
      assertCatalogScope(scope);
      const previous = queryClient.getQueriesData<Details>({ queryKey });
      queryClient.setQueriesData<Details>(
        { queryKey },
        (detail) => detail && { ...detail, favorite },
      );
      return previous;
    },
    onError: (_error, favorite, previous) => {
      for (const [key, snapshot] of previous ?? []) {
        if (!snapshot) continue;
        queryClient.setQueryData<Details>(key, (detail) =>
          detail?.favorite === favorite ? { ...detail, favorite: snapshot.favorite } : detail,
        );
      }
    },
    onSuccess: ({ favorite }) => {
      queryClient.setQueriesData<Details>(
        { queryKey },
        (detail) => detail && { ...detail, favorite },
      );
      // These lists depend on membership. Details already have the value confirmed by the API.
      void queryClient.invalidateQueries({ queryKey: [...scope.root, "favorites"] });
      void queryClient.invalidateQueries({ queryKey: [...scope.root, "home"] });
    },
  });
  return {
    error: mutation.error,
    isSaving,
    setFavorite(next: boolean) {
      if (scope.enabled && !queryClient.isMutating({ mutationKey, exact: true }))
        mutation.mutate(next);
    },
  };
}
