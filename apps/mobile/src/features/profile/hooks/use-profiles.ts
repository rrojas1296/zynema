import { useMutation, useQuery } from "@tanstack/react-query";
import axios from "axios";
import {
  createProfileService,
  editProfileService,
  deleteProfileService,
  fetchProfilesService,
  type Profile,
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
  return useProfileMutation(createProfileService);
}

export function useEditProfile() {
  return useProfileMutation(editProfileService);
}

export function useDeleteProfile() {
  return useProfileMutation(deleteProfileService);
}

function useProfileMutation<Input, Result extends Profile | string>(
  service: (input: Input) => Promise<Result>,
) {
  const server = useServerStore((state) => state.activeServer);
  const accountId = useAuthStore((state) => state.account?.id);
  const revision = useAuthStore((state) => state.revision);
  return useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async (input: Input) => {
      const owner = sessionContext();
      if (
        owner.revision !== revision ||
        owner.server.id !== server?.id ||
        owner.server.url !== server?.url ||
        useAuthStore.getState().account?.id !== accountId
      )
        throw new axios.CanceledError("SESSION_CHANGED");
      const profile = await service(input);
      if (!isCurrentSession(owner)) throw new axios.CanceledError("SESSION_CHANGED");
      return profile;
    },
    onSuccess: async (result) => {
      const state = useAuthStore.getState();
      const activeServer = useServerStore.getState().activeServer;
      if (
        state.transitioning ||
        state.revision !== revision ||
        state.account?.id !== accountId ||
        activeServer?.id !== server?.id ||
        activeServer?.url !== server?.url
      )
        return;
      const queryKey = [
        ...queryKeys.scope(server?.id),
        server?.url,
        "account",
        accountId,
        "profiles",
      ];
      const previousProfiles = queryClient.getQueryData<Profile[]>(queryKey);
      // Clear profile-scoped data, but preserve the account and verified subscription.
      if (typeof result === "string" && state.profileId === result) {
        state.selectProfile(null);
      }
      await queryClient.cancelQueries({ queryKey });
      // Session ownership may change while query cancellation settles.
      if (
        useAuthStore.getState().revision !== revision ||
        useAuthStore.getState().transitioning ||
        useAuthStore.getState().account?.id !== accountId ||
        useServerStore.getState().activeServer?.id !== server?.id ||
        useServerStore.getState().activeServer?.url !== server?.url
      )
        return;
      queryClient.setQueryData<Profile[]>(queryKey, (cached) => {
        const current = cached ?? previousProfiles;
        if (!current) return current;
        if (typeof result === "string") return current.filter((profile) => profile.id !== result);
        const saved: Profile = result;
        return current.some((profile) => profile.id === saved.id)
          ? current.map((profile) => (profile.id === saved.id ? saved : profile))
          : [...current, saved];
      });
      await queryClient.invalidateQueries({ queryKey });
    },
  });
}
