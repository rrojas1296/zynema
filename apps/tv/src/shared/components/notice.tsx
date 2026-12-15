import { RotateCcw } from "lucide-react";
import { type ReactNode } from "react";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";

export function Notice({
  title,
  children,
  retry,
}: {
  title: string;
  children?: ReactNode;
  retry?: () => void;
}) {
  const t = useCopy();
  return (
    <section className="p-[1.2rem] text-ui-muted [&_h2]:mb-1 [&_h2]:text-[1.1rem] [&_h2]:font-semibold [&_h2]:text-ui-ink [&_p]:mb-2">
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {retry && (
        <Button variant="secondary" data-focus="retry" onClick={retry}>
          <RotateCcw size={18} /> {t("Reintentar", "Retry", "Tentar novamente")}
        </Button>
      )}
    </section>
  );
}
