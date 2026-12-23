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
    if (panel && !panel.open) {
      panel.showModal();
      if (docked) {
        panel.querySelector('[data-focus^="player-season:"][aria-pressed="true"]')
          ?.scrollIntoView({ block: "nearest", inline: "nearest" });
        panel.querySelector('[aria-current="true"]')
          ?.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    }
  }, [dialog, docked]);
  return (
    <dialog
      ref={dialog}
      onClose={close}
      aria-labelledby={id}
      data-remote-scope
      data-player-panel={docked ? "episodes" : "speed"}
      className={`tv-surface-panel fixed flex-col overflow-hidden overscroll-contain p-0 text-ui-ink [&[open]]:flex backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-black/75 ${docked ? "inset-y-0 right-[clamp(1rem,3.8vw,3.75rem)] left-auto my-auto mr-0 ml-0 h-[60vh] max-h-[36rem] w-[92vw] max-w-[44rem] rounded-2xl border border-ui-line" : "inset-0 m-auto max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-[36rem] rounded-2xl border border-ui-input shadow-2xl"}`}
    >
      <header className={`flex shrink-0 items-center gap-3 border-b border-ui-line ${docked ? "px-4 py-3 sm:px-5" : "tv-surface-wash p-4 sm:px-5"}`}>
        {!docked && (
          <span
            className="grid size-11 shrink-0 place-items-center rounded-xl border border-ui-line tv-surface-panel text-ui-accent"
            aria-hidden="true"
          >
            <Icon size={23} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h1 id={id} className={`tracking-tight wrap-anywhere ${docked ? "text-xl font-semibold" : "text-xl font-bold sm:text-2xl"}`}>
            {title}
          </h1>
          {subtitle ? (
            <p className={`mt-1 text-sm text-ui-muted wrap-anywhere ${docked ? "line-clamp-1" : "line-clamp-2"}`}>{subtitle}</p>
          ) : null}
        </div>
        <form method="dialog" className="shrink-0">
          <Button
            type="submit"
            className={`${docked ? "tv-player-control" : ""} size-12! px-0!`}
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
      <div className={docked ? "min-h-0 flex-1 overflow-hidden" : "min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5"}>
        {children}
      </div>
    </dialog>
  );
}
