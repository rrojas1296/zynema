import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  previewSubscription,
  remainingSubscription,
  subscriptionUpdate,
} from "../src/features/account/utils/subscription.ts";
import { renewalExpiration } from "../../server/src/modules/users/utils/subscription.ts";

const now = new Date("2028-01-31T12:00:00Z");

test("admin payload distinguishes keeping, extending, manual date and unlimited", () => {
  assert.deepEqual(subscriptionUpdate("keep", 1, ""), {});
  assert.deepEqual(subscriptionUpdate("months", 3, ""), { subscriptionMonths: 3 });
  assert.deepEqual(subscriptionUpdate("unlimited", 1, ""), { expiresAt: null });
  assert.deepEqual(subscriptionUpdate("date", 1, "2028-02-29"), {
    expiresAt: "2028-02-29T23:59:59.999Z",
  });
});

test("preview matches server for leap/month-end cases, expired, unlimited and future accounts", () => {
  for (const base of [now, new Date("2027-01-31"), new Date("2028-12-31")]) {
    for (const current of [null, "2020-01-01T00:00:00Z", "2030-01-31T12:00:00Z"]) {
      for (const months of [1, 2, 12, 120]) {
        assert.equal(
          previewSubscription(current, months, base),
          renewalExpiration(current ? new Date(current) : null, months, base).toISOString(),
        );
      }
    }
  }
  for (const months of [0, -1, 121, NaN, 1.5])
    assert.equal(previewSubscription(null, months, now), null);
});

test("remaining time handles warning boundary, sub-day, exact expiry and unlimited", () => {
  const status = (delta) => remainingSubscription(new Date(+now + delta).toISOString(), +now);
  assert.equal(status(7 * 86400000).daysRemaining, 7);
  assert.equal(status(7 * 86400000 + 1).daysRemaining, 8);
  assert.equal(status(1).lessThanDay, true);
  assert.equal(status(86400000).lessThanDay, false);
  assert.equal(status(0).status, "expired");
  assert.equal(status(-1).daysRemaining, 0);
  assert.equal(remainingSubscription(null).status, "unlimited");
});

test("subscription copy is complete across all supported locales", () => {
  const locales = ["es", "en", "pt"].map((locale) =>
    JSON.parse(readFileSync(new URL(`../src/locales/${locale}.json`, import.meta.url), "utf8")),
  );
  for (const locale of locales) {
    assert.deepEqual(
      Object.keys(locale.subscription).sort(),
      Object.keys(locales[0].subscription).sort(),
    );
    assert.ok(locale.errors.SUBSCRIPTION_EXPIRED);
    for (const value of Object.values(locale.subscription)) assert.ok(value.length);
  }
});
