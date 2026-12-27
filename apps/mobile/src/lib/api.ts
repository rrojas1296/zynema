import axios, { type GenericAbortSignal, type InternalAxiosRequestConfig } from "axios";
import { normalizeServerUrl } from "@/features/servers/utils/server-url";
import {
  expireSession,
  isUnauthorized,
  refreshSession,
} from "@/features/auth/services/session-manager";
import {
  getTokens,
  isCurrentSession,
  requestSignal,
  requirePasswordChange,
  sessionContext,
  type SessionContext,
} from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";
import { hasSubscriptionAccess, isContentPath } from "@/features/billing/access";

type ScopedConfig = InternalAxiosRequestConfig & {
  _zynemaOwner?: SessionContext;
  _zynemaRetried?: boolean;
  _zynemaAccess?: string;
  _zynemaRelease?: () => void;
  _zynemaCallerSignal?: GenericAbortSignal | null;
  _zynemaDataSignal?: AbortSignal;
};
export const api = axios.create({
  timeout: 10_000,
  withCredentials: false,
  allowAbsoluteUrls: false,
  maxRedirects: 0,
});

api.interceptors.request.use(
  (input) => {
    const config = input as ScopedConfig;
    const owner = config._zynemaOwner ?? sessionContext();
    if (!isCurrentSession(owner)) throw new axios.CanceledError("SESSION_CHANGED");
    // The shared instance is deliberately relative-only. Never forward a bearer to an arbitrary URL.
    if (
      !config.url ||
      !/^\/(?!\/)/.test(config.url) ||
      config.url.includes("://") ||
      /[\\#]/.test(config.url)
    )
      throw new Error("RELATIVE_API_PATH_REQUIRED");
    if (isContentPath(config.url) && !hasSubscriptionAccess())
      throw new Error("SUBSCRIPTION_REQUIRED");
    config._zynemaOwner = owner;
    config._zynemaDataSignal ??= requestSignal();
    if (config._zynemaDataSignal.aborted) throw new axios.CanceledError("PROFILE_CHANGED");
    const consent = useServerStore.getState().localHttpOrigins.includes(owner.server.url);
    config.baseURL = `${normalizeServerUrl(owner.server.url, consent)}/api`;
    config._zynemaAccess = getTokens()?.accessToken;
    if (config._zynemaAccess) config.headers.set("Authorization", `Bearer ${config._zynemaAccess}`);
    else config.headers.delete("Authorization");

    const abort = new AbortController();
    const callerSignal =
      config._zynemaCallerSignal === undefined ? config.signal : config._zynemaCallerSignal;
    config._zynemaCallerSignal = callerSignal ?? null;
    const cancel = () => abort.abort();
    owner.signal.addEventListener("abort", cancel, { once: true });
    config._zynemaDataSignal.addEventListener("abort", cancel, { once: true });
    callerSignal?.addEventListener?.("abort", cancel, { once: true });
    if (owner.signal.aborted || callerSignal?.aborted) cancel();
    config.signal = abort.signal;
    config._zynemaRelease = () => {
      owner.signal.removeEventListener("abort", cancel);
      config._zynemaDataSignal?.removeEventListener("abort", cancel);
      callerSignal?.removeEventListener?.("abort", cancel);
    };
    return config;
  },
  (error: unknown) => {
    throw error;
  },
  { synchronous: true },
);

api.interceptors.response.use(
  (response) => {
    const config = response.config as ScopedConfig;
    config._zynemaRelease?.();
    if (
      !config._zynemaOwner ||
      !isCurrentSession(config._zynemaOwner) ||
      config._zynemaDataSignal?.aborted
    )
      throw new axios.CanceledError("SESSION_CHANGED");
    if (isContentPath(config.url ?? "") && !hasSubscriptionAccess())
      throw new axios.CanceledError("SUBSCRIPTION_REQUIRED");
    return response;
  },
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || !error.config) throw error;
    const config = error.config as ScopedConfig;
    config._zynemaRelease?.();
    const owner = config._zynemaOwner;
    if (
      !owner ||
      !isCurrentSession(owner) ||
      config.signal?.aborted ||
      config._zynemaCallerSignal?.aborted ||
      config._zynemaDataSignal?.aborted
    )
      throw new axios.CanceledError("SESSION_CHANGED");
    const body: unknown = error.response?.data;
    if (
      error.response?.status === 403 &&
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      body.message === "PASSWORD_CHANGE_REQUIRED"
    )
      requirePasswordChange(owner);
    // INVALID_CREDENTIALS on change-password is not an expired session. A 403 never triggers refresh.
    if (!isUnauthorized(error) || config.url === "/auth/login" || config.url === "/auth/refresh")
      throw error;
    if (!getTokens()) throw error;
    if (config._zynemaRetried) {
      await expireSession(owner);
      throw error;
    }
    if (config._zynemaAccess === getTokens()?.accessToken) await refreshSession(owner);
    if (
      !isCurrentSession(owner) ||
      config.signal?.aborted ||
      config._zynemaCallerSignal?.aborted ||
      config._zynemaDataSignal?.aborted
    )
      throw new axios.CanceledError("SESSION_CHANGED");
    config._zynemaRetried = true;
    return api.request(config);
  },
);
