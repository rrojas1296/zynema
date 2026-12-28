export const subscriptionPath = "/account/subscription";

export type Subscription =
  | { status: "unlimited"; serverNow: string; expiresAt: null; daysRemaining: null }
  | { status: "active" | "expired"; serverNow: string; expiresAt: string; daysRemaining: number }
  | { status: "pending"; serverNow: string; expiresAt: string | null; daysRemaining: 0 };

const dayMs = 86_400_000;
const validDate = (value: unknown): value is string =>
  typeof value === "string" && Number.isFinite(Date.parse(value));

export function parseSubscription(input: unknown): Subscription {
  const value = input as Partial<Subscription> | null;
  if (!value || !validDate(value.serverNow)) throw new Error("INVALID_SUBSCRIPTION");
  const { status, serverNow, expiresAt, daysRemaining } = value;
  if (status === "unlimited" && expiresAt === null && daysRemaining === null)
    return { status, serverNow, expiresAt, daysRemaining };
  if (status === "pending" && (expiresAt === null || validDate(expiresAt)) && daysRemaining === 0)
    return { status, serverNow, expiresAt, daysRemaining };
  if (validDate(expiresAt)) {
    const remaining = Date.parse(expiresAt) - Date.parse(serverNow);
    if (status === "expired" && remaining <= 0 && daysRemaining === 0)
      return { status, serverNow, expiresAt, daysRemaining };
    if (status === "active" && remaining > 0 && daysRemaining === Math.ceil(remaining / dayMs))
      return { status, serverNow, expiresAt, daysRemaining };
  }
  throw new Error("INVALID_SUBSCRIPTION");
}

export function hasSubscriptionAccess(value?: Subscription) {
  return value?.status === "active" || value?.status === "unlimited";
}

// Advance from server time using elapsed time, not the clock configured on the TV.
export function advanceSubscription(value: Subscription, elapsedMs: number): Subscription {
  if (value.status !== "active") return value;
  const remaining =
    Date.parse(value.expiresAt) - Date.parse(value.serverNow) - Math.max(0, elapsedMs);
  const daysRemaining = Math.max(0, Math.ceil(remaining / dayMs));
  return daysRemaining === value.daysRemaining
    ? value
    : { ...value, daysRemaining, status: daysRemaining === 0 ? "expired" : "active" };
}

export function nextSubscriptionUpdate(value: Subscription, elapsedMs: number) {
  const current = advanceSubscription(value, elapsedMs);
  if (current.status !== "active") return undefined;
  const remaining =
    Date.parse(current.expiresAt) - Date.parse(current.serverNow) - Math.max(0, elapsedMs);
  return Math.ceil(remaining - (current.daysRemaining - 1) * dayMs);
}
