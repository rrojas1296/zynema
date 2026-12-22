import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { profileGradient as web } from "../src/features/profiles/utils/profile-gradient.ts";
import { profileGradient as mobile } from "../../mobile/src/features/profile/utils/profile-gradient.ts";
import { profileGradient as tv } from "../../tv/src/features/profiles/utils/profile-gradient.ts";
import { avatarGradientForId } from "../../server/src/modules/profiles/utils/profile-identity.ts";

const renderers = [web, mobile, tv];
const id = "00000000-0000-4000-8000-000000000001";

test("all platforms prefer the saved DB colors, not a new calculation from ID or name", () => {
  const saved = Object.freeze(["#123456", "#234567", "#345678"]);
  assert.notDeepEqual(saved, avatarGradientForId(id));
  for (const render of renderers) {
    assert.deepEqual(render(id, saved), saved);
    assert.deepEqual(render("another-id", saved), saved);
  }
});

test("legacy fallback matches the server and all platforms across all eight palettes", () => {
  const seen = new Set();
  for (let i = 0; i < 64; i++) {
    const profileId = `00000000-0000-4000-8000-${i.toString(16).padStart(12, "0")}`;
    const expected = avatarGradientForId(profileId);
    seen.add(expected.join());
    for (const render of renderers) {
      assert.deepEqual(render(profileId), expected);
      for (const invalid of [
        null,
        [],
        ["red", "blue", "green"],
        ["#000000"],
        ["#000000", null, "#000000"],
        "bad",
        {},
      ])
        assert.deepEqual(render(profileId, invalid), expected);
    }
  }
  assert.equal(seen.size, 8);
});

test("every avatar surface forwards persisted stops, including edit preview and broken TV photos", async () => {
  const root = new URL("../../../", import.meta.url);
  for (const path of [
    "apps/web/src/features/profiles/pages/profiles-page.tsx",
    "apps/web/src/features/account/pages/account-profiles-page.tsx",
    "apps/web/src/features/admin/pages/admin-user-profiles-page.tsx",
    "apps/web/src/features/profiles/pages/profile-form-page.tsx",
    "apps/web/src/features/profiles/components/profile-avatar-field.tsx",
    "apps/mobile/src/features/profile/screens/profiles-screen.tsx",
    "apps/mobile/src/features/profile/screens/profile-screen.tsx",
  ])
    assert.match(await readFile(new URL(path, root), "utf8"), /avatarGradient=\{/);
  const portrait = await readFile(
    new URL("apps/tv/src/features/profiles/components/profile-portrait.tsx", root),
    "utf8",
  );
  assert.match(portrait, /profileGradient\(profile.id, profile.avatarGradient\)/);
  assert.match(portrait, /onError=\{\(\) => setFailed\(src\)\}/);
  assert.doesNotMatch(portrait, /return <Artwork/);
  const schema = await readFile(
    new URL("apps/mobile/src/features/profile/services/profiles.service.ts", root),
    "utf8",
  );
  assert.match(schema, /avatarGradient: z.array\(z.string\(\)\).optional\(\)/);
});
