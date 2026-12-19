import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { AccountController } from "../node_modules/.cache/auth-tests/modules/account/controllers/account.controller.js";
import { AccountService } from "../node_modules/.cache/auth-tests/modules/account/services/account.service.js";

const userId = "ac43545c-19b9-4a7d-8c25-b97749a51251";
const deviceId = "812447fa-1d61-4a0a-a048-56550b4a1b2e";
const sessionId = "35e43753-97d0-4479-970e-d8ed88da40ab";

test("device session pagination is scoped to the signed-in account and active device", async () => {
  let criteria;
  const service = new AccountService({
    session: {
      findMany: async ({ where, skip, take }) => {
        assert.equal(where.userId, userId);
        assert.equal(where.deviceId, deviceId);
        assert.equal(where.deleted, false);
        assert.equal(where.revokedAt, null);
        assert.ok(where.expiresAt.gt instanceof Date);
        assert.equal(where.device.deleted, false);
        assert.equal(where.device.revokedAt, null);
        assert.equal(skip, 2);
        assert.equal(take, 2);
        criteria = where;
        return [{ id: sessionId }, { id: "other-session" }];
      },
      count: async ({ where }) => {
        assert.deepEqual(where, criteria);
        return 4;
      },
    },
    $transaction: (operations) => Promise.all(operations),
  });
  const controller = new AccountController(service);
  const result = await controller.sessions(
    { principal: { account: { id: userId }, sessionId } },
    { deviceId, page: "2", limit: "2" },
  );
  assert.equal(result.totalPages, 2);
  assert.equal(result.items[0].current, true);
  assert.equal(result.items[1].current, false);
});

test("rejects a malformed device ID without querying the database", () => {
  const controller = new AccountController({
    sessions: () => assert.fail("The service must not receive a malformed device ID"),
  });
  assert.throws(
    () =>
      controller.sessions(
        { principal: { account: { id: userId }, sessionId } },
        { deviceId: "not-a-uuid" },
      ),
    (error) => error.getStatus() === 400,
  );
});
