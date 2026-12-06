import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export function Pagination({
  page,
  pages,
  change,
}: {
  page: number;
  pages: number;
  change: (value: number) => void;
}) {
  const { t } = useTranslation();
  if (pages < 2) return null;
  return (
    <div className="flex items-center gap-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={() => change(page - 1)}
      >
        {t("common.previous")}
      </Button>
      <span className="text-sm tabular-nums text-muted-foreground">
        {page} / {pages}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={page >= pages}
        onClick={() => change(page + 1)}
      >
        {t("common.next")}
      </Button>
    </div>
  );
}
