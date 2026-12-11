export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex shrink-0 items-center">
      <img
        src="/logo.webp"
        alt="Zynema"
        width={648}
        height={216}
        className={
          compact
            ? "h-11 w-33 object-contain sm:h-12 sm:w-36 md:hidden"
            : "h-11 w-33 object-contain sm:h-12 sm:w-36"
        }
      />
      {compact ? (
        <img
          src="/app-icon.png"
          alt="Zynema"
          width={256}
          height={256}
          className="hidden size-9 object-contain md:block"
        />
      ) : null}
    </span>
  );
}
