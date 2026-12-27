import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { test } from "node:test";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import sharp from "sharp";
import { receiptStorageFixture } from "./helpers/receipt-storage.mjs";
import { PaymentReceiptStorageService } from "../node_modules/.cache/billing-tests/modules/billing/services/payment-receipt-storage.service.js";
import { ConfigModule } from "../node_modules/.cache/billing-tests/config/config.module.js";
import { PrismaModule } from "../node_modules/.cache/billing-tests/prisma/prisma.module.js";
import { PrismaService } from "../node_modules/.cache/billing-tests/prisma/services/prisma.service.js";
import { AuthModule } from "../node_modules/.cache/billing-tests/modules/auth/auth.module.js";
import { AccountModule } from "../node_modules/.cache/billing-tests/modules/account/account.module.js";
import { BillingModule } from "../node_modules/.cache/billing-tests/modules/billing/billing.module.js";
import { BillingSettingsService } from "../node_modules/.cache/billing-tests/modules/billing/services/billing-settings.service.js";
import { hashPassword } from "../node_modules/.cache/billing-tests/modules/auth/utils/password.js";
import { ApiResponseInterceptor } from "../node_modules/.cache/billing-tests/common/interceptors/api-response.interceptor.js";
import { ApiErrorFilter } from "../node_modules/.cache/billing-tests/common/filters/api-error.filter.js";

const url = process.env.BILLING_TEST_DATABASE_URL;
test(
  "HTTP: registration, real multipart upload, private binary evidence, approval and content guard",
  {
    skip: !url && "Set BILLING_TEST_DATABASE_URL to a migrated disposable PostgreSQL database",
  },
  async () => {
    Object.assign(process.env, {
      DATABASE_URL: url,
      NODE_ENV: "test",
      CORS_ORIGINS: "http://127.0.0.1",
      JWT_SECRET: randomBytes(32).toString("hex"),
      STORAGE_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
      INSTALLATION_TOKEN: randomBytes(32).toString("hex"),
    });
    class FixtureModule {}
    Module({ imports: [ConfigModule, PrismaModule, AuthModule, AccountModule, BillingModule] })(
      FixtureModule,
    );
    const app = await NestFactory.create(FixtureModule, { logger: false });
    const receipts = receiptStorageFixture();
    Object.assign(app.get(PaymentReceiptStorageService), {
      upload: receipts.upload,
      download: receipts.download,
      destroy: receipts.destroy,
      listExpiredCandidates: async () => ({ publicIds: [], nextCursor: null }),
    });
    app.setGlobalPrefix("api");
    app.useGlobalFilters(new ApiErrorFilter());
    app.useGlobalInterceptors(new ApiResponseInterceptor());
    await app.listen(0, "127.0.0.1");
    const base = await app.getUrl();
    const db = app.get(PrismaService);
    const ids = [];
    const password = "HTTP-fixture-password-123!";
    const post = (path, body, token, headers = {}) =>
      fetch(`${base}/api${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
        body: JSON.stringify(body),
      });
    const device = () => ({
      installationId: randomUUID(),
      name: "Fixture",
      platform: "browser",
      type: "WEB",
    });
    const get = (path, token) =>
      fetch(`${base}/api${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    const settings = app.get(BillingSettingsService);
    try {
      const publicSettings = await get("/billing/settings");
      assert.equal(publicSettings.status, 200);
      const root = await db.user.create({
        data: {
          name: "HTTP fixture",
          email: `${randomUUID()}@example.test`,
          role: "ROOT",
          passwordHash: await hashPassword(password),
        },
      });
      ids.push(root.id);
      const disabled = {
        enabled: false,
        registrationEnabled: false,
        androidEnabled: false,
        instructions: "",
        plans: [],
        methods: [],
      };
      await settings.update(root.id, disabled);
      const registration = {
        name: "Pending HTTP fixture",
        planId: "one",
        email: `${randomUUID()}@example.test`,
        password,
        confirmation: password,
        device: device(),
      };
      assert.equal((await post("/auth/register", registration)).status, 403);
      await settings.update(root.id, {
        ...disabled,
        enabled: true,
        registrationEnabled: true,
        instructions: "Fixture only",
        methods: ["YAPE"],
        destinations: [{ method: "YAPE", holder: "Fixture", phone: "900000001" }],
        plans: [
          {
            id: "one",
            name: "Un mes",
            months: 1,
            amountCents: 2500,
            currency: "PEN",
            enabled: true,
          },
        ],
      });
      const unavailable = await post("/auth/register", { ...registration, planId: "removed" });
      assert.equal(unavailable.status, 400);
      assert.equal((await unavailable.json()).message, "BILLING_OPTION_UNAVAILABLE");
      assert.equal(
        (await post("/auth/register", { ...registration, requestedSubscriptionMonths: 120 }))
          .status,
        400,
      );
      const response = await post("/auth/register", registration);
      assert.equal(response.status, 200);
      const session = (await response.json()).data;
      ids.push(session.account.id);
      assert.equal(session.account.activationPending, true);
      const stored = await db.user.findUniqueOrThrow({ where: { id: session.account.id } });
      assert.equal(stored.requestedSubscriptionMonths, 1);
      assert.equal(stored.expiresAt, null);
      const token = session.accessToken;
      assert.equal((await get("/auth/session", token)).status, 200);
      assert.equal((await get("/account/preferences", token)).status, 401);
      assert.equal((await get("/billing/admin/settings", token)).status, 401);
      assert.equal(
        (await (await get("/account/subscription", token)).json()).data.status,
        "pending",
      );
      const evidence = await sharp({
        create: { width: 2, height: 2, channels: 3, background: "white" },
      })
        .png()
        .toBuffer();
      const input = {
        operationId: randomUUID(),
        planId: "one",
        method: "YAPE",
        reference: "http-123456",
        channel: "WEB",
      };
      const upload = async (bytes, payload = input) => {
        const form = new FormData();
        form.append("payload", JSON.stringify(payload));
        if (bytes) form.append("evidence", new Blob([bytes], { type: "image/png" }), "fixture.png");
        return fetch(`${base}/api/billing/requests`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
      };
      const missingEvidence = await upload();
      assert.equal(missingEvidence.status, 400);
      assert.equal((await missingEvidence.json()).message, "BILLING_EVIDENCE_REQUIRED");
      assert.equal(await db.billingRequest.count({ where: { userId: session.account.id } }), 0);
      assert.equal((await upload(Buffer.from("spoofed png"))).status, 400);
      const oversized = await upload(Buffer.alloc(5 * 1024 * 1024 + 1));
      assert.equal(oversized.status, 413);
      assert.equal((await oversized.json()).message, "PAYLOAD_TOO_LARGE");
      assert.equal((await upload(evidence, { ...input, amountCents: 1 })).status, 400);
      for (const patch of [
        { planId: undefined },
        { planId: "" },
        { planId: " " },
        { method: undefined },
        { method: "" },
        { reference: undefined },
        { reference: "" },
        { reference: " \t " },
      ]) {
        assert.equal((await upload(evidence, { ...input, ...patch })).status, 400);
      }
      assert.equal(await db.billingRequest.count({ where: { userId: session.account.id } }), 0);
      const beforeSubmission = Date.now();
      const uploaded = await upload(evidence);
      assert.equal(uploaded.status, 201);
      const request = (await uploaded.json()).data;
      assert.equal(request.hasEvidence, true);
      assert.ok(
        Date.parse(request.paidAt) >= beforeSubmission && Date.parse(request.paidAt) <= Date.now(),
      );
      assert.equal(request.paidAt, request.createdAt);
      assert.equal(request.amountCents, 2500);
      assert.equal("evidence" in request, false);
      assert.equal("evidencePublicId" in request, false);
      const receiptRow = await db.billingRequest.findUnique({ where: { id: request.id } });
      assert.match(receiptRow.evidencePublicId, /^payment-receipts\//);
      assert.equal(receiptRow.evidence, null);
      assert.equal(receipts.uploadCount, 1);
      const retry = await upload(evidence);
      assert.equal(retry.status, 201);
      const retried = (await retry.json()).data;
      assert.equal(retried.id, request.id);
      assert.equal(retried.paidAt, request.paidAt);
      assert.equal(receipts.uploadCount, 1);
      assert.equal((await get(`/billing/requests/${request.id}/evidence`)).status, 401);
      const binary = await get(`/billing/requests/${request.id}/evidence`, token);
      assert.equal(binary.status, 200);
      assert.match(binary.headers.get("content-type"), /image\/png/);
      assert.equal(binary.headers.get("cache-control"), "private, no-store");
      assert.equal(binary.headers.get("x-content-type-options"), "nosniff");
      assert.deepEqual(Buffer.from(await binary.arrayBuffer()), evidence);
      const rootLogin = (
        await (await post("/auth/login", { email: root.email, password, device: device() })).json()
      ).data;
      const reconciliation = await post(
        "/billing/admin/evidence/orphans/cleanup",
        {},
        rootLogin.accessToken,
      );
      assert.equal(reconciliation.status, 201);
      const reconciliationResult = (await reconciliation.json()).data;
      assert.equal(reconciliationResult.dryRun, true);
      assert.equal(reconciliationResult.count, 0);
      assert.equal(
        (
          await post(
            "/billing/admin/evidence/orphans/cleanup",
            { cursor: 1 },
            rootLogin.accessToken,
          )
        ).status,
        400,
      );
      const recipients = {
        ...(await settings.get()),
        instructions: "Legacy text must not be published",
        methods: ["YAPE", "PLIN", "TRANSFER"],
        destinations: [
          { method: "YAPE", holder: "Yape fixture", phone: "900000001" },
          { method: "PLIN", holder: "Plin fixture", phone: "900000002" },
          {
            method: "TRANSFER",
            holder: "Bank fixture",
            bank: "Fixture Bank",
            account: "00000000000000000001",
          },
        ],
      };
      const putSettings = (body) =>
        fetch(`${base}/api/billing/admin/settings`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${rootLogin.accessToken}`,
          },
          body: JSON.stringify(body),
        });
      assert.equal((await putSettings(recipients)).status, 200);
      const published = (await (await get("/billing/settings")).json()).data;
      assert.deepEqual(published.destinations, recipients.destinations);
      assert.equal(published.instructions, "");
      assert.equal(
        (await db.billingSettings.findUniqueOrThrow({ where: { id: "manual" } })).instructions,
        "",
      );
      for (const invalid of [
        { ...recipients, destinations: [] },
        {
          ...recipients,
          destinations: [
            { ...recipients.destinations[0], phone: "123" },
            ...recipients.destinations.slice(1),
          ],
        },
        {
          ...recipients,
          destinations: [
            recipients.destinations[0],
            recipients.destinations[0],
            recipients.destinations[2],
          ],
        },
        { ...recipients, methods: ["CARD"] },
      ])
        assert.equal((await putSettings(invalid)).status, 400);
      // Existing installations must configure recipients; free-text instructions cannot enable payments.
      await db.billingSettings.update({ where: { id: "manual" }, data: { destinations: [] } });
      const legacy = (await (await get("/billing/settings")).json()).data;
      assert.equal(legacy.enabled, false);
      assert.equal(legacy.registrationEnabled, false);
      assert.equal((await putSettings(recipients)).status, 200);
      const approved = await post(
        `/billing/admin/requests/${request.id}/approve`,
        {},
        rootLogin.accessToken,
      );
      assert.equal(approved.status, 201);
      assert.equal(
        (await (await get("/account/subscription", token)).json()).data.status,
        "active",
      );
      assert.equal((await get("/account/preferences", token)).status, 200);
      assert.equal((await get("/billing/admin/settings", token)).status, 403);
      assert.equal((await post("/billing/admin/evidence/orphans/cleanup", {}, token)).status, 403);
      await db.user.update({
        where: { id: session.account.id },
        data: { expiresAt: new Date("2000-01-01") },
      });
      const expiredLogin = await post("/auth/login", {
        email: registration.email,
        password,
        device: registration.device,
      });
      assert.equal(expiredLogin.status, 200);
      assert.equal((await get("/account/preferences", token)).status, 401);
      // Web registration must reject another origin before creating any account.
      assert.equal(
        (
          await post(
            "/auth/web/register",
            { ...registration, email: `${randomUUID()}@example.test` },
            undefined,
            { Origin: "https://evil.invalid" },
          )
        ).status,
        403,
      );
      await db.user.update({ where: { id: session.account.id }, data: { suspended: true } });
      assert.equal((await get("/billing/requests", token)).status, 401);
    } finally {
      await db.billingRequest.deleteMany({ where: { userId: { in: ids } } });
      await db.session.deleteMany({ where: { userId: { in: ids } } });
      await db.device.deleteMany({ where: { userId: { in: ids } } });
      await db.profile.deleteMany({ where: { userId: { in: ids } } });
      await db.userPreference.deleteMany({ where: { userId: { in: ids } } });
      await db.activityLog.deleteMany({ where: { userId: { in: ids } } });
      await db.user.deleteMany({ where: { id: { in: ids } } });
      await app.close();
    }
  },
);
