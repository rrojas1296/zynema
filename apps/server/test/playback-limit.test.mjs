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

function admission({ streams = 0, role = "USER", principalRole = role, validProfile = true } = {}) {
  const calls = [];
  const principal = { account: { id: "user", role: principalRole }, sessionId: "session" };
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
        assert.deepEqual(select, { user: { select: { role: true } } });
        assert.equal(where.userId, "user");
        assert.equal(where.id, "session");
        timing = where.AND[0].expiresAt.gt;
        return { user: { role } };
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

for (const role of ["USER", "ROOT"]) {
  test(`${role} can start a fifth stream, but not a sixth`, async () => {
    const allowed = admission({ streams: 4, role });
    await allowed.authorize();
    assert.deepEqual(allowed.calls, ["lock", "session", "profile", "count", "create", "progress"]);
    const denied = admission({ streams: 5, role });
    await assert.rejects(denied.authorize, { message: "STREAM_LIMIT" });
    assert.deepEqual(denied.calls, ["lock", "session", "profile", "count"]);
  });
}

test("only the current account role in the database can grant unlimited ADMIN streams", async () => {
  const admin = admission({ streams: 100, role: "ADMIN", principalRole: "USER" });
  await admin.authorize();
  assert.deepEqual(admin.calls, ["lock", "session", "profile", "create", "progress"]);
  const demoted = admission({ streams: 5, role: "USER", principalRole: "ADMIN" });
  await assert.rejects(demoted.authorize, { message: "STREAM_LIMIT" });
});

test("a profile deleted between initial validation and the locked transaction cannot start playback", async () => {
  const pending = admission({ role: "ADMIN", validProfile: false });
  await assert.rejects(pending.authorize, { message: "PROFILE_NOT_FOUND" });
  assert.deepEqual(pending.calls, ["lock", "session", "profile"]);
});

test("a same-session replacement retires its previous lease before counting", async () => {
  const replacement = admission({ streams: 5 });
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
