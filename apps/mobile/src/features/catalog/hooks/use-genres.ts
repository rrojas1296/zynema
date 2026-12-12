import { useQuery } from "@tanstack/react-query";
import { fetchGenres } from "../services/fetch-genres";
import { useCatalogScope } from "./use-catalog-scope";
import { assertCatalogScope } from "../utils/assert-catalog-scope";

export function useGenres() {
  const scope = useCatalogScope();
  return useQuery({
    queryKey: [...scope.root, "genres", scope.locale],
    queryFn: ({ signal }) => {
      assertCatalogScope(scope);
      return fetchGenres(scope.locale, signal);
    },
    enabled: scope.enabled,
  });
}
