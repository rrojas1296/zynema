import { api } from "@/lib/axios";
import type { HttpResponse } from "@/types/http.types";

export interface Profile {
  id: string;
  name: string;
  avatar: string | null;
  avatarGradient?: string[];
}
export interface ProfileInput {
  name: string;
  avatar?: string | null;
}

function path(userId?: string) {
  return userId ? `/users/${userId}/profiles` : "/profiles";
}
export async function fetchProfilesService(signal?: AbortSignal, userId?: string) {
  const { data } = await api.get<HttpResponse<Profile[]>>(path(userId), { signal });
  return data;
}

export async function createProfileService(input: ProfileInput, userId?: string) {
  const { data } = await api.post<HttpResponse<Profile>>(path(userId), input);
  return data;
}

export async function editProfileService(
  { id, input }: { id: string; input: ProfileInput },
  userId?: string,
) {
  const { data } = await api.patch<HttpResponse<Profile>>(`${path(userId)}/${id}`, input);
  return data;
}

export async function deleteProfileService(id: string, userId?: string) {
  await api.delete<void>(`${path(userId)}/${id}`);
}
