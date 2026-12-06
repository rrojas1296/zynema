import { useTranslation } from "react-i18next";
import { Link, Navigate, Outlet, useLocation } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { useDiscoverServer } from "@/features/connection/hooks/use-discover-server";
import { useConnectionStore } from "@/stores/connection-store";

export function ServerGate() {
  const { t } = useTranslation();
  const url = useConnectionStore((state) => state.url);
  const identity = useConnectionStore((state) => state.identity);
  const discover = useDiscoverServer();
  const location = useLocation();
  if (!url) return <Navigate to="/connect" replace />;
  if (discover.isPending)
    return (
      <p role="status" className="p-6 text-sm text-muted-foreground">
        {t("common.loading")}
      </p>
    );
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
  return <Outlet />;
}
