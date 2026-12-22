// Legacy-only fallback for an old server/cache. Saved DB colors always win.
const gradients = [
  ["#312e81", "#6d28d9", "#a21caf"],
  ["#0c4a6e", "#1d4ed8", "#4338ca"],
  ["#134e4a", "#0f766e", "#155e75"],
  ["#7c2d12", "#9a3412", "#9f1239"],
  ["#831843", "#9f1239", "#86198f"],
  ["#14532d", "#166534", "#3f6212"],
  ["#4c1d95", "#7e22ce", "#3730a3"],
  ["#1e3a8a", "#0369a1", "#115e59"],
] as const;

export function profileGradient(
  id: string,
  saved?: readonly string[] | null,
): readonly [string, string, string] {
  if (
    Array.isArray(saved) &&
    saved.length === 3 &&
    saved.every((color) => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color))
  )
    return [saved[0]!, saved[1]!, saved[2]!];
  let hash = 0;
  for (const character of id) hash = (Math.imul(hash, 31) + character.codePointAt(0)!) >>> 0;
  return gradients[hash % gradients.length]!;
}
