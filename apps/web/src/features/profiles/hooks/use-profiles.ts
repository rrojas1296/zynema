import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createProfileService,
  deleteProfileService,
  editProfileService,
  fetchProfilesService,
} from "@/features/profiles/services/profile-services";

const profilesKey = ["profiles"] as const;

export function useFetchProfiles(userId?: string) {
  return useQuery({
    queryKey: [...profilesKey, userId ?? "self"],
    queryFn: ({ signal }) => fetchProfilesService(signal, userId),
  });
}

export function useCreateProfile(userId?: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof createProfileService>[0]) =>
      createProfileService(input, userId),
    onSuccess: () => client.invalidateQueries({ queryKey: profilesKey }),
  });
}

export function useEditProfile(userId?: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof editProfileService>[0]) =>
      editProfileService(input, userId),
    onSuccess: () => client.invalidateQueries({ queryKey: profilesKey }),
  });
}

export function useDeleteProfile(userId?: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteProfileService(id, userId),
    onSuccess: () => client.invalidateQueries({ queryKey: profilesKey }),
  });
}
