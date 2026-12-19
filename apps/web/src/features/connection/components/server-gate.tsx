import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useLocation } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { LoadingState } from "@/components/shared/loading-state";
import { Button } from "@/components/ui/button";
import { RestoreSessionGate } from "@/features/auth/layouts/restore-session-gate";
import { usesWebSession } from "@/features/auth/utils/web-session";
import { discoverServerService } from "@/features/connection/services/discover-server.service";
import { discoveryKey, useDiscoverServer } from "@/features/connection/hooks/use-discover-server";
import { queryClient } from "@/lib/query-client";
import { useAuthStore } from "@/stores/auth-store";
import { useConnectionStore } from "@/stores/connection-store";

export function ServerGate() {
  const { t } = useTranslation();
  const url = useConnectionStore((state) => state.url);
  const identity = useConnectionStore((state) => state.identity);
  const discover = useDiscoverServer();
  const location = useLocation();
  const origin = window.location.origin;
  // Existing installations may have saved the API port instead of the frontend origin.
  const probe = Boolean(url && identity && url !== origin && usesWebSession(origin));
  const paired = useQuery({
    queryKey: ["server", "paired"],
    queryFn: ({ signal }) => discoverServerService(origin, signal, 2_000),
    enabled: probe,
    retry: false,
    networkMode: "always",
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const local = probe && paired.data?.id === identity ? paired.data : undefined;
  useEffect(() => {
    const connection = useConnectionStore.getState();
    if (!local || connection.url !== url || connection.identity !== local.id) return;
    useAuthStore.getState().clear(true);
    queryClient.setQueryData(discoveryKey(origin), local);
    connection.select(origin, local.id, connection.selectedUrl ?? url);
  }, [local, origin, url]);

  if (!url) return <Navigate to="/connect" replace />;
  if ((probe && paired.isPending) || local || discover.isPending) return <LoadingState />;
  const changed = identity !== null && Boolean(discover.data) && identity !== discover.data?.id;
  if (discover.isError || changed)
    return (
      <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 p-5">
        <Feedback error={changed ? new Error("SERVER_CHANGED") : discover.error} />
        {!changed ? (
          <Button variant="outline" onClick={() => void discover.refetch()}>
            {t("common.retry")}
          </Button>
        ) : null}
        <Button asChild>
          <Link to="/connect">{t("connect.switch")}</Link>
        </Button>
      </main>
    );
  const setup = location.pathname.startsWith("/setup/");
  if (!discover.data.configured && !setup) return <Navigate to="/setup/server" replace />;
  if (discover.data.configured && setup) return <Navigate to="/login" replace />;
  return <RestoreSessionGate url={url} configured={discover.data.configured} />;
}
