import assert from "node:assert/strict";
import { test } from "node:test";
import {
  normalizeServerUrl,
  serverUrlSchema,
} from "../src/features/connection/utils/server-url.ts";

const addresses = [
  ["media.example.com", "https://media.example.com"],
  [" media.example.com/api/ ", "https://media.example.com"],
  ["media.example.com:8443", "https://media.example.com:8443"],
  ["//media.example.com", "https://media.example.com"],
  ["localhost:8000", "http://localhost:8000"],
  ["nas:8000", "http://nas:8000"],
  ["zynema.local:8000/api", "http://zynema.local:8000"],
  ["127.0.0.1:8000", "http://127.0.0.1:8000"],
  ["192.168.1.20:8000", "http://192.168.1.20:8000"],
  ["10.0.0.20:8000", "http://10.0.0.20:8000"],
  ["172.16.0.20:8000", "http://172.16.0.20:8000"],
  ["172.31.0.20:8000", "http://172.31.0.20:8000"],
  ["172.32.0.20:8000", "https://172.32.0.20:8000"],
  ["[::1]:8000", "http://[::1]:8000"],
  ["[fd12::1]:8000", "http://[fd12::1]:8000"],
  ["https://localhost:8000", "https://localhost:8000"],
  ["http://media.example.com/api", "http://media.example.com"],
];

test("accepts bare addresses and preserves explicit protocols", () => {
  const previous = globalThis.location;
  globalThis.location = { protocol: "http:" };
  try {
    for (const [input, expected] of addresses) {
      assert.equal(normalizeServerUrl(input), expected, input);
      // The form resolver's transformed output must also be safe to normalize again.
      assert.equal(normalizeServerUrl(serverUrlSchema.parse(input)), expected, input);
    }
  } finally {
    globalThis.location = previous;
  }
});

test("rejects malformed addresses and unsupported URL components", () => {
  for (const input of [
    "",
    "not a hostname",
    "https://",
    "ftp://media.example.com",
    "javascript:alert(1)",
    "media.example.com:invalid",
    "user:password@media.example.com",
    "https://user:password@media.example.com",
    "media.example.com/private",
    "media.example.com?token=secret",
    "media.example.com#fragment",
    "a".repeat(2049),
  ]) {
    assert.equal(serverUrlSchema.safeParse(input).success, false, input);
    assert.throws(() => normalizeServerUrl(input), /INVALID_URL/, input);
  }
});

test("preserves mixed-content protection on HTTPS clients", () => {
  const previous = globalThis.location;
  globalThis.location = { protocol: "https:" };
  try {
    assert.throws(() => normalizeServerUrl("192.168.1.20:8000"), /MIXED_CONTENT/);
    assert.throws(() => normalizeServerUrl("http://media.example.com"), /MIXED_CONTENT/);
    assert.equal(normalizeServerUrl("localhost:8000"), "http://localhost:8000");
    assert.equal(normalizeServerUrl("media.example.com"), "https://media.example.com");
  } finally {
    globalThis.location = previous;
  }
});
