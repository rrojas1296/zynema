import type { FileSummary } from "@/features/admin/services/admin-services";
import type { MediaType } from "@/features/catalog/types/catalog.types";
import { api } from "@/lib/axios";
import type { HttpResponse, PaginatedResponse } from "@/types/http.types";

export interface AdminGenre {
  id: string;
  slug: string;
  translations: { locale: string; name: string }[];
}
export interface GenreEdit {
  es: string;
  en: string;
  pt: string;
  slug: string;
}
export interface Activity {
  id: string;
  action: string;
  createdAt: string;
}
export type TrashKind = "media" | "users" | "storage";
export interface TrashItem {
  id: string;
  name: string;
  deletedAt: string | null;
}
type Paging = { q: string; page: number };
export type OperationFilters = {
  userId?: string;
  action?: string;
  mediaType?: string;
  genreId?: string;
  role?: string;
  storageType?: string;
};

export async function fetchActivityService(
  params: Paging & OperationFilters,
  signal?: AbortSignal,
) {
  const { data } = await api.get<HttpResponse<PaginatedResponse<Activity>>>("/admin/activity", {
    params,
    signal,
  });
  return data;
}
export async function fetchProcessingService(params: Paging, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<PaginatedResponse<FileSummary>>>(
    "/admin/processing",
    { params, signal },
  );
  return data;
}
export async function fetchTrashService(
  kind: TrashKind,
  params: Paging & OperationFilters,
  signal?: AbortSignal,
) {
  const { data } = await api.get<HttpResponse<PaginatedResponse<TrashItem>>>(
    `/admin/trash/${kind}`,
    { params, signal },
  );
  return data;
}
export async function restoreResourceService({ kind, id }: { kind: TrashKind; id: string }) {
  const { data } = await api.post<HttpResponse<{ restored: boolean }>>(
    `/admin/trash/${kind}/${id}/restore`,
  );
  return data;
}
export async function fetchAdminGenresService(params: Paging, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<PaginatedResponse<AdminGenre>>>("/admin/genres", {
    params,
    signal,
  });
  return data;
}
export async function fetchAdminGenreService(id: string, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<AdminGenre>>(`/admin/genres/${id}`, { signal });
  return data;
}
export async function createGenreService(input: GenreEdit) {
  const { data } = await api.post<HttpResponse<AdminGenre>>("/admin/genres", input);
  return data;
}
export async function updateGenreService({ id, input }: { id: string; input: GenreEdit }) {
  const { data } = await api.patch<HttpResponse<AdminGenre>>(`/admin/genres/${id}`, input);
  return data;
}
export async function createDraftService(input: {
  type: MediaType;
  title: string;
  overview: string;
  year?: number;
}) {
  const { data } = await api.post<HttpResponse<{ id: string }>>("/admin/media", input);
  return data;
}
export async function addEpisodeService({
  id,
  signal,
  ...input
}: {
  id: string;
  season: number;
  episode: number;
  title: string;
  signal?: AbortSignal;
}) {
  const { data } = await api.post<HttpResponse<{ id: string }>>(
    `/admin/media/${id}/episodes`,
    input,
    { signal },
  );
  return data;
}
export async function updateSettingsService(input: {
  name: string;
  description: string | null;
  logo: string | null;
}) {
  const { data } = await api.patch<
    HttpResponse<{ id: string; name: string; description: string | null; logo: string | null }>
  >("/admin/settings", input);
  return data;
}
