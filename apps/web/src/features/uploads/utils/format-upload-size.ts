export function formatUploadSize(bytes: number, language: string) {
  const [scale, unit] = bytes >= 1_000_000_000 ? [1_000_000_000, "gigabyte"]
    : bytes >= 1_000_000 ? [1_000_000, "megabyte"]
    : bytes >= 1_000 ? [1_000, "kilobyte"] : [1, "byte"];
  return new Intl.NumberFormat(language, { style: "unit", unit, maximumFractionDigits: 1 })
    .format(bytes / scale);
}
