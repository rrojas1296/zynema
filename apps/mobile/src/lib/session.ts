import { discoverServerService } from "@/features/servers/services/discover-server.service";
import { logoutService } from "@/features/auth/services/logout.service";
import { isUnauthorized, refreshSession } from "@/features/auth/services/session-manager";
import {
  forgetStoredSession,
  getTokens,
  isCurrentSession,
  readStoredRefresh,
  resetAuth,
  sessionContext,
  useAuthStore,
} from "@/stores/auth-store";
import { serverIdentity, useServerStore, type SavedServer } from "@/stores/server-store";

let bootstrap: Promise<void> | undefined;
let transitions: Promise<void> = Promise.resolve();
let transitionCount = 0;
function transition(operation: () => Promise<void>): Promise<void> {
  transitionCount += 1;
  useAuthStore.setState({ transitioning: true });
  const pending = transitions
    .catch(() => undefined)
    .then(operation)
    .catch((error: unknown) => {
      useAuthStore.setState({ error });
      throw error;
    })
    .finally(() => {
      transitionCount -= 1;
      if (transitionCount === 0) useAuthStore.setState({ transitioning: false });
    });
  transitions = pending;
  return pending;
}

export function bootstrapSession(): Promise<void> {
  if (useAuthStore.getState().transitioning)
    return transitions.catch(() => undefined).then(bootstrapSession);
  if (useAuthStore.getState().status === "authenticated") return Promise.resolve();
  if (bootstrap) return bootstrap;
  const revision = useAuthStore.getState().revision;
  useAuthStore.setState({ status: "loading", error: null });
  bootstrap = (async () => {
    try {
      await useServerStore.getState().hydrate();
      if (useAuthStore.getState().revision !== revision) return;
      const server = useServerStore.getState().activeServer;
      if (!server) {
        resetAuth();
        return;
      }
      const context = sessionContext();
      const allowed = useServerStore.getState().localHttpOrigins.includes(server.url);
      const identity = await discoverServerService(server.url, allowed, context.signal);
      if (!isCurrentSession(context)) return;
      if (!identity.configured) throw new Error("SERVER_SETUP_REQUIRED");
      if (identity.id !== server.id) throw new Error("SERVER_IDENTITY_CHANGED");
      const refreshToken = getTokens()?.refreshToken ?? (await readStoredRefresh(server));
      if (!isCurrentSession(context)) return;
      if (!refreshToken) {
        resetAuth();
        return;
      }
      await refreshSession(context);
    } catch (error: unknown) {
      // An explicit logout/switch or a definitive 401 already completed the boundary.
      if (useAuthStore.getState().revision !== revision || isUnauthorized(error)) return;
      // Do not briefly expose login while offline. The root gate can show error/retry while loading.
      useAuthStore.setState({ status: "loading", error });
      throw error;
    }
  })().finally(() => {
    bootstrap = undefined;
  });
  return bootstrap;
}

async function clearCurrentSession(): Promise<void> {
  const { activeServer, localHttpOrigins } = useServerStore.getState();
  const accessToken = getTokens()?.accessToken;
  resetAuth(); // Synchronous memory, cancellation and cache boundary before any I/O.
  if (!activeServer) return;
  // Queue deletion before waiting for remote revocation, so a late logout cannot delete a new login.
  const deletion = forgetStoredSession(activeServer);
  const revocation = accessToken
    ? logoutService(activeServer, accessToken, localHttpOrigins.includes(activeServer.url)).catch(
        () => undefined,
      )
    : Promise.resolve();
  await Promise.all([deletion, revocation]);
}
export function signOut(): Promise<void> {
  return transition(clearCurrentSession);
}
export function disconnectServer(): Promise<void> {
  return transition(async () => {
    await clearCurrentSession();
    await useServerStore.getState().setActiveServer(null);
  });
}
// Caller must first discover the target. Login revalidates identity before submitting credentials.
export function connectServer(server: SavedServer, allowLocalHttp = false): Promise<void> {
  return transition(async () => {
    const previous = useServerStore.getState().activeServer;
    await clearCurrentSession();
    if (!previous || serverIdentity(previous) !== serverIdentity(server))
      await forgetStoredSession(server);
    await useServerStore.getState().setActiveServer(server, allowLocalHttp);
  });
}
