import { useCallback } from "react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import { useLocales } from "@/features/settings/hooks/use-locales";
import { useRequest } from "@/shared/hooks/use-request";
import { fetchHome } from "../services/catalog-service";

export function useHome(api: AuthenticatedClient, profileId: string) {
  const { metadataLocale } = useLocales();
  const load = useCallback(
    (signal: AbortSignal) => fetchHome(api, profileId, metadataLocale, signal),
    [api, profileId, metadataLocale],
  );
  return useRequest(load);
}
