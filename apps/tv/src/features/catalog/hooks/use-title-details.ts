import { useCallback } from "react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import { useLocales } from "@/features/settings/hooks/use-locales";
import { useRequest } from "@/shared/hooks/use-request";
import { fetchTitle } from "../services/catalog-service";
import type { Card } from "../types/catalog";

export function useTitleDetails(api: AuthenticatedClient, { id, type }: Card, profileId: string) {
  const { metadataLocale } = useLocales();
  const load = useCallback(
    (signal: AbortSignal) => fetchTitle(api, id, type, profileId, metadataLocale, signal),
    [api, id, type, profileId, metadataLocale],
  );
  return useRequest(load);
}
