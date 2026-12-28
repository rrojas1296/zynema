import { deepEqual, equal, throws } from "node:assert/strict";
import { test } from "node:test";
import {
  advanceSubscription,
  hasSubscriptionAccess,
  nextSubscriptionUpdate,
  parseSubscription,
} from "../src/features/subscription/subscription.ts";

const day = 86_400_000;
const serverNow = "2026-12-28T12:00:00.000Z";
const expiresAt = "2026-12-29T12:00:01.000Z";
const active = { status: "active", serverNow, expiresAt, daysRemaining: 2 };

test("only verified active or unlimited subscriptions allow content", () => {
  equal(hasSubscriptionAccess(undefined), false);
  equal(hasSubscriptionAccess(parseSubscription(active)), true);
  equal(
    hasSubscriptionAccess(
      parseSubscription({ status: "unlimited", serverNow, expiresAt: null, daysRemaining: null }),
    ),
    true,
  );
  equal(
    hasSubscriptionAccess(
      parseSubscription({ status: "pending", serverNow, expiresAt: null, daysRemaining: 0 }),
    ),
    false,
  );
  equal(
    hasSubscriptionAccess(
      parseSubscription({ status: "expired", serverNow, expiresAt: serverNow, daysRemaining: 0 }),
    ),
    false,
  );
  throws(() => parseSubscription({ ...active, expiresAt: serverNow }), /INVALID_SUBSCRIPTION/);
  throws(() => parseSubscription({ ...active, serverNow: "invalid" }), /INVALID_SUBSCRIPTION/);
  throws(() => parseSubscription({ ...active, daysRemaining: null }), /INVALID_SUBSCRIPTION/);
});

test("days and expiration advance from the server timestamp without using TV wall time", () => {
  equal(nextSubscriptionUpdate(active, 0), 1000);
  deepEqual(advanceSubscription(active, 999), active);
  deepEqual(advanceSubscription(active, 1000), { ...active, daysRemaining: 1 });
  equal(nextSubscriptionUpdate(active, 1000), day);
  equal(hasSubscriptionAccess(advanceSubscription(active, day + 999)), true);
  deepEqual(advanceSubscription(active, day + 1000), {
    ...active,
    status: "expired",
    daysRemaining: 0,
  });
  equal(nextSubscriptionUpdate(active, day + 1000), undefined);
});
