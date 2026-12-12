import axios from "axios";
import { refreshSessionService } from "@/features/auth/services/refresh-session.service";
import { assertCurrentSession } from "@/features/auth/services/auth-transport";
import {
  commitSession,
  forgetStoredSession,
  getTokens,
  isCurrentSession,
  readStoredRefresh,
  resetAuth,
  useAuthStore,
  type SessionContext,
} from "@/stores/auth-store";
import { serverIdentity } from "@/stores/server-store";

let refreshing: { revision: number; serverKey: string; promise: Promise<void> } | undefined;
export function isUnauthorized(error: unknown): boolean {
  if (!axios.isAxiosError(error) || error.response?.status !== 401) return false;
  const body: unknown = error.response.data;
  return (
    typeof body === "object" &&
    body !== null &&
    "message" in body &&
    body.message === "UNAUTHORIZED"
  );
}
export async function expireSession(context: SessionContext): Promise<void> {
  if (!isCurrentSession(context)) return;
  resetAuth();
  try {
    await forgetStoredSession(context.server);
  } catch (error: unknown) {
    useAuthStore.setState({ error });
    throw error;
  }
}
export function refreshSession(context: SessionContext): Promise<void> {
  const serverKey = serverIdentity(context.server);
  if (refreshing?.revision === context.revision && refreshing.serverKey === serverKey)
    return refreshing.promise;
  const promise = (async () => {
    assertCurrentSession(context);
    const token = getTokens()?.refreshToken ?? (await readStoredRefresh(context.server));
    assertCurrentSession(context);
    if (!token) throw new Error("SESSION_REQUIRED");
    try {
      const session = await refreshSessionService(token, context);
      await commitSession(session, context);
    } catch (error: unknown) {
      // Timeouts, cancellation, 429 and 5xx NEVER delete a still-valid refresh token.
      if (isUnauthorized(error)) await expireSession(context);
      throw error;
    }
  })().finally(() => {
    if (refreshing?.promise === promise) refreshing = undefined;
  });
  refreshing = { revision: context.revision, serverKey, promise };
  return promise;
}
