import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { receiptStorageFixture } from "./helpers/receipt-storage.mjs";
import { Reflector } from "@nestjs/core";
import {
  BillingService,
  billingReviewScope,
  billingRequestSelect,
  paymentFingerprint,
} from "../node_modules/.cache/billing-tests/modules/billing/services/billing.service.js";
import { BillingSettingsService } from "../node_modules/.cache/billing-tests/modules/billing/services/billing-settings.service.js";
import { BillingController } from "../node_modules/.cache/billing-tests/modules/billing/controllers/billing.controller.js";
import {
  billingSettingsSchema,
  billingPayloadSchema,
  defaultBillingSettings,
} from "../node_modules/.cache/billing-tests/modules/billing/schemas/billing.schemas.js";
import {
  validateEvidence,
  maxEvidenceBytes,
} from "../node_modules/.cache/billing-tests/modules/billing/utils/evidence.js";
import { activeAccount } from "../node_modules/.cache/billing-tests/modules/auth/utils/session-account.js";
import { subscriptionStatus } from "../node_modules/.cache/billing-tests/modules/users/utils/subscription.js";
import { AuthGuard } from "../node_modules/.cache/billing-tests/modules/auth/guards/auth.guard.js";

export const config = {
  enabled: true,
  registrationEnabled: true,
  androidEnabled: false,
  instructions: "Verifica con el administrador antes de pagar",
  methods: ["YAPE", "PLIN", "TRANSFER"],
  destinations: [
    { method: "YAPE", holder: "Fixture Yape", phone: "900000001" },
    { method: "PLIN", holder: "Fixture Plin", phone: "900000002" },
    {
      method: "TRANSFER",
      holder: "Fixture Bank",
      bank: "Fixture",
      account: "00000000000000000001",
    },
  ],
  plans: [
    { id: "one", name: "Un mes", months: 1, amountCents: 2500, currency: "PEN", enabled: true },
  ],
};
const bytes = await sharp({ create: { width: 2, height: 2, channels: 3, background: "white" } })
  .png()
  .toBuffer();
const evidenceFile = { buffer: bytes, size: bytes.length };
const user = { id: randomUUID(), role: "USER" };
const admin = { id: randomUUID(), role: "ADMIN" };
const payload = () =>
  billingPayloadSchema.parse({
    operationId: randomUUID(),
    planId: "one",
    method: "YAPE",
    reference: "123456",
    channel: "WEB",
  });

test("manual billing, public registration and Android start disabled; configuration validates real periods/prices", async () => {
  assert.deepEqual(
    await new BillingSettingsService({ billingSettings: { findUnique: async () => null } }).get(),
    defaultBillingSettings,
  );
  assert.equal(defaultBillingSettings.enabled, false);
  for (const invalid of [
    { ...config, destinations: [] },
    { ...config, destinations: [config.destinations[0], config.destinations[0]] },
    {
      ...config,
      destinations: [{ ...config.destinations[0], phone: "123" }, ...config.destinations.slice(1)],
    },
    {
      ...config,
      destinations: [{ ...config.destinations[0], holder: "" }, ...config.destinations.slice(1)],
    },
    {
      ...config,
      destinations: [
        ...config.destinations.slice(0, 2),
        { ...config.destinations[2], account: "card-data" },
      ],
    },
    { ...config, methods: [] },
    { ...config, methods: ["YAPE", "YAPE"] },
    { ...config, plans: [config.plans[0], config.plans[0]] },
    { ...config, plans: [{ ...config.plans[0], months: 0 }] },
    { ...config, plans: [{ ...config.plans[0], amountCents: 0 }] },
    { ...config, plans: [{ ...config.plans[0], currency: "USD" }] },
    { ...defaultBillingSettings, registrationEnabled: true },
  ])
    assert.equal(billingSettingsSchema.safeParse(invalid).success, false);
  assert.equal(billingSettingsSchema.safeParse(config).success, true);
  assert.equal(billingSettingsSchema.safeParse({ ...config, instructions: "" }).success, true);
  const legacy = await new BillingSettingsService({
    billingSettings: { findUnique: async () => ({ ...config, destinations: [] }) },
  }).get();
  assert.equal(legacy.enabled, false);
  assert.equal(legacy.registrationEnabled, false);
  assert.equal(legacy.instructions, "");
});

test("payload accepts no user IDs, prices or client-chosen duration; timestamps and operation UUID are validated", () => {
  const value = payload();
  assert.equal(value.paidAt, undefined);
  assert.equal(
    billingPayloadSchema.parse({ ...value, paidAt: "2026-12-24T10:00:00-05:00" }).paidAt,
    "2026-12-24T15:00:00.000Z",
  );
  for (const patch of [
    { userId: "other" },
    { amountCents: 1 },
    { months: 120 },
    { paidAt: "yesterday" },
    { operationId: "abc" },
    { channel: "IOS" },
    { planId: undefined },
    { planId: "" },
    { planId: " " },
    { method: undefined },
    { method: "" },
    { reference: undefined },
    { reference: "" },
    { reference: " \t " },
  ])
    assert.equal(billingPayloadSchema.safeParse({ ...value, ...patch }).success, false);
  assert.equal(paymentFingerprint(value), paymentFingerprint({ ...value, notes: "" }));
  assert.notEqual(
    paymentFingerprint(value),
    paymentFingerprint({ ...value, reference: "changed" }),
  );
});

test("evidence decoder supports historical missing images: PNG/JPEG/WebP pass, corrupt/spoofed/oversize/animated images fail", async () => {
  assert.equal(await validateEvidence(), null);
  for (const format of ["png", "jpeg", "webp"]) {
    const buffer = await sharp({
      create: { width: 2, height: 2, channels: 3, background: "white" },
    })
      .toFormat(format)
      .toBuffer();
    const result = await validateEvidence({ buffer, size: buffer.length });
    assert.equal(result.mime, `image/${format}`);
    assert.deepEqual(Buffer.from(result.bytes), buffer);
    await assert.rejects(
      validateEvidence({ buffer: buffer.subarray(0, 12), size: 12 }),
      /INVALID_EVIDENCE/,
    );
  }
  for (const buffer of [
    Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    Buffer.from("not an image"),
    Buffer.alloc(maxEvidenceBytes + 1),
    Buffer.alloc(0),
  ])
    await assert.rejects(validateEvidence({ buffer, size: buffer.length }), /INVALID_EVIDENCE/);
  const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "white" } })
    .png()
    .toBuffer();
  await assert.rejects(validateEvidence({ buffer: png, size: png.length + 1 }), /INVALID_EVIDENCE/);
});

function fixture(initial = {}) {
  const state = { id: user.id, activationPending: true, expiresAt: null, ...initial };
  const requests = new Map();
  const audit = [];
  const events = [];
  const settings = structuredClone(config);
  const receipts = receiptStorageFixture();
  const selected = (item, select) =>
    item &&
    Object.fromEntries(
      Object.keys(select)
        .filter((key) => select[key])
        .map((key) => [key, item[key] ?? null]),
    );
  const matches = (item, where) =>
    (!where.id || item.id === where.id) &&
    (!where.userId || item.userId === where.userId) &&
    (!where.status || item.status === where.status);
  const tx = {
    $queryRaw: async () => {
      events.push("lock");
      return [];
    },
    user: {
      findFirst: async () => ({ ...state }),
      update: async ({ data }) => {
        events.push("user-write");
        Object.assign(state, data);
        return state;
      },
    },
    billingRequest: {
      findUnique: async ({ where, select }) =>
        selected(
          [...requests.values()].find(
            (r) =>
              r.operationId === where.userId_operationId.operationId &&
              r.userId === where.userId_operationId.userId,
          ),
          select,
        ),
      findFirst: async ({ where, select }) =>
        selected(
          [...requests.values()].find((r) => matches(r, where)),
          select,
        ),
      create: async ({ data, select }) => {
        const r = { id: randomUUID(), status: "PENDING", createdAt: new Date(), ...data };
        requests.set(r.id, r);
        return selected(r, select);
      },
      update: async ({ where, data, select }) => {
        const r = requests.get(where.id);
        Object.assign(r, data);
        return selected(r, select);
      },
    },
    activityLog: {
      create: async ({ data }) => {
        audit.push(data);
        return data;
      },
    },
  };
  const db = {
    ...tx,
    $transaction: async (fn) => {
      const snapshot = new Map(requests);
      try {
        return await fn(tx);
      } catch (error) {
        requests.clear();
        for (const [id, row] of snapshot) requests.set(id, row);
        throw error;
      }
    },
  };
  return {
    state,
    requests,
    audit,
    events,
    settings,
    db,
    receipts,
    service: new BillingService(db, { get: async () => settings }, receipts),
  };
}

test("submission snapshots server prices, has private response and is idempotent even if options are later disabled", async () => {
  const f = fixture();
  const input = payload();
  const before = new Date();
  const created = await f.service.submit(user, input, evidenceFile);
  assert.ok(created.paidAt >= before && created.paidAt <= new Date());
  assert.equal(+created.paidAt, +created.createdAt);
  assert.equal(created.hasEvidence, true);
  assert.equal(created.amountCents, 2500);
  assert.equal(created.months, 1);
  assert.equal(f.state.activationPending, true);
  assert.equal(f.state.expiresAt, null);
  assert.equal("fingerprint" in created, false);
  assert.equal("evidence" in billingRequestSelect, false);
  assert.equal("evidencePublicId" in created, false);
  const stored = f.requests.get(created.id);
  assert.match(stored.evidencePublicId, /^payment-receipts\//);
  assert.equal(stored.evidence, undefined);
  f.settings.enabled = false;
  f.settings.plans[0].amountCents = 9999;
  assert.deepEqual(await f.service.submit(user, input, evidenceFile), created);
  assert.equal(f.audit.length, 1);
  assert.equal(f.receipts.uploadCount, 1);
  await assert.rejects(
    f.service.submit(user, { ...input, reference: "different" }, evidenceFile),
    /BILLING_OPERATION_CONFLICT/,
  );
});

test("receipt failures create no request; database rollback compensates upload without deleting uncertain commits", async () => {
  const failedUpload = fixture();
  failedUpload.receipts.upload = async () => {
    throw new Error("RECEIPT_UPLOAD_FAILED");
  };
  await assert.rejects(
    failedUpload.service.submit(user, payload(), evidenceFile),
    /RECEIPT_UPLOAD_FAILED/,
  );
  assert.equal(failedUpload.requests.size, 0);
  assert.equal(failedUpload.audit.length, 0);
  const rollback = fixture();
  rollback.db.activityLog.create = async () => {
    throw new Error("audit unavailable");
  };
  await assert.rejects(rollback.service.submit(user, payload(), evidenceFile), /audit unavailable/);
  assert.equal(rollback.requests.size, 0);
  assert.equal(rollback.receipts.assets.size, 0);
  assert.equal(rollback.receipts.deleted.length, 1);
  const uncertain = fixture();
  const transaction = uncertain.db.$transaction;
  uncertain.db.$transaction = async (fn) => {
    await transaction(fn);
    throw new Error("commit transport failure");
  };
  await assert.rejects(
    uncertain.service.submit(user, payload(), evidenceFile),
    /commit transport failure/,
  );
  assert.equal(uncertain.requests.size, 1);
  assert.equal(uncertain.receipts.assets.size, 1);
  assert.equal(uncertain.receipts.deleted.length, 0);
});

test("new requests require decoded evidence and ignore legacy client dates without changing historical retries", async () => {
  const f = fixture();
  const input = { ...payload(), paidAt: "1999-01-01T00:00:00.000Z" };
  await assert.rejects(f.service.submit(user, input), /BILLING_EVIDENCE_REQUIRED/);
  assert.equal(f.requests.size, 0);
  assert.equal(f.audit.length, 0);
  const before = new Date();
  const created = await f.service.submit(user, input, evidenceFile);
  assert.ok(created.paidAt >= before);
  assert.deepEqual(await f.service.submit(user, input, evidenceFile), created);
  // A pre-change request with no image and its old fingerprint must still be retryable.
  const legacy = fixture();
  const historical = {
    id: randomUUID(),
    userId: user.id,
    operationId: input.operationId,
    fingerprint: paymentFingerprint(input),
    paidAt: new Date(input.paidAt),
    status: "PENDING",
    hasEvidence: false,
  };
  legacy.requests.set(historical.id, historical);
  const retried = await legacy.service.submit(user, input);
  assert.equal(retried.id, historical.id);
  assert.equal(+retried.paidAt, +historical.paidAt);
  assert.equal(legacy.audit.length, 0);
  const { paidAt: _legacyTime, ...updatedCommand } = input;
  assert.equal((await legacy.service.submit(user, updatedCommand)).id, historical.id);
  await assert.rejects(
    legacy.service.submit(user, { ...updatedCommand, reference: "changed" }),
    /BILLING_OPERATION_CONFLICT/,
  );
});

test("submission rejects disabled billing, disabled Android, unavailable options, unlimited accounts and second pending requests", async () => {
  for (const [change, input, error] of [
    [
      (f) => {
        f.settings.enabled = false;
      },
      {},
      "BILLING_DISABLED",
    ],
    [() => {}, { channel: "ANDROID" }, "BILLING_DISABLED"],
    [() => {}, { planId: "missing" }, "BILLING_OPTION_UNAVAILABLE"],
    [
      (f) => {
        f.settings.methods = ["PLIN"];
      },
      {},
      "BILLING_OPTION_UNAVAILABLE",
    ],
    [
      (f) => {
        f.state.activationPending = false;
      },
      {},
      "UNLIMITED_SUBSCRIPTION",
    ],
  ]) {
    const f = fixture();
    change(f);
    await assert.rejects(
      f.service.submit(user, { ...payload(), ...input }, evidenceFile),
      new RegExp(error),
    );
  }
  const f = fixture();
  await f.service.submit(user, payload(), evidenceFile);
  await assert.rejects(f.service.submit(user, payload(), evidenceFile), /BILLING_REQUEST_PENDING/);
});

test("approval starts first period at review, preserves remaining time, is repeat-safe and leaves suspension unchanged", async () => {
  for (const initial of [
    {},
    { activationPending: false, expiresAt: new Date("2090-01-31T12:00:00Z") },
  ]) {
    const f = fixture({ ...initial, suspended: true });
    const request = await f.service.submit(user, payload(), evidenceFile);
    const before = new Date();
    const approved = await f.service.review(admin, request.id, "APPROVED");
    assert.equal(f.state.activationPending, false);
    assert.equal(f.state.suspended, true);
    if (initial.expiresAt)
      assert.equal(f.state.expiresAt.toISOString(), "2090-02-28T12:00:00.000Z");
    else assert.ok(f.state.expiresAt > before);
    assert.equal(approved.newExpiresAt.toISOString(), f.state.expiresAt.toISOString());
    assert.deepEqual(await f.service.review(admin, request.id, "APPROVED"), approved);
    assert.equal(f.audit.filter((a) => a.action === "BILLING_REQUEST_APPROVED").length, 1);
    await assert.rejects(
      f.service.review(admin, request.id, "REJECTED", "not found"),
      /BILLING_REQUEST_REVIEWED/,
    );
  }
});

test("reject and cancel preserve pending access and allow another request without deleting history", async () => {
  for (const action of ["REJECTED", "CANCELLED"]) {
    const f = fixture();
    const request = await f.service.submit(user, payload(), evidenceFile);
    if (action === "REJECTED")
      await f.service.review(admin, request.id, action, "No se encontró el ingreso");
    else {
      await f.service.cancel(user, request.id);
      await f.service.cancel(user, request.id);
    }
    assert.equal(f.state.activationPending, true);
    assert.equal(f.state.expiresAt, null);
    assert.equal(f.requests.get(request.id).status, action);
    await f.service.submit(user, payload(), evidenceFile);
    assert.equal(f.requests.size, 2);
    await assert.rejects(
      f.service.review(admin, request.id, "APPROVED"),
      /BILLING_REQUEST_REVIEWED/,
    );
  }
});

test("pending accounts never become unlimited and all review role scopes remain explicit", () => {
  assert.equal(subscriptionStatus(null, new Date(), true).status, "pending");
  assert.equal(activeAccount(new Date()).activationPending, false);
  assert.deepEqual(billingReviewScope(admin), { role: "USER" });
  assert.deepEqual(billingReviewScope({ role: "ROOT" }), { role: { in: ["USER", "ADMIN"] } });
  assert.throws(() => billingReviewScope(user), /FORBIDDEN/);
});

test("ROOT reconciles late uploads without deleting images attached by an uncertain commit", async () => {
  const f = fixture();
  const attached = await f.service.submit(user, payload(), evidenceFile);
  const attachedId = f.requests.get(attached.id).evidencePublicId;
  const orphan = await f.receipts.upload({ bytes: new Uint8Array([1]), mime: "image/png" });
  f.receipts.listExpiredCandidates = async (_before, cursor) => {
    assert.equal(cursor, "page-2");
    return { publicIds: [attachedId, orphan], nextCursor: "page-3" };
  };
  f.db.billingRequest.findMany = async () => [{ evidencePublicId: attachedId }];
  const root = { ...admin, role: "ROOT" };
  await assert.rejects(f.service.cleanupOrphanEvidence(admin, false), /FORBIDDEN/);
  assert.equal((await f.service.cleanupOrphanEvidence(root, true, "page-2")).count, 1);
  assert.equal(f.receipts.deleted.length, 0);
  const result = await f.service.cleanupOrphanEvidence(root, false, "page-2");
  assert.equal(result.count, 1);
  assert.equal(result.nextCursor, "page-3");
  assert.deepEqual(f.receipts.deleted, [orphan]);
  assert.equal(f.receipts.assets.has(attachedId), true);
});

test("only own billing routes allow restricted accounts; administrative writes require active ADMIN/ROOT", async () => {
  const observed = [];
  const guard = new AuthGuard(
    {
      authenticate: async (_token, restricted) => {
        observed.push(restricted);
        return { account: { ...admin, mustChangePassword: false } };
      },
    },
    new Reflector(),
  );
  for (const method of [
    "listOwn",
    "submit",
    "cancel",
    "evidence",
    "listAdmin",
    "approve",
    "reject",
    "updateSettings",
    "cleanupEvidence",
  ]) {
    await guard.canActivate({
      getHandler: () => BillingController.prototype[method],
      getClass: () => BillingController,
      switchToHttp: () => ({
        getRequest: () => ({ headers: { authorization: "Bearer fixture" } }),
      }),
    });
  }
  assert.deepEqual(observed, [true, true, true, true, false, false, false, false, false]);
});
