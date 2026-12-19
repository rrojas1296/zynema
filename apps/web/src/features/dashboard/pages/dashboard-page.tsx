import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import {
  ArrowUpRight,
  Film,
  MonitorPlay,
  Server,
  Users,
  Tv,
  Clapperboard,
  CircleAlert,
  Clock,
  Activity,
  Archive,
  RefreshCw,
} from "lucide-react";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useFetchDashboard } from "@/features/dashboard/hooks/use-fetch-dashboard";

const catalogMetrics = [
  ["movies", Film, "/admin/media?type=MOVIE"],
  ["series", Tv, "/admin/media?type=SERIES"],
  ["episodes", Clapperboard, "/admin/media?type=SERIES"],
] as const;

const operationalMetrics = [
  ["users", Users, "/admin/users"],
  ["devices", MonitorPlay, "/admin/devices"],
  ["streams", MonitorPlay, null],
  ["pending", Clock, "/admin/processing"],
  ["errors", CircleAlert, "/admin/processing"],
] as const;

export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const stats = useFetchDashboard();
  const data = stats.data?.data;
  const number = new Intl.NumberFormat(i18n.language);
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeStyle: "short" });
  return (
    <div className="space-y-8">
      <AdminPageHeader
        title={t("nav.dashboard")}
        description={t("dashboard.overview")}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={stats.isFetching}
              onClick={() => void stats.refetch()}
            >
              <RefreshCw
                className={cn(stats.isFetching && "motion-safe:animate-spin")}
                aria-hidden="true"
              />
              {t("storage.refresh")}
            </Button>
            <Button asChild>
              <Link to="/admin/media">
                <Clapperboard aria-hidden="true" />
                {t("nav.media")}
              </Link>
            </Button>
          </>
        }
      />
      {stats.dataUpdatedAt > 0 ? (
        <p className="text-xs text-muted-foreground">
          {t("adminUi.updatedAt", { defaultValue: "Last updated" })} ·{" "}
          <time dateTime={new Date(stats.dataUpdatedAt).toISOString()}>
            {date.format(new Date(stats.dataUpdatedAt))}
          </time>
        </p>
      ) : null}
      <Feedback error={stats.error} />
      {stats.isError ? (
        <Button
          type="button"
          variant="outline"
          className="h-9"
          disabled={stats.isFetching}
          onClick={() => void stats.refetch()}
        >
          {t("common.retry")}
        </Button>
      ) : null}
      {stats.isPending ? (
        <div role="status" className="space-y-6">
          <span className="sr-only">{t("common.loading")}</span>
          <div
            aria-hidden="true"
            className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3"
          >
            {catalogMetrics.map(([key]) => (
              <div
                key={key}
                className="h-36 animate-pulse bg-secondary motion-reduce:animate-none"
              />
            ))}
          </div>
          <div
            aria-hidden="true"
            className="h-56 animate-pulse rounded-lg bg-secondary motion-reduce:animate-none"
          />
        </div>
      ) : null}
      {data ? (
        <>
          <section aria-labelledby="dashboard-media" className="space-y-4">
            <h2 id="dashboard-media" className="text-base font-semibold">
              {t("nav.media")}
            </h2>
            <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3">
              {catalogMetrics.map(([key, Icon, path]) => (
                <div key={key} className="surface-panel bg-card p-5 lg:p-6">
                  <dt className="text-sm text-muted-foreground">
                    <Link
                      to={path}
                      className="group flex items-center gap-2 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      {t(`dashboard.${key}`)}
                      <ArrowUpRight className="ml-auto size-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </dt>
                  <dd className="mt-4 text-3xl font-semibold tracking-tight tabular-nums lg:text-4xl">
                    {number.format(data[key])}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-muted-foreground">{t("dashboard.bytes")}</span>
                <span className="font-medium tabular-nums">
                  {new Intl.NumberFormat(i18n.language, {
                    style: "unit",
                    unit: "gigabyte",
                    maximumFractionDigits: 2,
                  }).format(Number(data.bytes) / 1_000_000_000)}
                </span>
              </p>
              <Button asChild variant="outline" className="h-9">
                <Link to="/admin/storage">
                  <Server aria-hidden="true" />
                  {t("nav.storage")}
                </Link>
              </Button>
            </div>
          </section>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-y border-border py-5 sm:grid-cols-3 xl:grid-cols-5">
            {operationalMetrics.map(([key, Icon, path]) => (
              <div key={key} className="min-w-0">
                <dt className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
                  <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {path ? (
                    <Link
                      to={path}
                      className="inline-flex items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {t(`dashboard.${key}`)}
                      <ArrowUpRight className="size-3 shrink-0" aria-hidden="true" />
                    </Link>
                  ) : (
                    t(`dashboard.${key}`)
                  )}
                </dt>
                <dd
                  className={cn(
                    "mt-2 text-xl font-semibold tabular-nums",
                    key === "errors" && data.errors > 0 && "text-destructive",
                  )}
                >
                  {number.format(data[key])}
                </dd>
              </div>
            ))}
          </dl>
          <div className="grid items-start gap-8 xl:grid-cols-2">
            <section
              aria-labelledby="dashboard-imports"
              className="min-w-0 overflow-hidden rounded-lg border border-border"
            >
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary px-4 py-3">
                <h2
                  id="dashboard-imports"
                  className="flex items-center gap-2 text-sm font-semibold"
                >
                  <Archive className="size-4 text-muted-foreground" aria-hidden="true" />
                  {t("dashboard.recentImports")}
                </h2>
                <Button asChild variant="ghost" className="h-8 px-2 text-xs">
                  <Link to="/admin/media/imports">
                    {t("mediaAdmin.history")}
                    <ArrowUpRight aria-hidden="true" />
                  </Link>
                </Button>
              </header>
              {data.recentImports.length ? (
                <ul className="divide-y divide-border">
                  {data.recentImports.map((item) => (
                    <li key={item.id}>
                      <Link
                        to={`/admin/media/imports/${item.id}`}
                        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        <span className="flex items-center gap-2">
                          {item.type === "MOVIE" ? (
                            <Film className="size-4 text-muted-foreground" aria-hidden="true" />
                          ) : (
                            <Tv className="size-4 text-muted-foreground" aria-hidden="true" />
                          )}
                          {t(item.type === "MOVIE" ? "nav.movies" : "nav.series")}
                          <span className="rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground">
                            {t(`status.${item.status}`, { defaultValue: item.status })}
                          </span>
                        </span>
                        <time
                          dateTime={item.createdAt}
                          className="text-xs text-muted-foreground tabular-nums"
                        >
                          {date.format(new Date(item.createdAt))}
                        </time>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-8 text-sm text-muted-foreground">{t("common.empty")}</p>
              )}
            </section>
            <section
              aria-labelledby="dashboard-activity"
              className="min-w-0 overflow-hidden rounded-lg border border-border"
            >
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary px-4 py-3">
                <h2
                  id="dashboard-activity"
                  className="flex items-center gap-2 text-sm font-semibold"
                >
                  <Activity className="size-4 text-muted-foreground" aria-hidden="true" />
                  {t("nav.activity")}
                </h2>
                <Button asChild variant="ghost" size="icon" className="size-8">
                  <Link
                    to="/admin/activity"
                    aria-label={t("nav.activity")}
                    title={t("nav.activity")}
                  >
                    <ArrowUpRight aria-hidden="true" />
                  </Link>
                </Button>
              </header>
              {data.activity.length ? (
                <ul className="divide-y divide-border">
                  {data.activity.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm"
                    >
                      <span className="min-w-0 break-words">
                        {t(`activity.${item.action}`, { defaultValue: item.action })}
                      </span>
                      <time
                        dateTime={item.createdAt}
                        className="text-xs text-muted-foreground tabular-nums"
                      >
                        {date.format(new Date(item.createdAt))}
                      </time>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-8 text-sm text-muted-foreground">{t("common.empty")}</p>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
