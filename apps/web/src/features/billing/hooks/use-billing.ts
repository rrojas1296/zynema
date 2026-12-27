import { useQuery } from "@tanstack/react-query";
import { selectServerAddress, useConnectionStore } from "@/stores/connection-store";
import { useAuthStore } from "@/stores/auth-store";
import { fetchBillingSettings, fetchPaymentRequests } from "../services/billing-service";

export function useBillingScope() {
  const server = useConnectionStore(selectServerAddress);
  const revision = useAuthStore((state) => state.revision);
  const accountId = useAuthStore((state) => state.session?.account.id);
  return [server, accountId, revision] as const;
}
export function useBillingSettings(admin = false) {
  const scope = useBillingScope();
  return useQuery({
    queryKey: ["billing", "settings", admin, ...scope],
    queryFn: ({ signal }) => fetchBillingSettings(admin, signal),
    enabled: Boolean(scope[0]),
    staleTime: 30_000,
  });
}
export function usePaymentRequests(admin = false, status = "") {
  const scope = useBillingScope();
  return useQuery({
    queryKey: ["billing", "requests", admin, status, ...scope],
    queryFn: ({ signal }) => fetchPaymentRequests(admin, status, signal),
    enabled: Boolean(scope[0] && scope[1]),
    refetchInterval: 30_000,
    refetchOnWindowFocus: "always",
  });
}
