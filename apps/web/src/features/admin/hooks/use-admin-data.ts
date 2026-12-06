import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createUserService,
  deleteUserService,
  fetchAdminMediaDetailsService,
  fetchAdminMediaService,
  fetchUserService,
  fetchUsersService,
  removeMediaService,
  resetUserPasswordService,
  updateMediaService,
  updateUserService,
} from "@/features/admin/services/admin-services";
import type { MediaType } from "@/features/catalog/types/catalog.types";

const usersKey = ["admin", "users"] as const;
const mediaKey = ["admin", "media"] as const;
export function useFetchUsers(q: string, page: number) {
  return useQuery({
    queryKey: [...usersKey, q, page],
    queryFn: ({ signal }) => fetchUsersService({ q, page }, signal),
  });
}
export function useFetchUser(id: string) {
  return useQuery({
    queryKey: [...usersKey, id],
    queryFn: ({ signal }) => fetchUserService(id, signal),
    enabled: Boolean(id),
  });
}
export function useCreateUser() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: createUserService,
    gcTime: 0,
    onSuccess: () => client.invalidateQueries({ queryKey: usersKey }),
  });
}
export function useUpdateUser() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: updateUserService,
    onSuccess: () => client.invalidateQueries({ queryKey: usersKey }),
  });
}
export function useDeleteUser() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: deleteUserService,
    onSuccess: async () => {
      await Promise.all(
        [usersKey, ["admin", "trash"]].map((queryKey) => client.invalidateQueries({ queryKey })),
      );
    },
  });
}
export function useResetUserPassword() {
  return useMutation({ mutationFn: resetUserPasswordService, gcTime: 0 });
}
export function useFetchAdminMedia(
  q: string,
  page: number,
  type?: MediaType,
  availability?: "available" | "unavailable",
) {
  return useQuery({
    queryKey: [...mediaKey, "list", type, q, page, availability],
    queryFn: ({ signal }) => fetchAdminMediaService({ q, page, type, availability }, signal),
  });
}
export function useFetchAdminMediaDetails(id: string) {
  return useQuery({
    queryKey: [...mediaKey, id],
    queryFn: ({ signal }) => fetchAdminMediaDetailsService(id, signal),
    enabled: Boolean(id),
  });
}
export function useUpdateMedia() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: updateMediaService,
    onSuccess: async () => {
      await Promise.all(
        [mediaKey, ["media"], ["catalog"], ["home"], ["favorites"]].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}
export function useRemoveMedia() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: removeMediaService,
    onSuccess: async () => {
      await Promise.all(
        [mediaKey, ["media"], ["catalog"], ["home"], ["favorites"], ["admin", "trash"]].map(
          (queryKey) => client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}
