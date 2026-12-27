import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import axios from "axios";
import { api } from "@/lib/api";
import { sessionContext, isCurrentSession, useAuthStore } from "@/stores/auth-store";
import { useServerStore } from "@/stores/server-store";
import type { HttpResponse } from "@/types/http";
import { settingsSchema, subscriptionSchema } from "./types";

export function useBillingScope() {
  const server = useServerStore((s) => s.activeServer);
  const account = useAuthStore((s) => s.account);
  const revision = useAuthStore((s) => s.revision);
  const status = useAuthStore((s) => s.status);
  const root = ["billing", server?.id, server?.url, account?.id, revision] as const;
  const capture = () => {
    const owner = sessionContext();
    if (
      owner.revision !== revision ||
      owner.server.id !== server?.id ||
      owner.server.url !== server?.url ||
      useAuthStore.getState().account?.id !== account?.id
    )
      throw new axios.CanceledError("SESSION_CHANGED");
    return owner;
  };
  return {
    server,
    account,
    root,
    capture,
    enabled: status === "authenticated" && Boolean(account && !account.mustChangePassword),
  };
}
export function useBillingSettings() {
  const scope = useBillingScope();
  return useQuery({
    queryKey: [...scope.root, "settings"],
    enabled: Boolean(scope.server),
    retry: false,
    queryFn: async ({ signal }) => {
      const owner = scope.capture();
      const { data } = await api.get<HttpResponse<unknown>>("/billing/settings", { signal });
      if (!isCurrentSession(owner)) throw new axios.CanceledError("SESSION_CHANGED");
      return settingsSchema.parse(data.data);
    },
  });
}
export function useSubscription() {
  const scope = useBillingScope();
  const query = useQuery({
    queryKey: [...scope.root, "subscription"],
    enabled: scope.enabled,
    retry: false,
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: "always",
    queryFn: async ({ signal }) => {
      const owner = scope.capture();
      const { data } = await api.get<HttpResponse<unknown>>("/account/subscription", { signal });
      if (!isCurrentSession(owner)) throw new axios.CanceledError("SESSION_CHANGED");
      return subscriptionSchema.parse(data.data);
    },
  });
  const { data, dataUpdatedAt, refetch } = query;
  const [, setExpiryTick] = useState(0);
  // Expiry must close a mounted player too, without waiting for a navigation or periodic refresh.
  useEffect(() => {
    if (data?.status !== "active" || !data.expiresAt) return;
    const delay =
      Date.parse(data.expiresAt) - Date.parse(data.serverNow) - (Date.now() - dataUpdatedAt);
    const timer = setTimeout(
      () => {
        // Close content immediately even if the status request stalls or never completes.
        setExpiryTick((tick) => tick + 1);
        void refetch();
      },
      Math.min(Math.max(0, delay), 2_147_483_647),
    );
    return () => clearTimeout(timer);
  }, [data, dataUpdatedAt, refetch]);
  return query;
}
