import { LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

export function LoadingState({ className }: { className?: string }) {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("grid min-h-dvh w-full place-items-center p-6", className)}
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <LoaderCircle
          aria-hidden="true"
          className="size-10 text-emphasis motion-safe:animate-spin"
          strokeWidth={1.5}
        />
        <span className="text-sm text-muted-foreground">{t("common.loading")}</span>
      </div>
    </div>
  );
}
