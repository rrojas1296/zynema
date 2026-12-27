import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import {
  androidBillingAllowed,
  registrationAllowed,
  contentAllowed,
  evidenceValid,
  paymentFormReady,
  draftKey,
  parseDraft,
  paymentPayload,
  imageMime,
  bytesToBase64,
  MAX_EVIDENCE_BYTES,
} from "../src/features/billing/payment-utils.ts";
import { settingsSchema, subscriptionSchema } from "../src/features/billing/types.ts";

const settings = { enabled: true, androidEnabled: true, registrationEnabled: true };
test("Android registration and external payments are separately opt-in and never exposed on iOS", () => {
  for (const platform of ["ios", "web", "windows"]) {
    assert.equal(androidBillingAllowed(platform, settings), false);
    assert.equal(registrationAllowed(platform, settings), false);
  }
  assert.equal(androidBillingAllowed("android"), false);
  for (const key of ["enabled", "androidEnabled"])
    assert.equal(androidBillingAllowed("android", { ...settings, [key]: false }), false);
  assert.equal(androidBillingAllowed("android", settings), true);
  assert.equal(registrationAllowed("android", { ...settings, registrationEnabled: false }), false);
  assert.equal(registrationAllowed("android", settings), true);
});
test("pending/expired accounts cannot access content; unlimited accepts nullable days", () => {
  for (const status of ["pending", "expired"]) assert.equal(contentAllowed({ status }), false);
  assert.equal(contentAllowed(undefined), false);
  assert.equal(contentAllowed({ status: "active" }, true), false);
  assert.equal(contentAllowed({ status: "unlimited" }), true);
  assert.equal(
    subscriptionSchema.parse({
      status: "unlimited",
      expiresAt: null,
      daysRemaining: null,
      serverNow: "2030-01-01T00:00:00Z",
    }).daysRemaining,
    null,
  );
});
test("payment settings retain per-method recipients and leading zeros in bank accounts", () => {
  const destinations = [
    { method: "YAPE", holder: "Fixture Yape", phone: "900000001" },
    { method: "PLIN", holder: "Fixture Plin", phone: "900000002" },
    {
      method: "TRANSFER",
      holder: "Fixture Bank",
      bank: "Fixture",
      account: "00000000000000000001",
    },
  ];
  const parsed = settingsSchema.parse({
    ...settings,
    destinations,
    methods: ["YAPE", "PLIN", "TRANSFER"],
    plans: [],
  });
  assert.deepEqual(parsed.destinations, destinations);
  assert.equal(parsed.instructions, "");
  assert.deepEqual(settingsSchema.parse({ ...settings, methods: [], plans: [] }).destinations, []);
  assert.equal(
    settingsSchema.safeParse({
      ...settings,
      methods: [],
      plans: [],
      destinations: [{ method: "CARD" }],
    }).success,
    false,
  );
});
test("local evidence validates size, MIME and URI without accepting remote URLs", () => {
  const file = {
    uri: "file:///cache/payment.png",
    mimeType: "image/png",
    fileSize: MAX_EVIDENCE_BYTES,
  };
  assert.equal(evidenceValid(file), true);
  assert.equal(evidenceValid({ ...file, uri: "content://picker/123" }), true);
  for (const value of [
    { fileSize: 0 },
    { fileSize: MAX_EVIDENCE_BYTES + 1 },
    { fileSize: NaN },
    { mimeType: "image/heic" },
    { uri: "https://example.test/p.png" },
  ])
    assert.equal(evidenceValid({ ...file, ...value }), false);
});
const draft = {
  version: 1,
  operationId: "00000000-0000-4000-8000-000000000001",
  planId: "monthly",
  method: "YAPE",
  reference: " OP-123 ",
  paidAt: "2030-01-01T08:30:00-05:00",
  notes: " details ",
  evidence: { uri: "file:///cache/payment.png", mimeType: "image/png", fileSize: 123 },
};
test("account/server-scoped drafts restore retry identity but never restore credentials", () => {
  const restored = parseDraft(
    JSON.stringify({ ...draft, accessToken: "secret", password: "secret" }),
  );
  assert.deepEqual(restored, draft);
  assert.equal(parseDraft(JSON.stringify(draft)).operationId, restored.operationId);
  assert.equal(restored.accessToken, undefined);
  assert.notEqual(
    draftKey("a", "https://one.test", "user"),
    draftKey("a", "https://two.test", "user"),
  );
  assert.notEqual(
    draftKey("a", "https://one.test", "user"),
    draftKey("a", "https://one.test", "other"),
  );
  for (const value of [
    null,
    "{",
    "x".repeat(20001),
    JSON.stringify({ ...draft, paidAt: "invalid" }),
    JSON.stringify({ ...draft, operationId: "invalid" }),
  ])
    assert.equal(parseDraft(value), null);
  assert.equal(
    parseDraft(
      JSON.stringify({ ...draft, evidence: { ...draft.evidence, mimeType: "image/heic" } }),
    ).evidence,
    null,
  );
});
test("payment button requires every field, including explicit selections and a nonblank operation number", () => {
  const configuration = {
    ...settings,
    plans: [{ id: "monthly", enabled: true }],
    methods: ["YAPE"],
    destinations: [{ method: "YAPE" }],
  };
  for (let mask = 0; mask < 16; mask++) {
    const candidate = {
      ...draft,
      planId: mask & 1 ? draft.planId : "",
      method: mask & 2 ? draft.method : "",
      reference: mask & 4 ? draft.reference : "",
      evidence: mask & 8 ? draft.evidence : null,
    };
    assert.equal(paymentFormReady(candidate, configuration), mask === 15, `fields mask ${mask}`);
  }
  for (const reference of [" ", "\t\n", "x".repeat(201)])
    assert.equal(paymentFormReady({ ...draft, reference }, configuration), false);
  for (const patch of [
    { methods: [] },
    { destinations: [] },
    { plans: [] },
    { plans: [{ id: "monthly", enabled: false }] },
  ])
    assert.equal(paymentFormReady(draft, { ...configuration, ...patch }), false);
  assert.equal(paymentFormReady({ ...draft, notes: "", reference: " 0 " }, configuration), true);
  for (const patch of [{ planId: "" }, { method: "" }, { reference: " " }, { evidence: null }])
    assert.throws(() => paymentPayload({ ...draft, ...patch }));
  const empty = { ...draft, planId: "", method: "", reference: "", evidence: null };
  assert.deepEqual(parseDraft(JSON.stringify(empty)), empty);
  assert.equal(parseDraft(JSON.stringify({ ...empty, method: [] })), null);
});

test("submission requires evidence, preserves operation ID and leaves timestamps to the server", () => {
  assert.deepEqual(paymentPayload(draft), {
    operationId: draft.operationId,
    planId: "monthly",
    method: "YAPE",
    reference: "OP-123",
    notes: "details",
    channel: "ANDROID",
  });
  assert.throws(() => paymentPayload({ ...draft, reference: " " }));
  assert.deepEqual(paymentPayload({ ...draft, paidAt: "invalid" }), paymentPayload(draft));
  assert.throws(() => paymentPayload({ ...draft, evidence: null }));
  assert.throws(() => paymentPayload({ ...draft, evidence: { ...draft.evidence, fileSize: 0 } }));
});
test("private binary evidence conversion preserves bytes and rejects unsupported formats", () => {
  for (const size of [0, 1, 2, 3, 256, 8192]) {
    const bytes = Uint8Array.from({ length: size }, (_, i) => i % 256);
    assert.equal(bytesToBase64(bytes), Buffer.from(bytes).toString("base64"));
  }
  assert.equal(imageMime(Uint8Array.from([255, 216, 255])), "image/jpeg");
  assert.equal(imageMime(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])), "image/png");
  assert.equal(imageMime(Buffer.from("RIFFxxxxWEBP")), "image/webp");
  assert.equal(imageMime(Buffer.from("<html>")), null);
});
// Isolate store dependencies while running the actual access-policy implementation.
const accessSource = readFileSync(
  new URL("../src/features/billing/access.ts", import.meta.url),
  "utf8",
);
const code = stripTypeScriptTypes(accessSource).replace(/^import .*;\n/gm, "");
const fixture = {
  auth: {
    status: "authenticated",
    account: { id: "user", mustChangePassword: false },
    revision: 7,
  },
  server: { id: "server", url: "https://one.test" },
  query: undefined,
  key: undefined,
};
globalThis.__billingAccess = {
  queryClient: {
    getQueryState: (key) => {
      fixture.key = key;
      return fixture.query;
    },
  },
  useAuthStore: { getState: () => fixture.auth },
  useServerStore: { getState: () => ({ activeServer: fixture.server }) },
  contentAllowed,
};
const access = await import(
  `data:text/javascript,${encodeURIComponent(`const {queryClient,useAuthStore,useServerStore,contentAllowed}=globalThis.__billingAccess;\n${code}`)}`
);
delete globalThis.__billingAccess;
test("content requests fail closed on initial loading, expiry, stale status and account boundaries", () => {
  const data = {
    status: "active",
    serverNow: "2030-01-01T00:00:00Z",
    expiresAt: "2030-01-01T00:01:00Z",
    daysRemaining: 1,
  };
  assert.equal(access.hasSubscriptionAccess(), false);
  fixture.query = { status: "success", data, dataUpdatedAt: Date.now() };
  assert.equal(access.hasSubscriptionAccess(), true);
  assert.deepEqual(fixture.key, [
    "billing",
    "server",
    "https://one.test",
    "user",
    7,
    "subscription",
  ]);
  fixture.query.dataUpdatedAt -= 120_000;
  assert.equal(access.hasSubscriptionAccess(), false);
  fixture.query = { status: "error", data: { status: "unlimited" }, dataUpdatedAt: Date.now() };
  assert.equal(access.hasSubscriptionAccess(), false);
  fixture.query.status = "success";
  assert.equal(access.hasSubscriptionAccess(), true);
  fixture.auth.account.mustChangePassword = true;
  assert.equal(access.hasSubscriptionAccess(), false);
  for (const path of [
    "/catalog",
    "/profiles",
    "/playback",
    "/billing-other",
    "/account/preferences",
    "/account/devices",
    "/account/sessions",
    "/account/subscription/other",
  ])
    assert.equal(access.isContentPath(path), true);
  for (const path of [
    "/account/subscription",
    "/account/subscription?refresh=true",
    "/billing/requests",
    "/auth/logout",
    "/auth/refresh",
  ])
    assert.equal(access.isContentPath(path), false);
});
