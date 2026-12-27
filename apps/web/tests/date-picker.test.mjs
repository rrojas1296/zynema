import assert from "node:assert/strict";
import { test } from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { calendarDate, calendarDateValue } from "../src/components/shared/date-picker-utils.ts";
import {
  datePickerEs,
  datePickerEn,
  datePickerPt,
} from "../src/components/shared/date-picker-i18n.ts";
import { subscriptionUpdate } from "../src/features/account/utils/subscription.ts";

test("civil calendar dates round-trip without UTC drift across timezones and DST", () => {
  const original = process.env.TZ;
  try {
    for (const timezone of [
      "UTC",
      "America/Lima",
      "America/New_York",
      "Asia/Tokyo",
      "Pacific/Kiritimati",
    ]) {
      process.env.TZ = timezone;
      for (const value of ["2028-02-29", "2031-02-28", "2026-03-08", "2026-11-01", "0099-01-01"]) {
        const date = calendarDate(value);
        assert.ok(date, `${timezone}: ${value}`);
        assert.equal(calendarDateValue(date), value, timezone);
        assert.equal(
          subscriptionUpdate("date", 1, calendarDateValue(date)).expiresAt,
          `${value}T23:59:59.999Z`,
        );
      }
    }
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
});

test("invalid or incomplete dates never silently roll into a different month", () => {
  for (const value of [
    "",
    "2027-02-29",
    "2030-04-31",
    "2030-13-01",
    "2030-00-10",
    "2030-01-00",
    "0000-01-01",
    "2030-1-01",
    "2030-01-01T00:00",
    "not-a-date",
  ]) {
    assert.equal(calendarDate(value), undefined, value);
  }
});

test("calendar, navigation and time controls are translated in all supported locales", () => {
  for (const locale of [datePickerEs, datePickerEn, datePickerPt]) {
    assert.deepEqual(Object.keys(locale).sort(), Object.keys(datePickerEs).sort());
    for (const value of Object.values(locale)) assert.ok(value.trim());
  }
});

test("web forms no longer contain native HTML date or datetime pickers", () => {
  const root = new URL("../src/", import.meta.url);
  for (const path of readdirSync(root, { recursive: true }).filter((path) =>
    path.endsWith(".tsx"),
  )) {
    assert.doesNotMatch(
      readFileSync(new URL(path, root), "utf8"),
      /type\s*=\s*["'](?:date|datetime-local|month|week)["']/,
      path,
    );
  }
});
