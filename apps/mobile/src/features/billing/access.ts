import { queryClient } from "@/lib/query-client";
import { useAuthStore } from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";
import type { Subscription } from "./types";
import { contentAllowed } from "./payment-utils";

export function subscriptionIsCurrent(data: Subscription | undefined, updatedAt: number): boolean {
  if (!contentAllowed(data)) return false;
  if (data?.status === "unlimited") return true;
  return Boolean(
    data?.expiresAt &&
    Number.isFinite(Date.parse(data.serverNow)) &&
    Date.parse(data.expiresAt) > Date.parse(data.serverNow) + Math.max(0, Date.now() - updatedAt),
  );
}
export function hasSubscriptionAccess(): boolean {
  const auth = useAuthStore.getState();
  const server = useServerStore.getState().activeServer;
  if (
    auth.status !== "authenticated" ||
    !auth.account ||
    auth.account.mustChangePassword ||
    !server
  )
    return false;
  const state = queryClient.getQueryState<Subscription>([
    "billing",
    server.id,
    server.url,
    auth.account.id,
    auth.revision,
    "subscription",
  ]);
  return state?.status === "success" && subscriptionIsCurrent(state.data, state.dataUpdatedAt);
}
export function isContentPath(path: string): boolean {
  // Only subscription status is available to restricted accounts; preferences/devices/sessions
  // still require active access. Blocking them locally also prevents a misleading 401 refresh/logout.
  return !/^\/(auth(?:\/|$)|billing(?:\/|$)|account\/subscription(?:\?|$))/.test(path);
}
