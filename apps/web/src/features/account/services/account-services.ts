import { api } from "@/lib/axios";
import type { Locale } from "@/features/catalog/types/catalog.types";
import type { HttpResponse, PaginatedResponse } from "@/types/http.types";

export interface Subscription {
  expiresAt: string | null;
  serverNow: string;
  daysRemaining: number | null;
  status: "active" | "expired" | "unlimited" | "pending";
}

export async function fetchSubscriptionService(signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<Subscription>>("/account/subscription", { signal });
  return data;
}

export interface Preferences {
  locale: Locale;
  metadataLocale: Locale;
  audio: Locale;
  subtitles: Locale | "off";
  quality: "auto" | "720" | "1080" | "2160";
  autoplay: boolean;
}
export interface Device {
  id: string;
  name: string;
  platform: string;
  type: string;
  lastSeenAt: string;
  createdAt: string;
  revokedAt: string | null;
  user?: { id: string; name: string; email: string };
}
export interface AccountSession {
  id: string;
  createdAt: string;
  expiresAt: string;
  current: boolean;
}

export async function fetchPreferencesService(signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<Preferences>>("/account/preferences", { signal });
  return data;
}
export async function updatePreferencesService(input: Preferences) {
  const { data } = await api.put<HttpResponse<Preferences>>("/account/preferences", input);
  return data;
}
export async function fetchDeviceService(
  params: { q: string; page: number },
  signal?: AbortSignal,
  admin = false,
) {
  const { data } = await api.get<HttpResponse<PaginatedResponse<Device>>>(
    admin ? "/admin/devices" : "/account/devices",
    {
      params,
      signal,
    },
  );
  return data;
}
export async function fetchSessionsService(deviceId: string, page: number, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<PaginatedResponse<AccountSession>>>(
    "/account/sessions",
    { params: { deviceId, page }, signal },
  );
  return data;
}
export async function revokeDeviceService(id: string, admin = false) {
  await api.delete<void>(`${admin ? "/admin" : "/account"}/devices/${id}`);
}
export async function revokeSessionService(id: string) {
  await api.delete<void>(`/account/sessions/${id}`);
}
