import { useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSubscription } from "@/features/account/hooks/use-subscription";
import { useAuthStore } from "@/stores/auth-store";
import { useConnectionStore } from "@/stores/connection-store";
import { startUploadRuntime, uploadManager, useUploadQueue } from "../upload-store";

export function UploadShell() {
  const subscription = useSubscription();
  const account = useAuthStore((state) => state.session?.account);
  const revision = useAuthStore((state) => state.revision);
  const url = useConnectionStore((state) => state.url);
  const identity = useConnectionStore((state) => state.identity);
  useEffect(startUploadRuntime, []);
  const current = subscription.data?.data;
  const updatedAt = subscription.dataUpdatedAt;
  useEffect(() => {
    const admin = Boolean(account && account.role !== "USER" && !account.mustChangePassword);
    const remaining = current?.expiresAt
      ? Date.parse(current.expiresAt) -
        Date.parse(current.serverNow) -
        Math.max(0, Date.now() - updatedAt)
      : Infinity;
    uploadManager.setAllowed(
      admin &&
        Boolean(
          current &&
          (current.status === "unlimited" || (current.status === "active" && remaining > 0)),
        ),
    );
    if (Number.isFinite(remaining) && remaining > 0 && remaining <= 2_147_483_647) {
      const timer = setTimeout(() => uploadManager.setAllowed(false), remaining);
      return () => clearTimeout(timer);
    }
  }, [account, revision, url, identity, current, updatedAt]);
  return (
    <>
      <Outlet />
      <UploadIndicator />
    </>
  );
}
function UploadIndicator() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const jobs = useUploadQueue((state) => state.jobs);
  const active = jobs.filter((job) => !["READY", "CANCELLED"].includes(job.state));
  if (!active.length || pathname === "/admin/uploads") return null;
  const current =
    active.find((job) => ["UPLOADING", "VERIFYING", "PREPARING"].includes(job.state)) ?? active[0];
  return (
    <Link
      to="/admin/uploads"
      className="surface-panel fixed right-4 bottom-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={t("uploadQueue.open")}
    >
      <Upload className="size-5 shrink-0" aria-hidden="true" />
      <span className="min-w-0">
        <span className="block font-medium" aria-live="polite">
          {t("uploadQueue.active", { count: active.length })}
        </span>
        <span className="block max-w-64 truncate text-xs text-muted-foreground">
          {current.name} · {t(`uploadQueue.${current.state}`)}
        </span>
      </span>
    </Link>
  );
}
