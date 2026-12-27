import type { MediaType } from "@/features/catalog/types/catalog.types";
import { api } from "@/lib/axios";
import type { HttpResponse, PaginatedResponse } from "@/types/http.types";

export interface UserFields {
  name: string;
  email: string;
  role: "ADMIN" | "USER";
  suspended: boolean;
  activationPending?: boolean;
  mustChangePassword: boolean;
  maxProfiles: number;
  maxDevices: number;
  expiresAt?: string | null;
}
export interface UserWriteFields extends UserFields {
  subscriptionMonths?: number;
  subscriptionOperationId?: string;
}
export interface UserSummary extends UserFields {
  id: string;
  requestedSubscriptionMonths?: number | null;
}
export interface ManagedMedia {
  id: string;
  type: MediaType;
  originalTitle: string;
  year: number | null;
  enabled: boolean;
  featured: boolean;
  tmdbId: number | null;
  poster: string | null;
  available: boolean;
}
export interface MediaEdit {
  originalTitle: string;
  enabled: boolean;
  featured: boolean;
  poster: string | null;
  backdrop: string | null;
  year: number | null;
}
export interface FileSummary {
  id: string;
  originalName: string;
  status: string;
  size: string;
  inspection: unknown;
}
export interface CreditPerson {
  id: number;
  name: string;
  character?: string;
  job?: string;
  photo?: string | null;
}
export interface Credits {
  cast?: CreditPerson[];
  crew?: CreditPerson[];
  creators?: CreditPerson[];
}
export interface ManagedMediaDetails extends Omit<ManagedMedia, "available"> {
  translations: { locale: string; metadata: Credits | null }[];
  genres: { genreId: string }[];
  backdrop: string | null;
  files: FileSummary[];
  seasons: {
    id: string;
    number: number;
    episodes: { id: string; number: number; files: FileSummary[] }[];
  }[];
}

export async function updateMediaCreditsService({
  id,
  ...input
}: {
  id: string;
  locale: string;
  cast: CreditPerson[];
  crew: CreditPerson[];
  creators: CreditPerson[];
}) {
  return (await api.patch<HttpResponse<{ updated: boolean }>>(`/admin/media/${id}/credits`, input))
    .data;
}

export async function refreshMediaMetadataService(id: string) {
  const { data } = await api.post<HttpResponse<{ refreshed: boolean }>>(
    `/admin/media/${id}/metadata/refresh`,
    null,
    { timeout: 15_000 },
  );
  return data;
}

export async function updateMediaGenresService({ id, ids }: { id: string; ids: string[] }) {
  const { data } = await api.patch<HttpResponse<{ updated: boolean }>>(
    `/admin/media/${id}/genres`,
    { ids },
  );
  return data;
}

export async function fetchUsersService(params: { q: string; page: number }, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<PaginatedResponse<UserSummary>>>("/users", {
    params,
    signal,
  });
  return data;
}
export async function fetchUserService(id: string, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<UserSummary>>(`/users/${id}`, { signal });
  return data;
}
export async function createUserService(
  input: UserWriteFields & { password: string; confirmation: string },
) {
  const { data } = await api.post<HttpResponse<UserSummary>>("/users", input);
  return data;
}
export async function updateUserService({ id, input }: { id: string; input: UserWriteFields }) {
  const { data } = await api.patch<HttpResponse<UserSummary>>(`/users/${id}`, input);
  return data;
}
export async function deleteUserService(id: string) {
  await api.delete<void>(`/users/${id}`);
}
export async function resetUserPasswordService({
  id,
  ...body
}: {
  id: string;
  password: string;
  confirmation: string;
}) {
  await api.post<void>(`/users/${id}/reset-password`, body);
}
export async function fetchAdminMediaService(
  params: { q: string; page: number; type?: MediaType; availability?: "available" | "unavailable" },
  signal?: AbortSignal,
) {
  const { data } = await api.get<HttpResponse<PaginatedResponse<ManagedMedia>>>("/admin/media", {
    params,
    signal,
  });
  return data;
}
export async function fetchAdminMediaDetailsService(id: string, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<ManagedMediaDetails>>(`/admin/media/${id}`, {
    signal,
  });
  return data;
}
export async function updateMediaService({ id, input }: { id: string; input: MediaEdit }) {
  const { data } = await api.patch<HttpResponse<ManagedMediaDetails>>(`/admin/media/${id}`, input);
  return data;
}
export async function removeMediaService(id: string) {
  await api.delete<void>(`/admin/media/${id}`);
}
