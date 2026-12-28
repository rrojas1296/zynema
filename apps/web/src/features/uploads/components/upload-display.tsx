import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import type { QueueStatus } from "../types";

export function UploadStatusBadge({ status }: { status: QueueStatus }) {
  const { t } = useTranslation();
  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium",
      status === "READY" ? "border-success/30 bg-success/10 text-success"
        : status === "ERROR" ? "border-destructive/30 bg-destructive/10 text-destructive"
        : status === "CANCELLED" ? "border-border bg-muted text-muted-foreground"
        : "border-primary/25 bg-primary/10 text-foreground",
    )}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {t(`uploadQueue.${status}`)}
    </span>
  );
}
