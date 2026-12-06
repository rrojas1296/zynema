import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { AdminSearchField } from "@/features/admin/components/admin-search-field";
import { AdminSection } from "@/features/admin/components/admin-section";
import { Button } from "@/components/ui/button";
import { useFetchImports } from "@/features/imports/hooks/use-imports";
import { useDebounce } from "@/hooks/use-debounce";

export function ImportsPage() {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const imports = useFetchImports(useDebounce(search), page);
  const data = imports.data?.data;
  return (
    <section className="min-w-0 space-y-6">
      <Button asChild variant="link" className="px-0">
        <Link to="/admin/media">{t("nav.media")}</Link>
      </Button>
      <AdminPageHeader
        title={t("mediaAdmin.history")}
        description={t("adminUi.ingestHistoryHelp", {
          defaultValue: "Track storage imports and open a run to review individual file results.",
        })}
        actions={
          <>
            <Button asChild>
              <Link to="/admin/media/import?type=MOVIE">{t("imports.movies")}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/admin/media/import?type=SERIES">{t("imports.series")}</Link>
            </Button>
          </>
        }
      />
      <AdminSection title={t("adminUi.ingestRecentImports", { defaultValue: "Import runs" })}>
        <AdminSearchField
          value={search}
          label={t("common.search")}
          onValueChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
        <AdminQueryState
          query={imports}
          empty={data?.items.length === 0}
          emptyDescription={t("adminUi.ingestNoImports", {
            defaultValue:
              "No imports found. Change your search or start a movie or series import above.",
          })}
        />
        <ul className="divide-y divide-border">
          {data?.items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col items-start justify-between gap-2 py-4 text-sm sm:flex-row sm:items-center sm:gap-6"
            >
              <Link
                to={`/admin/media/imports/${item.id}`}
                className="min-w-0 rounded-sm font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
              >
                {t(item.type === "MOVIE" ? "nav.movies" : "nav.series")} ·{" "}
                {new Date(item.createdAt).toLocaleString(i18n.language)}
              </Link>
              <span className="shrink-0 rounded-md bg-secondary px-2 py-1 text-xs font-medium">
                {t(`status.${item.status}`)}
              </span>
            </li>
          ))}
        </ul>
        {data && data.totalPages > 1 ? (
          <nav
            aria-label={t("adminUi.ingestHistoryPages", { defaultValue: "Import history pages" })}
            className="flex flex-wrap items-center gap-2"
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              {t("common.previous")}
            </Button>
            <span className="text-xs text-muted-foreground tabular-nums">
              {t("adminUi.ingestPage", {
                defaultValue: "Page {{page}} of {{pages}}",
                page,
                pages: data.totalPages,
              })}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= data.totalPages}
              onClick={() => setPage(page + 1)}
            >
              {t("common.next")}
            </Button>
          </nav>
        ) : null}
      </AdminSection>
    </section>
  );
}
