import type { ReactNode } from "react";
import { LoaderCircle, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";

type QueryState = {
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  error: unknown;
  refetch: () => unknown;
};

export function AdminQueryState({
  query,
  empty = false,
  emptyDescription,
  children,
}: {
  query: QueryState;
  empty?: boolean;
  emptyDescription?: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  if (query.isPending)
    return (
      <p
        role="status"
        className="surface-panel flex items-center gap-2 rounded-lg bg-card px-4 py-8 text-sm text-muted-foreground"
      >
        <LoaderCircle className="size-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
        {t("common.loading")}
      </p>
    );
  if (query.isError)
    return (
      <div className="space-y-3">
        <Feedback error={query.error} />
        <Button
          type="button"
          variant="outline"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          {t("common.retry")}
        </Button>
      </div>
    );
  if (empty)
    return (
      <div
        role="status"
        className="space-y-3 rounded-lg border border-dashed border-border px-5 py-8"
      >
        <SearchX className="size-5 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium">{t("common.empty")}</p>
        {emptyDescription ? (
          <p className="max-w-prose text-sm leading-6 text-muted-foreground">{emptyDescription}</p>
        ) : null}
        {children}
      </div>
    );
  return null;
}
