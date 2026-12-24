import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PrismaService } from "../node_modules/.cache/subscription-tests/prisma/services/prisma.service.js";
import { UsersService } from "../node_modules/.cache/subscription-tests/modules/users/services/users.service.js";
import { SessionService } from "../node_modules/.cache/subscription-tests/modules/auth/services/session.service.js";
import { digestRefresh } from "../node_modules/.cache/subscription-tests/modules/auth/services/session-tokens.service.js";
import { AccountService } from "../node_modules/.cache/subscription-tests/modules/account/services/account.service.js";

// Opt in only with a migrated, disposable database; never use an application DB.
const url = process.env.SUBSCRIPTION_TEST_DATABASE_URL;
test(
  "PostgreSQL renewals serialize, retries are deduplicated and audit failures roll back",
  {
    skip: !url && "Set SUBSCRIPTION_TEST_DATABASE_URL to a migrated disposable database",
  },
  async () => {
    const db = new PrismaService({ DATABASE_URL: url });
    const id = randomUUID();
    const actor = { id: randomUUID(), role: "ROOT" };
    const service = new UsersService(db);
    const initial = new Date("2090-01-15T10:00:00.000Z");
    const readExpiration = async () =>
      (await db.user.findUniqueOrThrow({ where: { id } })).expiresAt.toISOString();
    try {
      await db.user.create({
        data: {
          id,
          name: "Subscription fixture",
          email: `${id}@example.test`,
          passwordHash: "fixture-only",
          expiresAt: initial,
        },
      });
      await Promise.all(
        Array.from({ length: 2 }, () =>
          service.edit(actor, id, { subscriptionMonths: 1, subscriptionOperationId: randomUUID() }),
        ),
      );
      assert.equal(await readExpiration(), "2090-03-15T10:00:00.000Z");
      await db.user.update({ where: { id }, data: { expiresAt: initial } });
      const subscriptionOperationId = randomUUID();
      await Promise.all(
        Array.from({ length: 2 }, () =>
          service.edit(actor, id, { subscriptionMonths: 1, subscriptionOperationId }),
        ),
      );
      assert.equal(await readExpiration(), "2090-02-15T10:00:00.000Z");
      assert.equal(await db.activityLog.count({ where: { id: subscriptionOperationId } }), 1);
      const failing = new UsersService({
        $transaction: (fn) =>
          db.$transaction((tx) =>
            fn({
              $queryRaw: tx.$queryRaw.bind(tx),
              user: tx.user,
              session: tx.session,
              activityLog: {
                findUnique: tx.activityLog.findUnique.bind(tx.activityLog),
                create: async () => {
                  throw new Error("audit unavailable");
                },
              },
            }),
          ),
      });
      await assert.rejects(
        failing.edit(actor, id, { subscriptionMonths: 1, subscriptionOperationId: randomUUID() }),
        /audit unavailable/,
      );
      assert.equal(await readExpiration(), "2090-02-15T10:00:00.000Z");
    } finally {
      await db.activityLog.deleteMany({ where: { subjectId: id } });
      await db.user.deleteMany({ where: { id } });
      await db.$disconnect();
    }
  },
);

test(
  "PostgreSQL expired session restoration permits status, not content or suspended accounts",
  {
    skip: !url && "Set SUBSCRIPTION_TEST_DATABASE_URL to a migrated disposable database",
  },
  async () => {
    const db = new PrismaService({ DATABASE_URL: url });
    const [userId, deviceId, sessionId] = Array.from({ length: 3 }, randomUUID);
    const secret = "a".repeat(43);
    const sessionExpires = new Date(Date.now() + 3600000);
    const sessions = new SessionService(db, {
      claims: async () => ({ sub: userId, sid: sessionId }),
      issue: async (account) => ({ account, accessToken: "fixture" }),
    });
    try {
      await db.user.create({
        data: {
          id: userId,
          name: "Expired fixture",
          email: `${userId}@example.test`,
          passwordHash: "fixture-only",
          expiresAt: new Date("2000-01-01"),
        },
      });
      await db.device.create({
        data: {
          id: deviceId,
          userId,
          installationId: randomUUID(),
          name: "Fixture",
          platform: "browser",
          type: "WEB",
        },
      });
      await db.session.create({
        data: {
          id: sessionId,
          userId,
          deviceId,
          refreshHash: digestRefresh(secret),
          expiresAt: sessionExpires,
        },
      });
      const restored = await sessions.refreshWithExpiry(`${sessionId}.${secret}`);
      assert.equal(restored.session.account.id, userId);
      assert.equal(+restored.expiresAt, +sessionExpires);
      const principal = await sessions.authenticate("fixture", true);
      assert.equal(
        (await new AccountService(db).subscription(principal.account.id)).status,
        "expired",
      );
      await assert.rejects(sessions.authenticate("fixture"), /UNAUTHORIZED/);
      await db.user.update({ where: { id: userId }, data: { suspended: true } });
      await assert.rejects(sessions.authenticate("fixture", true), /UNAUTHORIZED/);
      await db.session.update({
        where: { id: sessionId },
        data: { refreshHash: digestRefresh(secret) },
      });
      await assert.rejects(sessions.refreshWithExpiry(`${sessionId}.${secret}`), /UNAUTHORIZED/);
    } finally {
      await db.session.deleteMany({ where: { userId } });
      await db.device.deleteMany({ where: { userId } });
      await db.user.deleteMany({ where: { id: userId } });
      await db.$disconnect();
    }
  },
);
