import type { Session } from "@/features/auth/types/auth.types";
import type { ServerIdentity } from "@/features/connection/services/discover-server.service";
import type { SetupRequest } from "@/features/setup/types/setup.types";
import type {
  BrowseStorageRequest,
  StorageCredentials,
  StoragePage,
} from "@/features/storage/types/storage.types";
import { api } from "@/lib/axios";
import type { HttpResponse } from "@/types/http.types";

function installationHeaders(token: string) {
  return { "X-Installation-Token": token };
}

export async function completeSetupService(payload: SetupRequest, token: string) {
  const { data } = await api.post<HttpResponse<Session & { server: ServerIdentity }>>(
    "/setup/complete",
    payload,
    {
      headers: installationHeaders(token),
      timeout: 30_000,
    },
  );
  return data;
}

export async function testSetupStorageService(credentials: StorageCredentials, token: string) {
  const { data } = await api.post<HttpResponse<{ available: boolean }>>(
    "/setup/storage/test",
    { credentials },
    {
      headers: installationHeaders(token),
      timeout: 30_000,
    },
  );
  return data;
}

export async function listSetupStorageService(
  input: BrowseStorageRequest,
  credentials: StorageCredentials,
  token: string,
  signal?: AbortSignal,
) {
  const { data } = await api.post<HttpResponse<StoragePage>>(
    "/setup/storage/directories/list",
    { ...input, credentials },
    {
      headers: installationHeaders(token),
      signal,
    },
  );
  return data;
}

export async function createSetupDirectoryService(
  input: { path: string; name: string },
  credentials: StorageCredentials,
  token: string,
) {
  const { data } = await api.post<HttpResponse<null>>(
    "/setup/storage/directories/create",
    { ...input, credentials },
    { headers: installationHeaders(token) },
  );
  return data;
}
