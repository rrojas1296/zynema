import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { generateUserPassword } from "../src/features/admin/utils/generate-user-password.ts";

test("generated passwords use 16 alphanumeric characters and include every requested group", () => {
  const passwords = new Set();
  for (let i = 0; i < 1000; i++) {
    const password = generateUserPassword();
    assert.match(password, /^[A-Za-z0-9]{16}$/);
    assert.match(password, /[A-Z]/);
    assert.match(password, /[a-z]/);
    assert.match(password, /[0-9]/);
    passwords.add(password);
  }
  assert.equal(passwords.size, 1000);
});

test("generator uses the platform secure random source and discards out-of-range bytes", (t) => {
  let calls = 0;
  t.mock.method(globalThis.crypto, "getRandomValues", (bytes) => {
    calls++;
    for (let i = 0; i < bytes.length; i++) bytes[i] = calls === 1 ? 255 : [0, 26, 52][i % 3];
    return bytes;
  });
  assert.equal(generateUserPassword(), "Aa0Aa0Aa0Aa0Aa0A");
  assert.equal(calls, 2);
});

test("generator help and action are available in every supported web locale", () => {
  for (const locale of ["es", "en", "pt"]) {
    const { users } = JSON.parse(
      readFileSync(new URL(`../src/locales/${locale}.json`, import.meta.url), "utf8"),
    );
    assert.ok(users.generatePassword.length > 0);
    assert.ok(users.generatePasswordHelp.includes("16"));
  }
});
