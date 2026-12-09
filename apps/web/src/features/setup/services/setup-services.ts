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

export async function completeSetupService(payload: SetupRequest) {
  const { data } = await api.post<HttpResponse<Session & { server: ServerIdentity }>>(
    "/setup/complete",
    payload,
    { timeout: 30_000 },
  );
  return data;
}

export async function testSetupStorageService(credentials: StorageCredentials) {
  const { data } = await api.post<HttpResponse<{ available: boolean }>>(
    "/setup/storage/test",
    { credentials },
    { timeout: 30_000 },
  );
  return data;
}

export async function listSetupStorageService(
  input: BrowseStorageRequest,
  credentials: StorageCredentials,
  signal?: AbortSignal,
) {
  const { data } = await api.post<HttpResponse<StoragePage>>(
    "/setup/storage/directories/list",
    { ...input, credentials },
    { signal },
  );
  return data;
}

export async function createSetupDirectoryService(
  input: { path: string; name: string },
  credentials: StorageCredentials,
) {
  const { data } = await api.post<HttpResponse<null>>("/setup/storage/directories/create", {
    ...input,
    credentials,
  });
  return data;
}
