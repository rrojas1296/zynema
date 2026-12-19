import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, Outlet } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { LoadingState } from "@/components/shared/loading-state";
import { Button } from "@/components/ui/button";
import { refreshSession } from "@/features/auth/services/refresh-session.service";
import { usesWebSession } from "@/features/auth/utils/web-session";
import { useAuthStore } from "@/stores/auth-store";

export function RestoreSessionGate({ url, configured }: { url: string; configured: boolean }) {
  const { t } = useTranslation();
  const revision = useAuthStore((state) => state.revision);
  const checked = useAuthStore((state) => state.checked);
  const restore = configured && usesWebSession(url) && !checked;
  const attempt = useQuery({
    queryKey: ["auth", "restore", url, revision],
    queryFn: async () => {
      await refreshSession(url, revision);
      return true;
    },
    enabled: restore,
    retry: false,
    networkMode: "always",
    refetchOnWindowFocus: false,
    gcTime: 0,
  });

  if (!restore) return <Outlet />;
  if (!attempt.isError) return <LoadingState />;
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 p-5">
      <Feedback error={attempt.error} />
      <Button
        variant="outline"
        disabled={attempt.isFetching}
        onClick={() => void attempt.refetch()}
      >
        {t("common.retry")}
      </Button>
      <Button asChild variant="outline">
        <Link to="/connect">{t("connect.switch")}</Link>
      </Button>
    </main>
  );
}
