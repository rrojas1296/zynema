import axios from "axios";
import { refreshSession } from "@/features/auth/services/refresh-session.service";
import { normalizeServerUrl } from "@/features/connection/utils/server-url";
import { useAuthStore } from "@/stores/auth-store";
import { useConnectionStore } from "@/stores/connection-store";

const requestOwners = new WeakMap<
  object,
  { url: string; revision: number; retried: boolean; accessToken: string | undefined }
>();

export const api = axios.create({ timeout: 10_000, allowAbsoluteUrls: false });

api.interceptors.request.use((config) => {
  const url = useConnectionStore.getState().url;
  if (!url) throw new Error("SERVER_REQUIRED");
  const { revision, session } = useAuthStore.getState();
  config.baseURL = `${normalizeServerUrl(url)}/api`;
  if (session) config.headers.set("Authorization", `Bearer ${session.accessToken}`);
  else config.headers.delete("Authorization");
  requestOwners.set(config, {
    url,
    revision,
    retried: config.headers.has("X-Zynema-Replayed"),
    accessToken: session?.accessToken,
  });
  config.headers.delete("X-Zynema-Replayed");
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (
      !axios.isAxiosError(error) ||
      error.response?.status !== 401 ||
      !error.config ||
      error.config.signal?.aborted ||
      error.config.url === "/auth/login" ||
      error.config.url?.startsWith("/auth/web/")
    )
      throw error;
    const context = requestOwners.get(error.config);
    const { session, revision } = useAuthStore.getState();
    if (
      !context ||
      context.retried ||
      !session ||
      context.revision !== revision ||
      context.url !== useConnectionStore.getState().url
    )
      throw error;
    if (context.accessToken !== session.accessToken) {
      error.config.headers.set("X-Zynema-Replayed", "1");
      return api.request(error.config);
    }
    await refreshSession(context.url, revision);
    if (useAuthStore.getState().revision !== revision || error.config.signal?.aborted) throw error;
    error.config.headers.set("X-Zynema-Replayed", "1");
    return api.request(error.config);
  },
);
