import mark from "@/assets/brand/zynema-mark.svg";
import wordmark from "@/assets/brand/zynema-wordmark.svg";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <img
      className={compact ? "block size-6 shrink-0" : "block h-auto w-[8.1rem] max-w-[85%]"}
      src={compact ? mark : wordmark}
      alt={compact ? "" : "Zynema"}
      width={compact ? 96 : 204}
      height={compact ? 96 : 64}
    />
  );
}
