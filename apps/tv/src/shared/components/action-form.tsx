import { ArrowLeft, ArrowRight } from "lucide-react";
import { type ReactNode } from "react";
import { useAbortableForm } from "@/shared/hooks/use-abortable-form";
import { Button } from "@/shared/components/button";

export function ActionForm({
  label,
  title,
  icon,
  children,
  submit,
  submitLabel,
  back,
  backLabel = "Volver",
}: {
  label: string;
  title: string;
  icon: ReactNode;
  children: ReactNode;
  submit: (values: FormData, signal: AbortSignal) => Promise<void>;
  submitLabel: string;
  back?: () => void;
  backLabel?: string;
}) {
  const { busy, error, run } = useAbortableForm(submit);
  return (
    <>
      <div className="mb-[.85rem] grid size-[2.2rem] place-items-center rounded-[.55rem] border border-ui-line tv-surface-panel text-ui-accent">
        {icon}
      </div>
      <p className="block text-[.61rem] font-bold tracking-[.2em] text-ui-accent uppercase">
        {label}
      </p>
      <h2 className="mt-1 mb-[.66rem] text-[clamp(1.5rem,2.4vw,2.35rem)] leading-[1.13] font-semibold tracking-[-.048em]">
        {title}
      </h2>
      <form
        className="grid gap-[.54rem] [&_label]:mt-1 [&_label]:text-[.76rem] [&_label]:font-semibold"
        onSubmit={(event) => void run(event)}
      >
        {children}
        {error && (
          <p className="text-[.77rem] text-brand-danger" role="alert">
            {error}
          </p>
        )}
        <Button
          className="mt-2 justify-between!"
          type="submit"
          data-focus="submit"
          aria-disabled={busy}
        >
          {busy ? "Un momento…" : submitLabel}
          <ArrowRight size={20} />
        </Button>
        {back && (
          <Button
            type="button"
            variant="quiet"
            className="justify-self-start"
            data-focus="back"
            onClick={back}
          >
            <ArrowLeft size={19} />
            {backLabel}
          </Button>
        )}
      </form>
    </>
  );
}
