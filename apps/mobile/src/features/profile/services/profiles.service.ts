import { z } from "zod";
import { api } from "@/lib/api";
import type { HttpResponse } from "@/types/http";

export const profileSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  avatar: z.string().nullable(),
  avatarGradient: z.array(z.string()).optional(),
});
export type Profile = z.infer<typeof profileSchema>;
export const createProfileSchema = z.object({ name: z.string().trim().min(1).max(50) });
export type CreateProfileInput = z.infer<typeof createProfileSchema>;

export async function editProfileService({
  id,
  input,
}: {
  id: string;
  input: CreateProfileInput;
}): Promise<Profile> {
  const { data } = await api.patch<HttpResponse<unknown>>(
    `/profiles/${z.uuid().parse(id)}`,
    createProfileSchema.parse(input),
  );
  return profileSchema.parse(data.data);
}

export async function deleteProfileService(id: string): Promise<string> {
  await api.delete(`/profiles/${z.uuid().parse(id)}`);
  return id;
}

export async function fetchProfilesService(signal?: AbortSignal): Promise<Profile[]> {
  const { data } = await api.get<HttpResponse<unknown>>("/profiles", { signal });
  return z.array(profileSchema).parse(data.data);
}
export async function createProfileService(input: CreateProfileInput): Promise<Profile> {
  const { data } = await api.post<HttpResponse<unknown>>(
    "/profiles",
    createProfileSchema.parse(input),
  );
  return profileSchema.parse(data.data);
}
