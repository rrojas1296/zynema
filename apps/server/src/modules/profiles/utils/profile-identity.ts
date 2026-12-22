import { randomUUID } from "node:crypto";

// Persist actual stops, not an index into a client-specific or mutable palette.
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

export function avatarGradientForId(id: string): string[] {
  // Cosmetic legacy assignment, matching existing web/Android avatars.
  let hash = 0;
  for (const character of id) hash = (Math.imul(hash, 31) + character.codePointAt(0)!) >>> 0;
  return [...gradients[hash % gradients.length]!];
}

export function profileIdentity(input: { name: string; avatar?: string | null }) {
  const id = randomUUID();
  return { ...input, id, avatarGradient: avatarGradientForId(id) };
}
