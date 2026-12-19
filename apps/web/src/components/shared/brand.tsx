import { cn } from "@/lib/utils";

export function Brand({
  compact = false,
  small = false,
  decorative = false,
}: {
  compact?: boolean;
  small?: boolean;
  decorative?: boolean;
}) {
  return (
    <span className="inline-flex shrink-0 items-center">
      <img
        src="/zynema-wordmark.svg"
        alt={decorative ? "" : "Zynema"}
        width={204}
        height={64}
        className={cn(
          "object-contain",
          small ? "h-8 w-26" : "h-11 w-35 sm:h-12 sm:w-38",
          compact && "md:hidden",
        )}
      />
      {compact ? (
        <img
          src="/zynema-mark.svg"
          alt={decorative ? "" : "Zynema"}
          width={96}
          height={96}
          className="hidden size-9 object-contain md:block"
        />
      ) : null}
    </span>
  );
}
