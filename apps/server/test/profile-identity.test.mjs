import "reflect-metadata";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import pg from "pg";
import {
  avatarGradientForId,
  profileIdentity,
} from "../node_modules/.cache/profile-tests/modules/profiles/utils/profile-identity.js";
import { ProfilesService } from "../node_modules/.cache/profile-tests/modules/profiles/services/profiles.service.js";
import { UsersService } from "../node_modules/.cache/profile-tests/modules/users/services/users.service.js";
import { SetupService } from "../node_modules/.cache/profile-tests/modules/setup/services/setup.service.js";

function identity(profile) {
  assert.match(profile.id, /^[0-9a-f-]{36}$/);
  assert.deepEqual(profile.avatarGradient, avatarGradientForId(profile.id));
  assert.equal(profile.avatarGradient.length, 3);
  profile.avatarGradient.forEach((color) => assert.match(color, /^#[0-9a-f]{6}$/));
}

test("profile creation persists concrete stops; later palette copies cannot mutate them", () => {
  const a = profileIdentity({ name: "Admin" });
  const b = profileIdentity({ name: "Admin" });
  identity(a);
  identity(b);
  assert.notEqual(a.id, b.id);
  const original = [...a.avatarGradient];
  avatarGradientForId(a.id)[0] = "#ffffff";
  assert.deepEqual(a.avatarGradient, original);
});

test("profile list/create/edit return saved stops, while rename and photo edits leave them untouched", async () => {
  const saved = {
    id: randomUUID(),
    name: "Ada",
    avatar: null,
    avatarGradient: ["#134e4a", "#0f766e", "#155e75"],
  };
  const tx = {
    $queryRaw: async () => [],
    user: { findFirst: async () => ({ maxProfiles: 5, _count: { profiles: 1 } }) },
    profile: {
      create: async ({ data, select }) => {
        identity(data);
        assert.equal(data.userId, "account");
        assert.equal(select.avatarGradient, true);
        return { avatar: null, ...data };
      },
      findMany: async ({ select }) => {
        assert.equal(select.avatarGradient, true);
        return [saved];
      },
      updateManyAndReturn: async ({ data, select, where }) => {
        assert.equal(select.avatarGradient, true);
        assert.equal(where.userId, "account");
        assert.equal("avatarGradient" in data, false);
        Object.assign(saved, data);
        return [saved];
      },
    },
  };
  const service = new ProfilesService({ ...tx, $transaction: (action) => action(tx) });
  identity(await service.create("account", { name: "New" }));
  const before = [...saved.avatarGradient];
  assert.deepEqual((await service.list("account"))[0].avatarGradient, before);
  for (const avatar of ["https://example.test/photo.jpg", null]) {
    assert.deepEqual(
      (await service.edit("account", saved.id, { name: "Renamed", avatar })).avatarGradient,
      before,
    );
  }
});

const credentials = {
  name: "Admin",
  email: "admin@example.test",
  password: "A-long-test-password-123!",
  confirmation: "A-long-test-password-123!",
};

test("setup ROOT and admin-created accounts assign identity to their initial profile", async () => {
  const captured = [];
  const tx = {
    $executeRaw: async () => 0,
    serverSettings: { findUnique: async () => null, create: async () => ({ id: "server" }) },
    user: {
      create: async ({ data }) => {
        identity(data.profiles.create);
        captured.push(data.profiles.create);
        return { id: "account" };
      },
    },
    device: { create: async () => ({ id: "device" }) },
    session: { create: async () => ({ id: "session" }) },
    storage: { create: async () => ({}) },
    activityLog: { create: async () => ({}) },
  };
  const db = { $transaction: (action) => action(tx) };
  await new SetupService(
    db,
    { operate: (_, action) => action({ testConnection: async () => {} }), prepare: () => ({}) },
    { issue: async () => ({}) },
  ).complete({ admin: credentials, server: {}, storage: { credentials: {} }, device: {} });
  await new UsersService(db).create({ id: "root", role: "ROOT" }, { ...credentials, role: "USER" });
  assert.equal(captured.length, 2);
  assert.notEqual(captured[0].id, captured[1].id);
});

// Only point this at a disposable PostgreSQL database. An isolated schema is
// created and dropped; real application tables are never read or modified.
test(
  "migration preserves legacy gradients and all profile rows, with a valid database default",
  {
    skip:
      !process.env.PROFILE_TEST_DATABASE_URL &&
      "Set PROFILE_TEST_DATABASE_URL to a disposable PostgreSQL database",
  },
  async () => {
    const client = new pg.Client({ connectionString: process.env.PROFILE_TEST_DATABASE_URL });
    const schema = `profile_test_${randomUUID().replaceAll("-", "")}`;
    await client.connect();
    try {
      await client.query(`CREATE SCHEMA "${schema}"`);
      await client.query(`SET search_path TO "${schema}"`);
      await client.query(
        'CREATE TABLE "Profile" (id UUID PRIMARY KEY, name TEXT NOT NULL, avatar TEXT, deleted BOOLEAN NOT NULL DEFAULT false)',
      );
      const ids = Array.from(
        { length: 32 },
        (_, i) => `00000000-0000-4000-8000-${i.toString(16).padStart(12, "0")}`,
      );
      for (const [i, id] of ids.entries())
        await client.query(
          'INSERT INTO "Profile" (id, name, avatar, deleted) VALUES ($1, $2, $3, $4)',
          [id, i ? "User" : "ROOT", i % 2 ? "https://example.test/photo.jpg" : null, i % 3 === 0],
        );
      await client.query(
        await readFile(
          new URL(
            "../prisma/migrations/20261222000000_profile_avatar_gradient/migration.sql",
            import.meta.url,
          ),
          "utf8",
        ),
      );
      const { rows } = await client.query('SELECT * FROM "Profile" ORDER BY id');
      assert.equal(rows.length, ids.length);
      assert.equal(new Set(rows.map((row) => row.avatarGradient.join())).size, 8);
      for (const row of rows) assert.deepEqual(row.avatarGradient, avatarGradientForId(row.id));
      const original = rows[0].avatarGradient;
      const renamed = await client.query(
        'UPDATE "Profile" SET name = $1, avatar = $2 WHERE id = $3 RETURNING "avatarGradient"',
        ["Renamed", null, ids[0]],
      );
      assert.deepEqual(renamed.rows[0].avatarGradient, original);
      const inserted = await client.query(
        'INSERT INTO "Profile" (id, name) VALUES ($1, $2) RETURNING "avatarGradient"',
        [randomUUID(), "Legacy writer"],
      );
      assert.deepEqual(inserted.rows[0].avatarGradient, ["#312e81", "#6d28d9", "#a21caf"]);
      for (const invalid of [
        [],
        ["#ffffff"],
        ["red", "#000000", "#000000"],
        [null, "#000000", "#000000"],
      ])
        await assert.rejects(
          client.query('UPDATE "Profile" SET "avatarGradient" = $1 WHERE id = $2', [
            invalid,
            ids[0],
          ]),
          /Profile_avatarGradient_valid/,
        );
    } finally {
      await client.query("ROLLBACK");
      await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await client.end();
    }
  },
);
