const dayMs = 86_400_000;

/** Calendar months in UTC, clamping month-end while preserving the time of day. */
export function addSubscriptionMonths(base: Date, months: number): Date {
  const result = new Date(base);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

export function renewalExpiration(current: Date | null, months: number, now = new Date()): Date {
  return addSubscriptionMonths(current && current > now ? current : now, months);
}

export function subscriptionStatus(
  expiresAt: Date | null,
  now = new Date(),
  activationPending = false,
) {
  if (activationPending) return { expiresAt, serverNow: now, daysRemaining: 0, status: "pending" };
  const remainingMs = expiresAt ? Math.max(0, expiresAt.getTime() - now.getTime()) : null;
  return {
    expiresAt,
    serverNow: now,
    daysRemaining: remainingMs === null ? null : Math.ceil(remainingMs / dayMs),
    status: remainingMs === null ? "unlimited" : remainingMs === 0 ? "expired" : "active",
  };
}
