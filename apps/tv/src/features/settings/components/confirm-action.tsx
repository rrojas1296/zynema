import { useId, useRef, type ReactNode } from "react";
import { Settings2 } from "lucide-react";
import { Button } from "@/shared/components/button";
import { openTvDialog } from "@/shared/platform/open-tv-dialog";
import { useCopy } from "../hooks/use-locales";

export function ConfirmAction({
  label,
  focusKey,
  icon,
  description,
  action,
  disabled,
}: {
  label: string;
  focusKey: string;
  icon: ReactNode;
  description: string;
  action: () => Promise<void>;
  disabled: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const t = useCopy();
  return (
    <>
      <Button
        variant="quiet"
        type="button"
        data-focus={focusKey}
        aria-disabled={disabled}
        onClick={(event) => {
          if (!disabled) openTvDialog(dialog.current, event.currentTarget);
        }}
      >
        <span aria-hidden="true">{icon}</span>
        {label}
      </Button>
      <dialog
        ref={dialog}
        data-remote-scope
        className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100%-2rem))] overflow-auto overscroll-contain rounded-[1.1rem] border border-ui-line tv-surface-panel p-[clamp(1rem,3vw,1.75rem)] text-ui-ink shadow-2xl backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-black/75"
        aria-labelledby={id}
        aria-describedby={`${id}-help`}
        onClose={() => {
          const element = dialog.current;
          if (!element) return;
          const confirmed = element.returnValue === "confirm";
          element.returnValue = "";
          if (confirmed) void action();
        }}
      >
        <p className="block text-[.61rem] font-bold tracking-[.2em] text-ui-accent uppercase flex items-center gap-2">
          <Settings2 size={16} aria-hidden="true" />{" "}
          {t("Configuración", "Settings", "Configurações")}
        </p>
        <h1
          id={id}
          className="mt-1 mb-[.66rem] text-[clamp(1.5rem,2.4vw,2.35rem)] leading-[1.13] font-semibold tracking-[-.048em]"
        >
          {label}
        </h1>
        <p id={`${id}-help`} className="text-[.83rem] text-ui-muted">
          {description}
        </p>
        <form method="dialog" className="flex flex-wrap items-center gap-[.66rem] mt-5 justify-end">
          <Button
            type="submit"
            data-focus={`${focusKey}:cancel`}
            variant="secondary"
            value="cancel"
            autoFocus
          >
            {t("Cancelar", "Cancel", "Cancelar")}
          </Button>
          <Button
            type="submit"
            data-focus={`${focusKey}:confirm`}

            value="confirm"
          >
            {label}
          </Button>
        </form>
      </dialog>
    </>
  );
}
