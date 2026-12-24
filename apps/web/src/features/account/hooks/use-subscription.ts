import { useQuery } from "@tanstack/react-query";
import { fetchSubscriptionService } from "@/features/account/services/account-services";
import { useAuthStore } from "@/stores/auth-store";
import { useConnectionStore } from "@/stores/connection-store";

export function useSubscription() {
  const account = useAuthStore((state) => state.session?.account);
  const revision = useAuthStore((state) => state.revision);
  const url = useConnectionStore((state) => state.url);
  return useQuery({
    queryKey: ["account", "subscription", url, account?.id, revision],
    queryFn: ({ signal }) => fetchSubscriptionService(signal),
    enabled: Boolean(account && !account.mustChangePassword),
    staleTime: 0,
    refetchOnWindowFocus: "always",
    refetchInterval: (query) => {
      const subscription = query.state.data?.data;
      if (!subscription?.expiresAt || subscription.status === "expired") return 60_000;
      const remaining =
        new Date(subscription.expiresAt).getTime() - new Date(subscription.serverNow).getTime();
      return Math.max(1_000, Math.min(60_000, remaining));
    },
  });
}
