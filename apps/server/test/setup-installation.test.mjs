import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { InstallationGuard } from "../node_modules/.cache/setup-tests/modules/setup/guards/installation.guard.js";
import { SetupController } from "../node_modules/.cache/setup-tests/modules/setup/controllers/setup.controller.js";

function installationGuard(settings) {
  return new InstallationGuard({
    serverSettings: {
      findUnique: async (query) => {
        assert.deepEqual(query, { where: { singleton: true }, select: { id: true } });
        return settings;
      },
    },
  });
}

test("onboarding permits an unconfigured server without a client token", async () => {
  assert.equal(await installationGuard(null).canActivate(), true);
});

test("onboarding stays blocked after the server is configured", async () => {
  await assert.rejects(installationGuard({ id: "server" }).canActivate(), (error) => {
    assert.equal(error.getStatus(), 409);
    assert.equal(error.message, "ALREADY_CONFIGURED");
    return true;
  });
});

test("all setup endpoints retain the installation guard without a token header contract", () => {
  assert.ok(Reflect.getMetadata("__guards__", SetupController).includes(InstallationGuard));
  assert.equal(Reflect.getMetadata("swagger/apiHeaders", SetupController), undefined);
});
