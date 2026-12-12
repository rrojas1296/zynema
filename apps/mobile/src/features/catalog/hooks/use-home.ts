import { useQuery } from "@tanstack/react-query";
import { fetchHome } from "../services/fetch-home";
import { useCatalogScope } from "./use-catalog-scope";
import { assertCatalogScope } from "../utils/assert-catalog-scope";

export function useHome() {
  const scope = useCatalogScope();
  return useQuery({
    queryKey: [...scope.root, "home", scope.locale],
    queryFn: ({ signal }) => {
      assertCatalogScope(scope);
      return fetchHome(scope.profileId, scope.locale, signal);
    },
    enabled: scope.enabled,
  });
}
