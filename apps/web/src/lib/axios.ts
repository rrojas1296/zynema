import axios from "axios";
import { refreshSessionService } from "@/features/auth/services/refresh-session.service";
import { normalizeServerUrl } from "@/features/connection/utils/server-url";
import { queryClient } from "@/lib/query-client";
import { useAuthStore } from "@/stores/auth-store";
import { useConnectionStore } from "@/stores/connection-store";

const requestOwners = new WeakMap<
  object,
  { url: string; revision: number; retried: boolean; accessToken: string | undefined }
>();
let refreshing: { revision: number; promise: Promise<void> } | undefined;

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
      error.config.url === "/auth/login"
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
    if (!refreshing || refreshing.revision !== revision) {
      const promise = refreshSessionService(context.url, session.refreshToken)
        .then(({ data }) => {
          if (useAuthStore.getState().revision === revision) useAuthStore.getState().rotate(data);
        })
        .catch((reason: unknown) => {
          if (
            axios.isAxiosError(reason) &&
            reason.response?.status === 401 &&
            useAuthStore.getState().revision === revision
          ) {
            useAuthStore.getState().clear();
            queryClient.clear();
          }
          throw reason;
        })
        .finally(() => {
          if (refreshing?.revision === revision) refreshing = undefined;
        });
      refreshing = { revision, promise };
    }
    await refreshing.promise;
    if (useAuthStore.getState().revision !== revision || error.config.signal?.aborted) throw error;
    error.config.headers.set("X-Zynema-Replayed", "1");
    return api.request(error.config);
  },
);
