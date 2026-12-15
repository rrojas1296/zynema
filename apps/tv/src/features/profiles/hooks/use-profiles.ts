import { useCallback } from "react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import { useRequest } from "@/shared/hooks/use-request";
import { fetchProfiles } from "../services/profile-service";

export function useProfiles(api: AuthenticatedClient) {
  const load = useCallback((signal: AbortSignal) => fetchProfiles(api, signal), [api]);
  return useRequest(load);
}
