import { useId, type ReactNode } from "react";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export function BrowseToolbar({
  children,
  catalogFilters,
}: {
  children: ReactNode;
  catalogFilters?: { count: number; canReset: boolean; onReset(): void };
}) {
  const { t } = useTranslation();
  const headingId = useId();
  if (catalogFilters) {
    return (
      <section
        aria-labelledby={headingId}
        className="surface-panel min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 id={headingId} className="flex items-center gap-2 text-base font-semibold">
              <SlidersHorizontal aria-hidden="true" className="size-4 text-muted-foreground" />
              {t("browseUi.filters")}
            </h2>
            {catalogFilters.count > 0 ? (
              <span className="surface-selected rounded-full border border-border px-2.5 py-1 text-xs font-medium text-emphasis">
                {t("browseUi.activeFilters", { count: catalogFilters.count })}
              </span>
            ) : null}
          </div>
          <Button
            type="button"
            variant="ghost"
            className="h-10 rounded-full px-3"
            disabled={!catalogFilters.canReset}
            onClick={catalogFilters.onReset}
            aria-label={t("browseUi.resetAll")}
          >
            <RotateCcw aria-hidden="true" />
            {t("browseUi.resetShort")}
          </Button>
        </div>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-4 lg:grid-cols-[minmax(12rem,1.5fr)_minmax(0,1fr)_minmax(7rem,0.65fr)_minmax(0,1fr)] lg:gap-4">
          {children}
        </div>
      </section>
    );
  }
  return (
    <div className="surface-panel grid grid-cols-2 items-start gap-x-3 gap-y-4 rounded-lg border border-border bg-card p-4 md:grid-cols-4 xl:flex xl:gap-4 xl:p-5">
      {children}
    </div>
  );
}
