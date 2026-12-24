import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Reflector } from "@nestjs/core";
import {
  addSubscriptionMonths,
  renewalExpiration,
  subscriptionStatus,
} from "../node_modules/.cache/subscription-tests/modules/users/utils/subscription.js";
import {
  newUserSchema,
  editUserSchema,
} from "../node_modules/.cache/subscription-tests/modules/users/schemas/users.schemas.js";
import { UsersService } from "../node_modules/.cache/subscription-tests/modules/users/services/users.service.js";
import { AccountService } from "../node_modules/.cache/subscription-tests/modules/account/services/account.service.js";
import { AccountController } from "../node_modules/.cache/subscription-tests/modules/account/controllers/account.controller.js";
import { AuthController } from "../node_modules/.cache/subscription-tests/modules/auth/controllers/auth.controller.js";
import { AuthGuard } from "../node_modules/.cache/subscription-tests/modules/auth/guards/auth.guard.js";
import { SessionService } from "../node_modules/.cache/subscription-tests/modules/auth/services/session.service.js";
import { AuthService } from "../node_modules/.cache/subscription-tests/modules/auth/services/auth.service.js";
import { hashPassword } from "../node_modules/.cache/subscription-tests/modules/auth/utils/password.js";

const now = new Date("2028-01-31T12:34:56.789Z");
const actor = { id: "admin", role: "ADMIN" };

test("calendar months clamp month-end, leap years and preserve UTC time", () => {
  for (const [base, months, expected] of [
    [now, 1, "2028-02-29T12:34:56.789Z"],
    [new Date("2027-01-31T12:34:56.789Z"), 1, "2027-02-28T12:34:56.789Z"],
    [now, 12, "2029-01-31T12:34:56.789Z"],
    [now, 120, "2038-01-31T12:34:56.789Z"],
  ])
    assert.equal(addSubscriptionMonths(base, months).toISOString(), expected);
  assert.equal(now.toISOString(), "2028-01-31T12:34:56.789Z");
});

test("renewal preserves remaining time and starts expired/unlimited accounts from now", () => {
  const future = new Date("2028-03-15T10:00:00Z");
  assert.equal(renewalExpiration(future, 1, now).toISOString(), "2028-04-15T10:00:00.000Z");
  for (const date of [null, now, new Date("2020-01-01")])
    assert.equal(renewalExpiration(date, 1, now).toISOString(), "2028-02-29T12:34:56.789Z");
});

test("status handles unlimited, exact expiry and rounded remaining days", () => {
  assert.equal(subscriptionStatus(null, now).daysRemaining, null);
  assert.equal(subscriptionStatus(null, now).status, "unlimited");
  for (const delta of [0, -1]) {
    const status = subscriptionStatus(new Date(+now + delta), now);
    assert.equal(status.daysRemaining, 0);
    assert.equal(status.status, "expired");
  }
  assert.equal(subscriptionStatus(new Date(+now + 1), now).daysRemaining, 1);
  assert.equal(subscriptionStatus(new Date(+now + 86400001), now).daysRemaining, 2);
});

test("months are bounded integers and cannot be mixed with absolute expiration", () => {
  for (const months of [0, -1, 1.5, 121, "1", null])
    assert.equal(editUserSchema.safeParse({ subscriptionMonths: months }).success, false);
  for (const months of [1, 3, 6, 12, 120])
    assert.equal(editUserSchema.safeParse({ subscriptionMonths: months }).success, true);
  for (const expiresAt of [null, now.toISOString()])
    assert.equal(editUserSchema.safeParse({ subscriptionMonths: 1, expiresAt }).success, false);
  assert.deepEqual(editUserSchema.parse({ name: "Renamed" }), { name: "Renamed" });
  assert.deepEqual(editUserSchema.parse({ expiresAt: null }), { expiresAt: null });
});

function fixture(initial = {}) {
  const state = {
    id: "user",
    role: "USER",
    expiresAt: new Date("2090-01-15T10:00:00Z"),
    ...initial,
  };
  const events = [];
  const operations = new Map();
  const tx = {
    $queryRaw: async () => {
      events.push("lock");
      return [];
    },
    user: {
      findFirst: async ({ where }) => {
        events.push("read");
        return where.role === "USER" && state.role !== "USER" ? null : { ...state };
      },
      updateManyAndReturn: async ({ data, where }) => {
        events.push("write");
        if (where.role === "USER" && state.role !== "USER") return [];
        Object.assign(state, data);
        return [{ ...state }];
      },
      create: async ({ data }) => {
        Object.assign(state, data);
        return { ...state };
      },
    },
    session: {
      updateMany: async () => {
        events.push("revoke");
      },
    },
    activityLog: {
      findUnique: async ({ where }) => operations.get(where.id) ?? null,
      create: async ({ data }) => {
        events.push("audit");
        if (data.id) operations.set(data.id, data);
      },
    },
  };
  return { state, events, service: new UsersService({ $transaction: (action) => action(tx) }) };
}

test("editing identity leaves expiration untouched; renewal locks before reading and audits", async () => {
  const { state, service, events } = fixture();
  const before = state.expiresAt;
  await service.edit(actor, "user", { name: "New name" });
  assert.equal(state.expiresAt, before);
  events.length = 0;
  await service.edit(actor, "user", { subscriptionMonths: 2 });
  assert.equal(state.expiresAt.toISOString(), "2090-03-15T10:00:00.000Z");
  assert.deepEqual(events, ["lock", "read", "write", "audit"]);
  assert.equal("subscriptionMonths" in state, false);
  await service.edit(actor, "user", { expiresAt: null });
  assert.equal(state.expiresAt, null);
});

test("retrying an operation does not add months twice; different operations both apply", async () => {
  const { service, state } = fixture();
  const subscriptionOperationId = randomUUID();
  await service.edit(actor, "user", { subscriptionMonths: 1, subscriptionOperationId });
  await service.edit(actor, "user", { subscriptionMonths: 1, subscriptionOperationId });
  assert.equal(state.expiresAt.toISOString(), "2090-02-15T10:00:00.000Z");
  await service.edit(actor, "user", {
    subscriptionMonths: 1,
    subscriptionOperationId: randomUUID(),
  });
  assert.equal(state.expiresAt.toISOString(), "2090-03-15T10:00:00.000Z");
  await assert.rejects(
    service.edit({ id: "another-admin", role: "ADMIN" }, "user", {
      subscriptionMonths: 1,
      subscriptionOperationId,
    }),
    /SUBSCRIPTION_OPERATION_CONFLICT/,
  );
});

test("manual expiration revokes sessions, but future renewal does not", async () => {
  const { service, events } = fixture();
  await service.edit(actor, "user", { expiresAt: new Date("2000-01-01") });
  assert.ok(events.includes("revoke"));
  events.length = 0;
  await service.edit(actor, "user", { subscriptionMonths: 1 });
  assert.equal(events.includes("revoke"), false);
});

test("ADMIN cannot renew ADMIN accounts or assign ADMIN; ROOT can renew ADMIN", async () => {
  const { service } = fixture({ role: "ADMIN" });
  await assert.rejects(service.edit(actor, "user", { subscriptionMonths: 1 }), /NOT_FOUND/);
  await assert.rejects(service.edit(actor, "user", { role: "ADMIN" }), /FORBIDDEN/);
  assert.ok(await service.edit({ id: "root", role: "ROOT" }, "user", { subscriptionMonths: 1 }));
});

test("creation converts months to expiration without persisting the command", async () => {
  const { service, state } = fixture();
  const password = "A-long-test-password-123!";
  const input = newUserSchema.parse({
    name: "Ada",
    email: "ada@example.test",
    role: "USER",
    suspended: false,
    mustChangePassword: true,
    maxProfiles: 4,
    maxDevices: 5,
    subscriptionMonths: 1,
    password,
    confirmation: password,
  });
  const before = new Date();
  await service.create(actor, input);
  assert.ok(state.expiresAt >= addSubscriptionMonths(before, 1));
  assert.equal("subscriptionMonths" in state, false);
});

test("subscription is scoped to the authenticated account", async () => {
  const service = new AccountService({
    user: {
      findFirst: async ({ where }) => {
        assert.deepEqual(where, { id: "self", deleted: false, suspended: false });
        return { expiresAt: null };
      },
    },
  });
  assert.equal((await service.subscription("self")).status, "unlimited");
});

test("only subscription status and logout opt in to expired-account access", async () => {
  const seen = [];
  const guard = new AuthGuard(
    {
      authenticate: async (_, allowExpired) => {
        seen.push(allowExpired);
        return { account: { role: "USER", mustChangePassword: false } };
      },
    },
    new Reflector(),
  );
  for (const method of ["subscription", "preferences", "devices"]) {
    const request = { headers: { authorization: "Bearer fixture" } };
    await guard.canActivate({
      getHandler: () => AccountController.prototype[method],
      getClass: () => AccountController,
      switchToHttp: () => ({ getRequest: () => request }),
    });
  }
  for (const method of ["logout", "session", "changePassword"]) {
    const request = { headers: { authorization: "Bearer fixture" } };
    await guard.canActivate({
      getHandler: () => AuthController.prototype[method],
      getClass: () => AuthController,
      switchToHttp: () => ({ getRequest: () => request }),
    });
  }
  assert.deepEqual(seen, [true, false, false, true, false, false]);
});

test("status access still requires an active session, device and non-suspended account", async () => {
  let where;
  const service = new SessionService(
    {
      session: {
        findFirst: async (input) => {
          where = input.where;
          return null;
        },
      },
    },
    { claims: async () => ({ sub: "self", sid: "session" }) },
  );
  await assert.rejects(service.authenticate("fixture", true), /UNAUTHORIZED/);
  assert.deepEqual(where.user, { deleted: false, suspended: false });
  assert.deepEqual(where.device, { deleted: false, revokedAt: null });
  assert.equal(where.revokedAt, null);
  assert.ok(where.expiresAt.gt instanceof Date);
  await assert.rejects(service.authenticate("fixture"), /UNAUTHORIZED/);
  assert.ok(where.user.OR);
});

test("refresh restores status access for expired accounts without extending session validity", async () => {
  const expiresAt = new Date(Date.now() + 100000);
  const seen = [];
  const tx = {
    session: {
      findFirst: async ({ where }) => {
        seen.push(where);
        return { user: { id: "self" }, deviceId: "device", expiresAt };
      },
      updateMany: async ({ where }) => {
        seen.push(where);
        return { count: 1 };
      },
    },
    device: { update: async () => ({}) },
  };
  const service = new SessionService(
    { $transaction: (fn) => fn(tx) },
    { issue: async () => ({ account: { id: "self" } }) },
  );
  const result = await service.refreshWithExpiry(`${randomUUID()}.${"a".repeat(43)}`);
  assert.equal(result.expiresAt, expiresAt);
  for (const where of seen) {
    assert.deepEqual(where.user, { deleted: false, suspended: false });
    assert.deepEqual(where.device, { deleted: false, revokedAt: null });
    assert.equal(where.revokedAt, null);
    assert.ok(where.expiresAt.gt instanceof Date);
  }
});

test("expired login is disclosed only after correct credentials and never creates a session", async () => {
  const password = "A-long-test-password-123!";
  const passwordHash = await hashPassword(password);
  const service = new AuthService(
    {
      user: {
        findFirst: async () => ({ id: "self", passwordHash, expiresAt: new Date("2000-01-01") }),
      },
    },
    {
      create: () => {
        throw new Error("must not create session");
      },
    },
  );
  await assert.rejects(
    service.login({ email: "ada@example.test", password: "wrong" }),
    /INVALID_CREDENTIALS/,
  );
  await assert.rejects(
    service.login({ email: "ada@example.test", password }),
    /SUBSCRIPTION_EXPIRED/,
  );
});
