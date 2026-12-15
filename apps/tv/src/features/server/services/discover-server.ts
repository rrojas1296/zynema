import { ApiError } from "@/shared/http/api-error";
import { request } from "@/shared/http/request";
import { serverUrl } from "@/shared/http/urls";
import { saveServer } from "../store/server-storage";
import type { Server } from "../types/server";

export async function discover(value: string, signal?: AbortSignal): Promise<Server> {
  const url = serverUrl(value);
  const [health, info, setup] = await Promise.all([
    request<{ healthy: boolean }>(url, "/health", { signal }),
    request<{ product: string; apiVersion: number; id: string; name: string }>(
      url,
      "/server/info",
      { signal },
    ),
    request<{ configured: boolean }>(url, "/setup/status", { signal }),
  ]);
  if (!health?.healthy || info?.product !== "Zynema" || info.apiVersion !== 1)
    throw new ApiError(0, "INCOMPATIBLE_SERVER");
  if (!setup?.configured || !info.id || !info.name) throw new ApiError(0, "SERVER_NOT_CONFIGURED");
  saveServer(url);
  return { url, id: info.id, name: info.name };
}
