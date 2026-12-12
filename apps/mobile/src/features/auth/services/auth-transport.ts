import axios from "axios";
import { normalizeServerUrl } from "@/features/servers/utils/server-url";
import { isCurrentSession, type SessionContext } from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";

export function authTransport(context: SessionContext) {
  if (!isCurrentSession(context)) throw new axios.CanceledError("SESSION_CHANGED");
  const allowed = useServerStore.getState().localHttpOrigins.includes(context.server.url);
  const url = normalizeServerUrl(context.server.url, allowed);
  return axios.create({
    baseURL: `${url}/api`,
    timeout: 10_000,
    withCredentials: false,
    maxRedirects: 0,
    allowAbsoluteUrls: false,
  });
}
export function assertCurrentSession(context: SessionContext): void {
  if (!isCurrentSession(context)) throw new axios.CanceledError("SESSION_CHANGED");
}
