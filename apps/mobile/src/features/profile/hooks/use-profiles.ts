import { useMutation, useQuery } from "@tanstack/react-query";
import axios from "axios";
import {
  createProfileService,
  fetchProfilesService,
  type CreateProfileInput,
} from "@/features/profile/services/profiles.service";
import { queryClient } from "@/lib/query-client";
import { queryKeys } from "@/lib/query-keys";
import { isCurrentSession, sessionContext, useAuthStore } from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";
export type { Profile } from "@/features/profile/services/profiles.service";

export function useProfiles() {
  const server = useServerStore((state) => state.activeServer);
  const account = useAuthStore((state) => state.account);
  const status = useAuthStore((state) => state.status);
  const revision = useAuthStore((state) => state.revision);
  return useQuery({
    // Profiles belong to an account, not to the selected viewing profile.
    queryKey: [...queryKeys.scope(server?.id), server?.url, "account", account?.id, "profiles"],
    enabled: Boolean(
      server && account && status === "authenticated" && !account.mustChangePassword,
    ),
    queryFn: async ({ signal }) => {
      const owner = sessionContext();
      if (
        owner.revision !== revision ||
        owner.server.url !== server?.url ||
        owner.server.id !== server?.id
      )
        throw new axios.CanceledError("SESSION_CHANGED");
      const profiles = await fetchProfilesService(signal);
      if (!isCurrentSession(owner)) throw new axios.CanceledError("SESSION_CHANGED");
      return profiles;
    },
  });
}
export function useCreateProfile() {
  const server = useServerStore((state) => state.activeServer);
  const accountId = useAuthStore((state) => state.account?.id);
  const revision = useAuthStore((state) => state.revision);
  return useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async (input: CreateProfileInput) => {
      const owner = sessionContext();
      if (
        owner.revision !== revision ||
        owner.server.id !== server?.id ||
        owner.server.url !== server?.url ||
        useAuthStore.getState().account?.id !== accountId
      )
        throw new axios.CanceledError("SESSION_CHANGED");
      const profile = await createProfileService(input);
      if (!isCurrentSession(owner)) throw new axios.CanceledError("SESSION_CHANGED");
      return profile;
    },
    onSuccess: async () => {
      if (useAuthStore.getState().revision !== revision) return;
      await queryClient.invalidateQueries({
        queryKey: [...queryKeys.scope(server?.id), server?.url, "account", accountId, "profiles"],
      });
    },
  });
}
