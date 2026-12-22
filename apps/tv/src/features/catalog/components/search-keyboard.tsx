import { Delete, Space } from "lucide-react";
import { useState } from "react";
import { useCopy, useLocales } from "@/features/settings/hooks/use-locales";

const keyClass =
  "flex min-h-[2.2rem] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-ui-line tv-surface-panel px-1.5 text-[.85rem] font-semibold text-ui-ink hover:border-ui-focus hover:tv-surface-selected focus:border-ui-focus focus:tv-surface-selected aria-disabled:opacity-45 motion-safe:transition-colors";

const letters = ["ABCDEF", "GHIJKL", "MNÑOPQ", "RSTUVW", "XYZ.-'"];
const symbols = ["123456", "7890&+", "ÁÉÍÓÚÜ", "¡!¿?:;", "@#/()_"];

export function SearchKeyboard({
  onKey,
  onSpace,
  onDelete,
  onClear,
  hasText,
}: {
  onKey: (key: string) => void;
  onSpace: () => void;
  onDelete: () => void;
  onClear: () => void;
  hasText: boolean;
}) {
  const t = useCopy();
  const { locale } = useLocales();
  const [mode, setMode] = useState<"letters" | "symbols">("letters");
  const [active, setActive] = useState(0);
  const rows =
    mode === "letters"
      ? letters
      : locale === "pt"
        ? ["123456", "7890&+", "ÁÉÍÓÚÇ", "ÃÕÂÊÔ?", "@#/()_"]
        : symbols;
  return (
    <>
      <div
        role="grid"
        aria-label={
          mode === "letters"
            ? t("Teclado de letras", "Letter keyboard", "Teclado de letras")
            : t(
                "Teclado de números y símbolos",
                "Number and symbol keyboard",
                "Teclado de números e símbolos",
              )
        }
        className="grid gap-1.5"
      >
        {rows.map((row, rowIndex) => (
          <div key={rowIndex} role="row" className="grid grid-cols-6 gap-1.5">
            {Array.from(row).map((key, column) => {
              const index = rowIndex * 6 + column;
              return (
                <div key={index} role="gridcell" className="min-w-0">
                  <button
                    type="button"
                    tabIndex={active === index ? 0 : -1}
                    data-focus={`search-key:${index}`}
                    className={keyClass}
                    onFocus={() => setActive(index)}
                    onClick={() => onKey(key)}
                  >
                    {key}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div
        className="mt-2 grid grid-cols-6 gap-1.5"
        aria-label={t("Controles del teclado", "Keyboard controls", "Controles do teclado")}
        role="group"
      >
        <button
          type="button"
          className={keyClass}
          data-focus="search-mode"
          aria-label={
            mode === "letters"
              ? t(
                  "Mostrar números y símbolos",
                  "Show numbers and symbols",
                  "Mostrar números e símbolos",
                )
              : t("Mostrar letras", "Show letters", "Mostrar letras")
          }
          onClick={() => setMode(mode === "letters" ? "symbols" : "letters")}
        >
          {mode === "letters" ? "123" : "ABC"}
        </button>
        <button
          type="button"
          className={`${keyClass} col-span-2 text-xs`}
          data-focus="search-space"
          onClick={onSpace}
        >
          <Space size={17} className="shrink-0" aria-hidden="true" />{" "}
          {t("Espacio", "Space", "Espaço")}
        </button>
        <button
          type="button"
          className={keyClass}
          data-focus="search-delete"
          aria-label={t(
            "Borrar último carácter",
            "Delete last character",
            "Apagar último caractere",
          )}
          aria-disabled={!hasText}
          onClick={() => {
            if (hasText) onDelete();
          }}
        >
          <Delete size={20} className="shrink-0" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`${keyClass} col-span-2 text-xs`}
          data-focus="search-clear"
          aria-disabled={!hasText}
          onClick={() => {
            if (hasText) onClear();
          }}
        >
          {t("Limpiar", "Clear", "Limpar")}
        </button>
      </div>
    </>
  );
}
