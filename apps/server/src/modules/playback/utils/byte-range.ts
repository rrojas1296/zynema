export function parseRange(header: string, size: number): { start: number; end: number } | null {
  const [, first, last] = header.match(/^bytes=(\d{0,16})-(\d{0,16})$/) ?? [];
  if (first === undefined || last === undefined || (!first && !last) || size < 1) return null;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(size - 1, Number(last)) : size - 1;
  if (
    (!first && Number(last) === 0) ||
    !Number.isSafeInteger(start) ||
    start >= size ||
    end < start
  )
    return null;
  return { start, end };
}
