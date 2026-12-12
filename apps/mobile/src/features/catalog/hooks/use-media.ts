import { useQuery } from "@tanstack/react-query";
import { fetchMedia } from "../services/fetch-media";
import type { MediaType } from "../types/catalog.types";
import { useCatalogScope } from "./use-catalog-scope";
import { assertCatalogScope } from "../utils/assert-catalog-scope";

export function useMedia(type: MediaType, id: string) {
  const scope = useCatalogScope();
  return useQuery({
    queryKey: [...scope.root, "media", type, id, scope.locale],
    queryFn: ({ signal }) => {
      assertCatalogScope(scope);
      return fetchMedia(type, id, scope.locale, scope.profileId, signal);
    },
    enabled: scope.enabled && Boolean(id),
  });
}
