import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const saved = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Admin",
  avatar: null,
  avatarGradient: ["#123456", "#234567", "#345678"],
};
globalThis.__profileIdentityTestApi = {
  get: async () => ({ data: { data: [saved] } }),
  post: async () => ({ data: { data: saved } }),
};
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "@/lib/api")
      return {
        shortCircuit: true,
        url: `data:text/javascript,export const api = globalThis.__profileIdentityTestApi`,
      };
    return next(specifier, context);
  },
});
const { profileSchema, fetchProfilesService, createProfileService } =
  await import("../src/features/profile/services/profiles.service.ts");
hooks.deregister();

test("Android response validation retains the actual saved gradient for fetch and create", async () => {
  assert.deepEqual(profileSchema.parse(saved).avatarGradient, saved.avatarGradient);
  assert.deepEqual((await fetchProfilesService())[0].avatarGradient, saved.avatarGradient);
  assert.deepEqual(
    (await createProfileService({ name: "Admin" })).avatarGradient,
    saved.avatarGradient,
  );
});

test("Android remains compatible with an old server response without gradient stops", () => {
  const { avatarGradient, ...legacy } = saved;
  assert.equal(profileSchema.parse(legacy).avatarGradient, undefined);
});
