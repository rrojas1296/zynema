import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  file: File | null;
  preview: string | null;
  invalid: boolean;
  disabled: boolean;
  onFiles: (files: File[]) => void;
  onRemove: () => void;
}

export function PaymentEvidenceDropzone({
  file,
  preview,
  invalid,
  disabled,
  onFiles,
  onRemove,
}: Props) {
  const { t, i18n } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const description = `payment-evidence-help${invalid ? " payment-evidence-error" : ""}`;
  return (
    <div className="space-y-3">
      <input
        ref={input}
        id="payment-evidence"
        type="file"
        className="sr-only"
        tabIndex={-1}
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled}
        aria-describedby={description}
        aria-required="true"
        aria-invalid={invalid}
        onChange={(event) => {
          onFiles(Array.from(event.currentTarget.files ?? []));
          // The selected File lives in form state; allow selecting the same file again.
          event.currentTarget.value = "";
        }}
      />
      <div
        data-testid="payment-evidence-dropzone"
        onDragEnter={(event) => {
          event.preventDefault();
          if (disabled || !event.dataTransfer.types.includes("Files")) return;
          dragDepth.current += 1;
          setDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = disabled ? "none" : "copy";
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (!dragDepth.current) setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          dragDepth.current = 0;
          setDragging(false);
          if (!disabled) onFiles(Array.from(event.dataTransfer.files));
        }}
      >
        <button
          type="button"
          disabled={disabled}
          aria-label={t(file ? "billing.changeEvidence" : "billing.chooseEvidence")}
          aria-describedby={description}
          aria-invalid={invalid}
          onClick={() => input.current?.click()}
          className={cn(
            "flex min-h-44 w-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-input px-5 py-6 text-center outline-none transition-colors hover:border-ring hover:bg-accent/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none",
            invalid && "border-destructive",
            dragging && !disabled && "border-primary bg-accent",
          )}
        >
          {preview ? (
            <img
              src={preview}
              alt={t("billing.evidenceAlt")}
              className="max-h-48 max-w-full rounded-md object-contain"
            />
          ) : (
            <Upload aria-hidden="true" className="size-7 text-muted-foreground" />
          )}
          <span className="text-sm font-medium">
            {t(
              dragging && !disabled
                ? "billing.dropEvidenceNow"
                : file
                  ? "billing.changeEvidence"
                  : "billing.dropEvidence",
            )}
          </span>
          <span className="text-xs leading-5 text-muted-foreground">
            {t("billing.evidenceFormats")}
          </span>
        </button>
      </div>
      <p role="status" className="break-all text-sm text-muted-foreground">
        {file
          ? `${file.name} · ${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 }).format(Math.max(1, file.size / 1024))} KiB`
          : null}
      </p>
      {file || invalid ? (
        <Button type="button" variant="outline" disabled={disabled} onClick={onRemove}>
          {t(invalid ? "billing.discardEvidence" : "billing.removeEvidence")}
        </Button>
      ) : null}
    </div>
  );
}
