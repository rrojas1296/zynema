import { uuid } from "expo";
import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import { queryClient } from "@/lib/query-client";
import { serverIdentity, useServerStore, type SavedServer } from "@/stores/server-store";
import { sessionSchema, type Account, type Session } from "@/types/auth";

interface AuthState {
  account: Account | null;
  profileId: string | null;
  status: "loading" | "anonymous" | "authenticated";
  error: unknown;
  revision: number;
  transitioning: boolean;
  selectProfile(id: string | null): void;
}
// Deliberately not persisted by Zustand. No bearer/refresh tokens in AsyncStorage or query data.
let tokens: { accessToken: string; refreshToken: string; serverKey: string } | null = null;
let controller = new AbortController();
let requests = new AbortController();
export function requestSignal(): AbortSignal {
  return requests.signal;
}
function cancelProfileRequests(): void {
  requests.abort();
  requests = new AbortController();
}
let secureWrites: Promise<void> = Promise.resolve();
const secureOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export interface SessionContext {
  server: SavedServer;
  revision: number;
  signal: AbortSignal;
}
export const useAuthStore = create<AuthState>()((set, get) => ({
  account: null,
  profileId: null,
  status: "loading",
  error: null,
  revision: 0,
  transitioning: false,
  selectProfile: (id) => {
    if (
      get().transitioning ||
      get().status !== "authenticated" ||
      get().account?.mustChangePassword
    )
      return;
    if (get().profileId === id) return;
    // Cancel even non-query requests, but not a rotating auth refresh, on profile changes.
    cancelProfileRequests();
    void queryClient.cancelQueries();
    // Billing belongs to the account, not the selected profile. Removing its verified
    // subscription makes navigation briefly treat an active account as unverified.
    // Session/server transitions still clear every query through resetAuth.
    queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== "billing" });
    queryClient.getMutationCache().clear();
    set({ profileId: id });
  },
}));

export function getTokens() {
  const active = useServerStore.getState().activeServer;
  return active && tokens?.serverKey === serverIdentity(active) ? tokens : null;
}
export function sessionContext(): SessionContext {
  if (useAuthStore.getState().transitioning) throw new Error("SESSION_TRANSITION_PENDING");
  const server = useServerStore.getState().activeServer;
  if (!server) throw new Error("SERVER_REQUIRED");
  return { server, revision: useAuthStore.getState().revision, signal: controller.signal };
}
export function isCurrentSession(context: SessionContext): boolean {
  const active = useServerStore.getState().activeServer;
  return (
    !useAuthStore.getState().transitioning &&
    !context.signal.aborted &&
    context.revision === useAuthStore.getState().revision &&
    active !== null &&
    serverIdentity(active) === serverIdentity(context.server)
  );
}
export function resetAuth(status: AuthState["status"] = "anonymous"): void {
  controller.abort();
  controller = new AbortController();
  cancelProfileRequests();
  tokens = null;
  void queryClient.cancelQueries();
  queryClient.clear();
  useAuthStore.setState((state) => ({
    account: null,
    profileId: null,
    status,
    error: null,
    revision: state.revision + 1,
  }));
}

// UUID v5 scopes the key by BOTH canonical URL and server UUID, with a bounded native key length.
function refreshKey(server: SavedServer) {
  return `zynema.refresh.${uuid.v5(serverIdentity(server), uuid.namespace.url)}`;
}
function serializeSecureWrite(operation: () => Promise<void>): Promise<void> {
  const next = secureWrites.catch(() => undefined).then(operation);
  secureWrites = next;
  return next;
}
export async function readStoredRefresh(server: SavedServer): Promise<string | null> {
  if (!(await SecureStore.isAvailableAsync())) throw new Error("SECURE_STORAGE_UNAVAILABLE");
  await secureWrites.catch(() => undefined);
  return SecureStore.getItemAsync(refreshKey(server), secureOptions);
}
export function forgetStoredSession(server: SavedServer): Promise<void> {
  return serializeSecureWrite(() => SecureStore.deleteItemAsync(refreshKey(server), secureOptions));
}
export async function commitSession(value: unknown, context: SessionContext): Promise<void> {
  const session: Session = sessionSchema.parse(value);
  if (!isCurrentSession(context)) return;
  // Keep the rotated token in memory even if the device cannot persist it. A network/storage
  // retry must never reuse the old, already-consumed refresh secret in this process.
  tokens = {
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    serverKey: serverIdentity(context.server),
  };
  await serializeSecureWrite(async () => {
    if (isCurrentSession(context))
      await SecureStore.setItemAsync(
        refreshKey(context.server),
        session.refreshToken,
        secureOptions,
      );
  });
  if (!isCurrentSession(context)) return;
  updateAccount(session.account, context);
  useAuthStore.setState({ status: "authenticated", error: null });
}
export function updateAccount(account: Account, context: SessionContext): void {
  if (!isCurrentSession(context)) return;
  if (account.mustChangePassword) {
    cancelProfileRequests();
    void queryClient.cancelQueries();
    queryClient.clear();
    useAuthStore.setState({ account, profileId: null });
  } else useAuthStore.setState({ account });
}
export function requirePasswordChange(context: SessionContext): void {
  const account = useAuthStore.getState().account;
  if (account && isCurrentSession(context))
    updateAccount({ ...account, mustChangePassword: true }, context);
}
