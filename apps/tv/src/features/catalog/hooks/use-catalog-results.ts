import { useCallback } from "react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import { useLocales } from "@/features/settings/hooks/use-locales";
import { useRequest } from "@/shared/hooks/use-request";
import { fetchCatalog, type CatalogRequest } from "../services/catalog-service";

export function useCatalogResults(
  api: AuthenticatedClient,
  { tab, profileId, page, term }: CatalogRequest,
) {
  const { metadataLocale } = useLocales();
  const load = useCallback(
    (signal: AbortSignal) =>
      fetchCatalog(api, { tab, profileId, page, term }, metadataLocale, signal),
    [api, tab, profileId, page, term, metadataLocale],
  );
  return useRequest(load);
}
