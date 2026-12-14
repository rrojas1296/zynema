import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { SessionService } from "../node_modules/.cache/auth-tests/modules/auth/services/session.service.js";

const device = {
  installationId: "00000000-0000-4000-8000-000000000001",
  name: "Web",
  platform: "Browser",
  type: "WEB",
};

function loginAtDeviceLimit(role, existingDevice = null) {
  const calls = [];
  const tx = {
    $queryRaw: async () => [],
    user: { findFirst: async () => ({ id: "account-id", role, maxDevices: 5 }) },
    device: {
      findUnique: async () => existingDevice,
      count: async () => {
        calls.push("count");
        return 5;
      },
      upsert: async ({ create }) => {
        calls.push("register");
        assert.deepEqual(create.installationId, device.installationId);
        return { id: "device-id" };
      },
    },
    session: {
      create: async ({ data }) => {
        calls.push("session");
        assert.equal(data.deviceId, "device-id");
        return { id: "session-id" };
      },
    },
  };
  const db = { $transaction: (operation) => operation(tx) };
  const tokens = { issue: async () => ({ accessToken: "issued" }) };
  const sessions = new SessionService(db, tokens);
  return { calls, login: () => sessions.create("account-id", device, "password-hash") };
}

test("ROOT can register a new device and open a session without a device limit", async () => {
  const { login, calls } = loginAtDeviceLimit("ROOT");
  assert.deepEqual(await login(), { accessToken: "issued" });
  assert.deepEqual(calls, ["register", "session"]);
});

for (const role of ["ADMIN", "USER"]) {
  test(`${role} cannot add a new device when the limit is reached`, async () => {
    const { login, calls } = loginAtDeviceLimit(role);
    await assert.rejects(login, { message: "DEVICE_LIMIT" });
    assert.deepEqual(calls, ["count"]);
  });
}

test("a user at the device limit can sign in from a registered, active device", async () => {
  const { login, calls } = loginAtDeviceLimit("USER", { revokedAt: null, deleted: false });
  await login();
  assert.deepEqual(calls, ["register", "session"]);
});
