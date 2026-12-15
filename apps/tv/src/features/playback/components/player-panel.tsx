import { useId, useLayoutEffect, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";

export function PlayerPanel({
  dialog,
  title,
  subtitle,
  docked,
  close,
  children,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  title: string;
  subtitle?: string;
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
      className={`fixed max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[29rem] overflow-auto overscroll-contain rounded-2xl border border-ui-line bg-ui-panel p-5 text-ui-ink shadow-2xl backdrop:bg-black/70 ${docked ? "inset-y-0 right-4 left-auto my-auto max-w-[26rem]" : "inset-0 m-auto"}`}
    >
      <header className="mb-5 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id={id} className="text-2xl font-semibold tracking-tight">
            {title}
          </h2>
          {subtitle ? <p className="mt-1 text-sm text-ui-muted wrap-anywhere">{subtitle}</p> : null}
        </div>
        <Button
          className="min-h-12 min-w-12 rounded-full! px-0!"
          variant="secondary"
          data-focus="player-panel-close"
          aria-label={t("Cerrar", "Close", "Fechar")}
          autoFocus
          onClick={() => dialog.current?.close()}
        >
          <X size={22} aria-hidden="true" />
        </Button>
      </header>
      {children}
    </dialog>
  );
}
