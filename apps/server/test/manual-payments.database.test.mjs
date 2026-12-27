import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import sharp from "sharp";
import { receiptStorageFixture } from "./helpers/receipt-storage.mjs";
import { PrismaService } from "../node_modules/.cache/billing-tests/prisma/services/prisma.service.js";
import { BillingService } from "../node_modules/.cache/billing-tests/modules/billing/services/billing.service.js";
import { BillingSettingsService } from "../node_modules/.cache/billing-tests/modules/billing/services/billing-settings.service.js";
import { UsersService } from "../node_modules/.cache/billing-tests/modules/users/services/users.service.js";
import { SessionService } from "../node_modules/.cache/billing-tests/modules/auth/services/session.service.js";
import { AuthService } from "../node_modules/.cache/billing-tests/modules/auth/services/auth.service.js";
import { AccountService } from "../node_modules/.cache/billing-tests/modules/account/services/account.service.js";
import { billingPayloadSchema } from "../node_modules/.cache/billing-tests/modules/billing/schemas/billing.schemas.js";

// Explicit disposable DB opt-in, never fall back to DATABASE_URL.
const url = process.env.BILLING_TEST_DATABASE_URL;
const opts = {
  skip: !url && "Set BILLING_TEST_DATABASE_URL to a migrated disposable PostgreSQL database",
};
const configuration = {
  enabled: true,
  registrationEnabled: true,
  androidEnabled: false,
  instructions: "Fixture only",
  methods: ["YAPE"],
  destinations: [{ method: "YAPE", holder: "Fixture", phone: "900000001" }],
  plans: [
    { id: "one", name: "Un mes", months: 1, amountCents: 2500, currency: "PEN", enabled: true },
  ],
};
const bytes = await sharp({ create: { width: 2, height: 2, channels: 3, background: "white" } })
  .png()
  .toBuffer();
const evidenceFile = { buffer: bytes, size: bytes.length };
const payload = () =>
  billingPayloadSchema.parse({
    operationId: randomUUID(),
    planId: "one",
    method: "YAPE",
    reference: "fixture-123456",
    channel: "WEB",
  });
async function fixture() {
  const db = new PrismaService({ DATABASE_URL: url });
  const ids = [];
  const settings = new BillingSettingsService(db);
  const receipts = receiptStorageFixture();
  const actor = { id: randomUUID(), role: "ROOT" };
  const create = async (data = {}) => {
    const id = randomUUID();
    ids.push(id);
    return db.user.create({
      data: {
        id,
        name: "Payment fixture",
        email: `${id}@example.test`,
        passwordHash: "fixture",
        activationPending: true,
        ...data,
      },
    });
  };
  await settings.update(actor.id, configuration);
  return {
    db,
    ids,
    actor,
    create,
    settings,
    receipts,
    service: new BillingService(db, settings, receipts),
    cleanup: async () => {
      await db.billingRequest.deleteMany({ where: { userId: { in: ids } } });
      await db.session.deleteMany({ where: { userId: { in: ids } } });
      await db.device.deleteMany({ where: { userId: { in: ids } } });
      await db.profile.deleteMany({ where: { userId: { in: ids } } });
      await db.userPreference.deleteMany({ where: { userId: { in: ids } } });
      await db.activityLog.deleteMany({
        where: { OR: [{ userId: { in: [...ids, actor.id] } }, { subjectId: { in: ids } }] },
      });
      await db.user.deleteMany({ where: { id: { in: ids } } });
      await db.$disconnect();
    },
  };
}

test(
  "PostgreSQL enforces one pending request, idempotent submission and double approval exactly once",
  opts,
  async () => {
    const f = await fixture();
    try {
      const user = await f.create();
      const inputs = [payload(), payload()];
      const results = await Promise.allSettled(
        inputs.map((p) => f.service.submit(user, p, evidenceFile)),
      );
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
      assert.match(
        results.find((r) => r.status === "rejected").reason.message,
        /BILLING_REQUEST_PENDING/,
      );
      const first = results.find((r) => r.status === "fulfilled").value;
      await f.service.cancel(user, first.id);
      const input = payload();
      const [a, b] = await Promise.all([
        f.service.submit(user, input, evidenceFile),
        f.service.submit(user, input, evidenceFile),
      ]);
      assert.equal(a.id, b.id);
      assert.equal(f.receipts.uploadCount, 2); // first distinct request plus this shared operation
      const stored = await f.db.billingRequest.findUnique({ where: { id: a.id } });
      assert.match(stored.evidencePublicId, /^payment-receipts\//);
      assert.equal(stored.evidence, null);
      assert.equal("evidencePublicId" in a, false);
      await assert.rejects(
        f.db.billingRequest.update({ where: { id: a.id }, data: { evidence: bytes } }),
        /check constraint/,
      );
      await assert.rejects(
        f.db.billingRequest.update({ where: { id: a.id }, data: { hasEvidence: false } }),
        /check constraint/,
      );
      assert.equal(
        await f.db.activityLog.count({
          where: { subjectId: a.id, action: "BILLING_REQUEST_CREATED" },
        }),
        1,
      );
      const approvals = await Promise.all([
        f.service.review(f.actor, a.id, "APPROVED"),
        f.service.review(f.actor, a.id, "APPROVED"),
      ]);
      assert.equal(+approvals[0].newExpiresAt, +approvals[1].newExpiresAt);
      assert.equal(
        await f.db.activityLog.count({
          where: { subjectId: a.id, action: "BILLING_REQUEST_APPROVED" },
        }),
        1,
      );
      assert.equal(
        (await f.db.user.findUnique({ where: { id: user.id } })).activationPending,
        false,
      );
      // The database constraint also protects against a future writer that forgets the lock.
      const third = await f.service.submit(user, payload(), evidenceFile);
      const row = await f.db.billingRequest.findUnique({ where: { id: third.id } });
      await assert.rejects(
        f.db.billingRequest.create({
          data: {
            ...row,
            id: randomUUID(),
            operationId: randomUUID(),
            evidencePublicId: `payment-receipts/${randomUUID()}`,
          },
        }),
        /Unique constraint/,
      );
    } finally {
      await f.cleanup();
    }
  },
);

test(
  "PostgreSQL manual renewals and approvals serialize, use immutable price snapshots and roll back on audit failure",
  opts,
  async () => {
    const f = await fixture();
    try {
      const user = await f.create({
        activationPending: false,
        expiresAt: new Date("2090-01-15T10:00:00Z"),
      });
      const request = await f.service.submit(user, payload(), evidenceFile);
      await f.settings.update(f.actor.id, {
        ...configuration,
        plans: [{ ...configuration.plans[0], months: 12, amountCents: 9999 }],
      });
      await Promise.all([
        f.service.review(f.actor, request.id, "APPROVED"),
        new UsersService(f.db).edit(f.actor, user.id, {
          subscriptionMonths: 1,
          subscriptionOperationId: randomUUID(),
        }),
      ]);
      assert.equal(
        (await f.db.user.findUnique({ where: { id: user.id } })).expiresAt.toISOString(),
        "2090-03-15T10:00:00.000Z",
      );
      const approved = await f.db.billingRequest.findUnique({ where: { id: request.id } });
      assert.equal(approved.months, 1);
      assert.equal(approved.amountCents, 2500);
      const pending = await f.service.submit(user, payload(), evidenceFile);
      const before = await f.db.user.findUnique({ where: { id: user.id } });
      const failing = new BillingService(
        {
          $transaction: (fn) =>
            f.db.$transaction((tx) =>
              fn({
                $queryRaw: tx.$queryRaw.bind(tx),
                user: tx.user,
                billingRequest: tx.billingRequest,
                billingSettings: tx.billingSettings,
                activityLog: {
                  create: async () => {
                    throw new Error("audit unavailable");
                  },
                },
              }),
            ),
        },
        f.settings,
        f.receipts,
      );
      await assert.rejects(failing.review(f.actor, pending.id, "APPROVED"), /audit unavailable/);
      assert.equal(
        +(await f.db.user.findUnique({ where: { id: user.id } })).expiresAt,
        +before.expiresAt,
      );
      assert.equal(
        (await f.db.billingRequest.findUnique({ where: { id: pending.id } })).status,
        "PENDING",
      );
      const rollbackUser = await f.create();
      const assetsBefore = f.receipts.assets.size;
      await assert.rejects(
        failing.submit(rollbackUser, payload(), evidenceFile),
        /audit unavailable/,
      );
      assert.equal(await f.db.billingRequest.count({ where: { userId: rollbackUser.id } }), 0);
      assert.equal(f.receipts.assets.size, assetsBefore);
      assert.equal(f.receipts.deleted.length, 1);
    } finally {
      await f.cleanup();
    }
  },
);

test(
  "PostgreSQL evidence stays private across users/roles and retention deletes only old reviewed images",
  opts,
  async () => {
    const f = await fixture();
    try {
      const user = await f.create();
      const stranger = await f.create();
      const admin = await f.create({ role: "ADMIN", activationPending: false });
      const adminTarget = await f.create({ role: "ADMIN" });
      const buffer = await sharp({
        create: { width: 2, height: 2, channels: 3, background: "white" },
      })
        .png()
        .toBuffer();
      const file = { buffer, size: buffer.length };
      const request = await f.service.submit(user, payload(), file);
      assert.deepEqual(Buffer.from((await f.service.evidence(user, request.id)).bytes), buffer);
      await assert.rejects(f.service.evidence(stranger, request.id), /NOT_FOUND/);
      assert.equal((await f.service.evidence(admin, request.id)).mime, "image/png");
      const otherRequest = await f.service.submit(adminTarget, payload(), file);
      // Previously stored BYTEA receipts remain readable without Cloudinary credentials.
      const legacyUser = await f.create();
      const legacy = await f.db.billingRequest.create({
        data: {
          userId: legacyUser.id,
          operationId: randomUUID(),
          fingerprint: "legacy",
          planName: "Legacy",
          months: 1,
          amountCents: 1000,
          method: "YAPE",
          reference: "legacy",
          paidAt: new Date(),
          channel: "WEB",
          hasEvidence: true,
          evidence: buffer,
          evidenceMime: "image/png",
          status: "CANCELLED",
          reviewedAt: new Date(Date.now() - 91 * 86400000),
        },
      });
      assert.deepEqual(
        Buffer.from((await f.service.evidence(legacyUser, legacy.id)).bytes),
        buffer,
      );
      await assert.rejects(f.service.review(admin, otherRequest.id, "APPROVED"), /NOT_FOUND/);
      await assert.rejects(f.service.evidence(admin, otherRequest.id), /NOT_FOUND/);
      await f.db.user.update({
        where: { id: admin.id },
        data: { expiresAt: new Date("2000-01-01") },
      });
      await assert.rejects(f.service.evidence(admin, request.id), /NOT_FOUND/);
      await f.service.review(f.actor, request.id, "REJECTED", "No se encontró ingreso");
      const old = new Date(Date.now() - 91 * 86400000);
      await f.db.billingRequest.update({ where: { id: request.id }, data: { reviewedAt: old } });
      assert.equal((await f.service.cleanupEvidence(f.actor, true)).count, 2);
      assert.equal(f.receipts.deleted.length, 0);
      const originalDestroy = f.receipts.destroy;
      f.receipts.destroy = async () => {
        throw new Error("RECEIPT_DELETE_FAILED");
      };
      await assert.rejects(f.service.cleanupEvidence(f.actor, false), /RECEIPT_DELETE_FAILED/);
      assert.equal(
        (await f.db.billingRequest.findUnique({ where: { id: request.id } })).hasEvidence,
        true,
      );
      f.receipts.destroy = originalDestroy;
      const purged = await f.service.cleanupEvidence(f.actor, false);
      // An earlier legacy row may have committed before the provider failure; retries resume safely.
      assert.ok(purged.count >= 1 && purged.count <= 2);
      assert.equal((await f.service.cleanupEvidence(f.actor, false)).count, 0);
      assert.equal(f.receipts.deleted.length, 1);
      assert.equal(
        (await f.db.billingRequest.findUnique({ where: { id: request.id } })).evidencePublicId,
        null,
      );
      assert.equal(
        (await f.db.billingRequest.findUnique({ where: { id: legacy.id } })).hasEvidence,
        false,
      );
      await assert.rejects(f.service.evidence(user, request.id), /NOT_FOUND/);
      assert.equal(
        (await f.db.billingRequest.findUnique({ where: { id: request.id } })).status,
        "REJECTED",
      );
      assert.equal(
        (await f.db.billingRequest.findUnique({ where: { id: otherRequest.id } })).hasEvidence,
        true,
      );
      const attachedId = (await f.db.billingRequest.findUnique({ where: { id: otherRequest.id } }))
        .evidencePublicId;
      const lateOrphan = `payment-receipts/${randomUUID()}`;
      await f.receipts.destroy(lateOrphan); // timed-out upload not present yet
      f.receipts.assets.set(lateOrphan, { bytes: buffer, mime: "image/png" }); // upstream completes later
      f.receipts.listExpiredCandidates = async () => ({
        publicIds: [attachedId, lateOrphan],
        nextCursor: null,
      });
      assert.equal((await f.service.cleanupOrphanEvidence(f.actor, true)).count, 1);
      assert.equal(f.receipts.assets.has(lateOrphan), true);
      assert.equal((await f.service.cleanupOrphanEvidence(f.actor, false)).count, 1);
      assert.equal(f.receipts.assets.has(lateOrphan), false);
      assert.equal(f.receipts.assets.has(attachedId), true);
    } finally {
      await f.cleanup();
    }
  },
);

test(
  "PostgreSQL registration is gated and pending sessions see billing/status, not content, until approval",
  opts,
  async () => {
    const f = await fixture();
    const sessions = new SessionService(f.db, {
      issue: async (account) => ({ account, accessToken: "fixture" }),
      claims: async () => claims,
    });
    let claims;
    const auth = new AuthService(f.db, sessions, f.settings);
    try {
      const id = randomUUID();
      const email = `${id}@example.test`;
      const input = {
        name: "Pending fixture",
        planId: "three",
        email,
        password: "A-long-fixture-password-123!",
        confirmation: "A-long-fixture-password-123!",
        device: {
          installationId: randomUUID(),
          name: "Fixture",
          platform: "android",
          type: "MOBILE",
        },
      };
      await f.settings.update(f.actor.id, {
        enabled: false,
        registrationEnabled: false,
        androidEnabled: false,
        instructions: "",
        plans: [],
        methods: [],
      });
      await assert.rejects(auth.register(input), /REGISTRATION_DISABLED/);
      await f.settings.update(f.actor.id, {
        ...configuration,
        plans: [
          ...configuration.plans,
          { ...configuration.plans[0], id: "disabled", enabled: false },
          {
            id: "three",
            name: "Tres meses",
            months: 3,
            amountCents: 6000,
            currency: "PEN",
            enabled: true,
          },
        ],
      });
      await assert.rejects(
        auth.register({ ...input, planId: "removed" }),
        /BILLING_OPTION_UNAVAILABLE/,
      );
      await assert.rejects(
        auth.register({ ...input, planId: "disabled" }),
        /BILLING_OPTION_UNAVAILABLE/,
      );
      const session = await auth.register(input);
      f.ids.push(session.account.id);
      const registered = await f.db.user.findUniqueOrThrow({ where: { id: session.account.id } });
      assert.equal(registered.requestedSubscriptionMonths, 3);
      assert.equal(
        (await new UsersService(f.db).get(f.actor, registered.id)).requestedSubscriptionMonths,
        3,
      );
      assert.equal(registered.expiresAt, null);
      assert.equal(await f.db.billingRequest.count({ where: { userId: registered.id } }), 0);
      const { planId: ignoredPlan, ...legacyInput } = input;
      const legacy = await auth.register({ ...legacyInput, email: `${randomUUID()}@example.test` });
      f.ids.push(legacy.account.id);
      assert.equal(
        (await f.db.user.findUniqueOrThrow({ where: { id: legacy.account.id } }))
          .requestedSubscriptionMonths,
        null,
      );
      assert.equal(legacy.account.activationPending, true);
      await f.settings.update(f.actor.id, configuration);
      assert.equal(
        (await f.db.user.findUniqueOrThrow({ where: { id: registered.id } }))
          .requestedSubscriptionMonths,
        3,
      );
      const storedSession = await f.db.session.findFirst({ where: { userId: session.account.id } });
      claims = { sub: session.account.id, sid: storedSession.id };
      assert.equal(session.account.activationPending, true);
      const principal = await sessions.authenticate("fixture", true);
      assert.equal(
        (await new AccountService(f.db).subscription(principal.account.id)).status,
        "pending",
      );
      await assert.rejects(sessions.authenticate("fixture"), /UNAUTHORIZED/);
      const request = await f.service.submit(session.account, payload(), evidenceFile);
      await f.service.review(f.actor, request.id, "APPROVED");
      assert.equal((await sessions.authenticate("fixture")).account.activationPending, false);
      await f.db.user.update({ where: { id: session.account.id }, data: { suspended: true } });
      await assert.rejects(sessions.authenticate("fixture", true), /UNAUTHORIZED/);
      await assert.rejects(auth.login(input), /INVALID_CREDENTIALS/);
    } finally {
      await f.cleanup();
    }
  },
);
