import { useId, useLayoutEffect, type ReactNode, type RefObject } from "react";
import { X, type LucideIcon } from "lucide-react";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";

export function PlayerPanel({
  dialog,
  title,
  subtitle,
  icon: Icon,
  docked,
  close,
  children,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  docked?: boolean;
  close: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const t = useCopy();
  useLayoutEffect(() => {
    const panel = dialog.current;
    if (panel && !panel.open) panel.showModal();
  }, [dialog]);
  return (
    <dialog
      ref={dialog}
      onClose={close}
      aria-labelledby={id}
      data-remote-scope
      className={`tv-surface-panel fixed max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] flex-col overflow-hidden overscroll-contain rounded-2xl border border-ui-input p-0 text-ui-ink shadow-2xl [&[open]]:flex backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-black/75 ${docked ? "inset-y-0 right-4 left-auto my-auto max-w-[31rem]" : "inset-0 m-auto max-w-[36rem]"}`}
    >
      <header className="tv-surface-wash flex shrink-0 items-center gap-3 border-b border-ui-line p-4 sm:px-5">
        <span
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-ui-line tv-surface-panel text-ui-accent"
          aria-hidden="true"
        >
          <Icon size={23} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 id={id} className="text-xl font-bold tracking-tight wrap-anywhere sm:text-2xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1 line-clamp-2 text-sm text-ui-muted wrap-anywhere">{subtitle}</p>
          ) : null}
        </div>
        <form method="dialog" className="shrink-0">
          <Button
            type="submit"
            className="size-12! px-0!"
            variant="secondary"
            data-focus="player-panel-close"
            aria-label={t("Cerrar", "Close", "Fechar")}
            title={t("Cerrar", "Close", "Fechar")}
            autoFocus
          >
            <X size={22} aria-hidden="true" />
          </Button>
        </form>
      </header>
      <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5">{children}</div>
    </dialog>
  );
}
