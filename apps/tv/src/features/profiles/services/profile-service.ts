import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Profile } from "../types/profile";

export function fetchProfiles(api: AuthenticatedClient, signal: AbortSignal) {
  return api.call<Profile[]>("/profiles", { signal });
}

export function createProfile(api: AuthenticatedClient, name: string, signal: AbortSignal) {
  return api.call<Profile>("/profiles", { method: "POST", body: { name }, signal });
}
