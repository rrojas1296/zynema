const hour = 60 * 60;
export const minimumSourceLifetime = 2 * hour;
export const maximumSourceLifetime = 10 * hour;

/** Twice the inspected duration, bounded to allow pauses without permanent links. */
export function sourceLifetime(inspection: unknown): number {
  const duration =
    inspection && typeof inspection === "object" && "duration" in inspection
      ? inspection.duration
      : undefined;
  if (typeof duration !== "number" || !Number.isFinite(duration) || duration <= 0)
    return minimumSourceLifetime;
  return Math.min(maximumSourceLifetime, Math.max(minimumSourceLifetime, Math.ceil(duration * 2)));
}
