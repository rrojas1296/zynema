import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("user forms and API types expose only the configurable profile and device limits", () => {
  const form = read("../src/features/admin/pages/admin-user-form-page.tsx");
  assert.doesNotMatch(form, /maxStreams/);
  assert.doesNotMatch(read("../src/features/admin/services/admin-services.ts"), /maxStreams/);
  assert.match(form, /\["maxProfiles", "maxDevices"\] as const/);
  for (const locale of ["es", "en", "pt"]) {
    const copy = JSON.parse(read(`../src/locales/${locale}.json`));
    assert.equal("maxStreams" in copy.users, false);
    assert.ok(copy.adminUi.userLimitsDescription.length > 0);
    assert.doesNotMatch(copy.adminUi.userLimitsDescription, /independ/);
  }
});
