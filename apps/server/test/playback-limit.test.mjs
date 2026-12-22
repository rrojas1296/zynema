import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { PlaybackService } from "../node_modules/.cache/playback-tests/modules/playback/services/playback.service.js";
import { ProfilesService } from "../node_modules/.cache/playback-tests/modules/profiles/services/profiles.service.js";
import {
  newUserSchema,
  editUserSchema,
} from "../node_modules/.cache/playback-tests/modules/users/schemas/users.schemas.js";
import { activeSession } from "../node_modules/.cache/playback-tests/modules/auth/utils/session-account.js";

function admission({ profiles = 1, streams = 0, role = "USER", validProfile = true } = {}) {
  const calls = [];
  const principal = { account: { id: "user", role }, sessionId: "session" };
  const input = { kind: "movie", id: "movie", fileId: "file", profileId: "profile" };
  let timing;
  const tx = {
    $queryRaw: async (sql, userId) => {
      calls.push("lock");
      assert.match(sql.join("?"), /FROM "User".*FOR UPDATE/);
      assert.equal(userId, "user");
    },
    session: {
      findFirst: async ({ select, where }) => {
        calls.push("session");
        assert.deepEqual(select, {
          user: { select: { _count: { select: { profiles: { where: { deleted: false } } } } } },
        });
        assert.equal(where.userId, "user");
        assert.equal(where.id, "session");
        timing = where.AND[0].expiresAt.gt;
        // The old settings deliberately disagree with the actual profile count.
        return { user: { maxProfiles: 20, maxStreams: 20, _count: { profiles } } };
      },
    },
    profile: {
      findFirst: async ({ where }) => {
        calls.push("profile");
        assert.deepEqual(where, { id: "profile", userId: "user", deleted: false });
        return validProfile ? { id: "profile" } : null;
      },
    },
    playbackSession: {
      updateMany: async ({ where }) => {
        calls.push("retire");
        assert.deepEqual(where, {
          id: input.previousId,
          profileId: "profile",
          sessionId: "session",
          endedAt: null,
        });
        streams -= 1;
        return { count: 1 };
      },
      count: async ({ where }) => {
        calls.push("count");
        assert.deepEqual(where, {
          deleted: false,
          endedAt: null,
          expiresAt: { gt: timing },
          profile: { userId: "user", deleted: false },
          session: activeSession(timing),
        });
        return streams;
      },
      create: async ({ data }) => {
        calls.push("create");
        assert.equal(data.profileId, "profile");
        streams += 1;
      },
    },
    watchProgress: {
      findFirst: async () => {
        calls.push("progress");
        return null;
      },
    },
  };
  const db = {
    $transaction: (action) => action(tx),
    mediaFile: { findFirst: async () => ({ id: "file" }) },
  };
  const service = new PlaybackService(
    db,
    { requireProfile: async () => "profile" },
    {
      createSource: async () => ({ url: "https://example.test/movie", expiresIn: 7200 }),
    },
  );
  return { calls, input, authorize: () => service.authorize(principal, input) };
}

for (const role of ["USER", "ADMIN", "ROOT"]) {
  test(`${role} admission uses actual profiles, not maxProfiles or a legacy maxStreams`, async () => {
    const allowed = admission({ profiles: 5, streams: 4, role });
    await allowed.authorize();
    assert.deepEqual(allowed.calls, ["lock", "session", "profile", "count", "create", "progress"]);
    const denied = admission({ profiles: 1, streams: 1, role });
    await assert.rejects(denied.authorize, { message: "STREAM_LIMIT" });
    assert.deepEqual(denied.calls, ["lock", "session", "profile", "count"]);
  });
}

test("zero actual profiles never receive an implicit one-stream allowance", async () => {
  await assert.rejects(admission({ profiles: 0 }).authorize, { message: "STREAM_LIMIT" });
});

test("a profile deleted between initial validation and the locked transaction cannot start playback", async () => {
  const pending = admission({ profiles: 1, validProfile: false });
  await assert.rejects(pending.authorize, { message: "PROFILE_NOT_FOUND" });
  assert.deepEqual(pending.calls, ["lock", "session", "profile"]);
});

test("a same-session replacement retires its previous lease before counting", async () => {
  const replacement = admission({ profiles: 1, streams: 1 });
  replacement.input.previousId = "previous";
  await replacement.authorize();
  assert.deepEqual(replacement.calls, [
    "lock",
    "session",
    "profile",
    "retire",
    "count",
    "create",
    "progress",
  ]);
});

test("profile deletion uses the same account lock and preserves scoped soft deletion", async () => {
  const calls = [];
  const tx = {
    $queryRaw: async (sql, userId) => {
      assert.match(sql.join("?"), /FROM "User".*FOR UPDATE/);
      assert.equal(userId, "user");
      calls.push("lock");
    },
    profile: {
      updateMany: async ({ where, data }) => {
        calls.push("delete");
        assert.deepEqual(where, { id: "profile", userId: "user", deleted: false });
        assert.equal(data.deleted, true);
        assert.ok(data.deletedAt instanceof Date);
        return { count: 1 };
      },
    },
  };
  await new ProfilesService({ $transaction: (action) => action(tx) }).remove("user", "profile");
  assert.deepEqual(calls, ["lock", "delete"]);
});

test("user creation and editing no longer accept an independent stream setting", () => {
  const input = {
    name: "Test",
    email: "test@example.test",
    role: "USER",
    suspended: false,
    mustChangePassword: true,
    maxProfiles: 5,
    maxDevices: 5,
    password: "A-long-test-password-123!",
    confirmation: "A-long-test-password-123!",
  };
  const parsed = newUserSchema.parse(input);
  assert.equal("maxStreams" in parsed, false);
  assert.equal("maxStreams" in newUserSchema.parse({ ...input, maxStreams: 20 }), false);
  assert.deepEqual(editUserSchema.parse({ maxStreams: 20, maxProfiles: 3 }), { maxProfiles: 3 });
});
