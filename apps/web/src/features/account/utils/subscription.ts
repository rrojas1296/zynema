export type SubscriptionMode = "keep" | "months" | "date" | "unlimited";

export function subscriptionUpdate(mode: SubscriptionMode, months: number, expiration: string) {
  switch (mode) {
    case "keep":
      return {};
    case "months":
      return { subscriptionMonths: months };
    case "unlimited":
      return { expiresAt: null };
    case "date":
      return { expiresAt: new Date(`${expiration}T23:59:59.999Z`).toISOString() };
  }
}

/** Preview only. The server calculates and persists the authoritative expiration. */
export function previewSubscription(
  current: string | null | undefined,
  months: number,
  now = new Date(),
) {
  if (!Number.isInteger(months) || months < 1 || months > 120) return null;
  const existing = current ? new Date(current) : null;
  const base = existing && existing > now ? existing : now;
  const result = new Date(base);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const last = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(day, last));
  return result.toISOString();
}

export function remainingSubscription(expiresAt: string | null | undefined, now = Date.now()) {
  if (!expiresAt) return { status: "unlimited" as const, daysRemaining: null, lessThanDay: false };
  const ms = Math.max(0, new Date(expiresAt).getTime() - now);
  return {
    status: ms === 0 ? ("expired" as const) : ("active" as const),
    daysRemaining: Math.ceil(ms / 86_400_000),
    lessThanDay: ms > 0 && ms < 86_400_000,
  };
}
