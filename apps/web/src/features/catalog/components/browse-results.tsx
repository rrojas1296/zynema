import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { MediaTile } from "@/features/catalog/components/media-tile";
import type { MediaCard } from "@/features/catalog/types/catalog.types";
import type { PaginatedResponse } from "@/types/http.types";

export function BrowseResults({
  data,
  error,
  pending,
  fetching,
  updating = false,
  page,
  onPageChange,
  onRetry,
  onReset,
  favorites = false,
  lockPagingWhileFetching = false,
}: {
  data?: PaginatedResponse<MediaCard>;
  error: unknown;
  pending: boolean;
  fetching: boolean;
  updating?: boolean;
  page: number;
  onPageChange: (page: number) => void;
  onRetry: () => void;
  onReset?: () => void;
  favorites?: boolean;
  lockPagingWhileFetching?: boolean;
}) {
  const { t } = useTranslation();
  const busy = fetching || updating;
  return (
    <section aria-label={t("browseUi.results", { defaultValue: "Results" })} className="space-y-5">
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="min-h-5 text-sm tabular-nums text-muted-foreground"
      >
        {pending
          ? t("common.loading")
          : busy
            ? t("browseUi.updating", { defaultValue: "Updating results…" })
            : !error && data
              ? t("browseUi.resultCount", {
                  count: data.total,
                  defaultValue: data.total === 1 ? "{{count}} title" : "{{count}} titles",
                })
              : null}
      </div>
      {error ? (
        <div className="space-y-3">
          <Feedback error={error} />
          <Button type="button" variant="outline" size="sm" disabled={fetching} onClick={onRetry}>
            {t("browseUi.retry", { defaultValue: "Try again" })}
          </Button>
        </div>
      ) : null}
      <div aria-busy={busy}>
        {pending ? (
          <div
            aria-hidden="true"
            className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
          >
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="space-y-3 motion-safe:animate-pulse">
                <div className="aspect-[2/3] rounded-xl bg-secondary" />
                <div className="h-4 w-3/4 rounded bg-secondary" />
              </div>
            ))}
          </div>
        ) : null}
        {!pending && !busy && !error && data?.items.length === 0 ? (
          <div className="space-y-3 py-10 sm:py-14">
            <h2 className="text-xl font-semibold tracking-tight">
              {onReset
                ? t("browseUi.noMatches", { defaultValue: "No matching titles" })
                : favorites
                  ? t("browseUi.emptyList", {
                      defaultValue: "Your list is ready for its first title",
                    })
                  : t("browseUi.emptyCatalog", { defaultValue: "No titles available yet" })}
            </h2>
            <p className="max-w-xl text-sm leading-6 text-muted-foreground">
              {onReset
                ? favorites
                  ? t("browseUi.noSavedMatchesHelp", {
                      defaultValue: "Try another title or clear your search.",
                    })
                  : t("browseUi.noMatchesHelp", {
                      defaultValue: "Try a different search or reset your filters.",
                    })
                : favorites
                  ? t("browseUi.emptyListHelp", {
                      defaultValue:
                        "Explore movies and series, then save a title from its details page.",
                    })
                  : t("browseUi.emptyCatalogHelp", {
                      defaultValue:
                        "Check the other catalog or come back after new titles are added.",
                    })}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {onReset ? (
                <Button type="button" variant="outline" size="sm" onClick={onReset}>
                  {favorites
                    ? t("browseUi.clearSearch", { defaultValue: "Clear search" })
                    : t("browseUi.resetAll", { defaultValue: "Reset search and filters" })}
                </Button>
              ) : null}
              <Button asChild variant="outline" size="sm">
                <Link to="/movies">{t("nav.movies")}</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to="/series">{t("nav.series")}</Link>
              </Button>
            </div>
          </div>
        ) : null}
        {data && data.items.length > 0 ? (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
            {data.items.map((item) => (
              <li key={item.id} className="min-w-0">
                <MediaTile item={item} variant="poster" />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {data && data.totalPages > 1 ? (
        <nav
          aria-label={t("browseUi.pagination", { defaultValue: "Results pages" })}
          className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5"
        >
          <span className="text-sm tabular-nums text-muted-foreground">
            {t("browseUi.pageOf", {
              defaultValue: "Page {{page}} of {{pages}}",
              page,
              pages: data.totalPages,
            })}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1 || (lockPagingWhileFetching && fetching)}
              onClick={() => onPageChange(page - 1)}
            >
              {t("common.previous")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= data.totalPages || (lockPagingWhileFetching && fetching)}
              onClick={() => onPageChange(page + 1)}
            >
              {t("common.next")}
            </Button>
          </div>
        </nav>
      ) : null}
    </section>
  );
}
