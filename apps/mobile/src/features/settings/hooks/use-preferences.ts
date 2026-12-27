import { useQuery } from "@tanstack/react-query";
import { fetchPreferences } from "@/features/settings/services/preferences.service";
import { queryKeys } from "@/lib/query-keys";
import { useServerStore } from "@/stores/server-store";
import { useAuthStore } from "@/stores/auth-store";
import { useSubscription } from "@/features/billing/hooks";
import { subscriptionIsCurrent } from "@/features/billing/access";

export function usePreferences() {
  const server = useServerStore((state) => state.activeServer);
  const authenticated = useAuthStore(
    (state) => state.status === "authenticated" && !state.account?.mustChangePassword,
  );
  const subscription = useSubscription();
  return useQuery({
    queryKey: [
      ...queryKeys.scope(server ? JSON.stringify([server.id, server.url]) : undefined),
      "preferences",
    ],
    queryFn: ({ signal }) => fetchPreferences(signal),
    // A pending/expired session can read billing, but the preferences endpoint requires access.
    enabled:
      Boolean(server) &&
      authenticated &&
      subscription.isSuccess &&
      subscriptionIsCurrent(subscription.data, subscription.dataUpdatedAt),
  });
}
