import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchCatalog } from "../services/fetch-catalog";
import type { CatalogFilters } from "../types/catalog.types";
import { useCatalogScope } from "./use-catalog-scope";
import { assertCatalogScope } from "../utils/assert-catalog-scope";

export function useCatalog(filters: CatalogFilters, enabled = true) {
  const scope = useCatalogScope();
  return useInfiniteQuery({
    queryKey: [...scope.root, "browse", scope.locale, filters],
    queryFn: ({ pageParam, signal }) => {
      assertCatalogScope(scope);
      return fetchCatalog({ ...filters, locale: scope.locale, page: pageParam }, signal);
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    enabled: scope.enabled && enabled,
  });
}
