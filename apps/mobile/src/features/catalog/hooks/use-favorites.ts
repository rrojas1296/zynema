import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchFavorites } from "../services/fetch-favorites";
import { useCatalogScope } from "./use-catalog-scope";
import { assertCatalogScope } from "../utils/assert-catalog-scope";

export function useFavorites(q = "", enabled = true) {
  const scope = useCatalogScope();
  return useInfiniteQuery({
    queryKey: [...scope.root, "favorites", scope.locale, q],
    queryFn: ({ pageParam, signal }) => {
      assertCatalogScope(scope);
      return fetchFavorites(scope.profileId, scope.locale, pageParam, q, signal);
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    enabled: scope.enabled && enabled,
  });
}
