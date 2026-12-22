import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { PrismaService } from "../node_modules/.cache/playback-tests/prisma/services/prisma.service.js";
import { CatalogService } from "../node_modules/.cache/playback-tests/modules/catalog/services/catalog.service.js";
import { PlaybackService } from "../node_modules/.cache/playback-tests/modules/playback/services/playback.service.js";
import { ProfilesService } from "../node_modules/.cache/playback-tests/modules/profiles/services/profiles.service.js";

// Only opt in with a migrated disposable database. Never use an application DB.
const url = process.env.PLAYBACK_TEST_DATABASE_URL;
test(
  "actual-profile admission, replacements and account locking in PostgreSQL",
  {
    skip: !url && "Set PLAYBACK_TEST_DATABASE_URL to a migrated disposable database",
  },
  async (t) => {
    const db = new PrismaService({ DATABASE_URL: url });
    const [userId, otherId, profileId, deviceId, sessionId, storageId, mediaId, fileId] =
      Array.from({ length: 8 }, randomUUID);
    const principal = { account: { id: userId, role: "USER" }, sessionId, deviceId };
    const input = { profileId, kind: "movie", id: mediaId, fileId };
    const service = new PlaybackService(db, new CatalogService(db), {
      createSource: async () => ({ url: "https://example.test/fixture.mp4", expiresIn: 7200 }),
    });
    const profiles = new ProfilesService(db);
    const start = (extra = {}) => service.authorize(principal, { ...input, ...extra });
    const clear = () => db.playbackSession.deleteMany({ where: { fileId } });

    // A real held account lock, with a second connection observed waiting for it.
    async function whileProfileChangeHoldsLock(change, operation) {
      let unlock;
      let entered;
      const gate = new Promise((resolve) => {
        unlock = resolve;
      });
      const ready = new Promise((resolve) => {
        entered = resolve;
      });
      const changing = db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
        const result = await change(tx);
        entered();
        await gate;
        return result;
      });
      // Surface a fixture error instead of waiting forever for the barrier.
      await Promise.race([
        ready,
        changing.then(() => {
          throw new Error("Missing barrier");
        }),
      ]);
      const pending = operation();
      // Install rejection handlers before polling, then propagate the outcome.
      const result = pending.then(
        (value) => ({ value }),
        (error) => ({ error }),
      );
      try {
        let blocked = false;
        for (let attempt = 0; attempt < 100; attempt += 1) {
          const [{ waiting }] = await db.$queryRaw`
          SELECT COUNT(*)::int AS waiting FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock'
            AND query LIKE 'SELECT "id" FROM "User"%FOR UPDATE%'
        `;
          if (waiting > 0) {
            blocked = true;
            break;
          }
          await delay(10);
        }
        assert.ok(blocked, "admission must wait for the account lock held by profile changes");
      } finally {
        unlock();
        await changing;
      }
      const outcome = await result;
      if (outcome.error) throw outcome.error;
      return outcome.value;
    }

    try {
      const columns = await db.$queryRaw`SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'User' AND column_name = 'maxStreams'`;
      assert.deepEqual(columns, [], "Apply the profile-based stream limit migration first");
      await db.user.create({
        data: {
          id: userId,
          name: "Playback fixture",
          email: `${userId}@example.test`,
          passwordHash: "unused",
          maxProfiles: 20,
          profiles: {
            create: [
              { id: profileId, name: "Active" },
              { name: "Deleted", deleted: true },
            ],
          },
        },
      });
      await db.user.create({
        data: {
          id: otherId,
          name: "Other fixture",
          email: `${otherId}@example.test`,
          passwordHash: "unused",
          profiles: { create: [{ name: "Other A" }, { name: "Other B" }] },
        },
      });
      await db.device.create({
        data: {
          id: deviceId,
          userId,
          installationId: randomUUID(),
          name: "Test",
          platform: "Test",
          type: "WEB",
        },
      });
      await db.session.create({
        data: {
          id: sessionId,
          userId,
          deviceId,
          refreshHash: "unused",
          expiresAt: new Date(Date.now() + 3600_000),
        },
      });
      await db.storage.create({
        data: { id: storageId, name: "Fixture", type: "LOCAL", credentials: "unused" },
      });
      await db.media.create({
        data: { id: mediaId, type: "MOVIE", originalTitle: "Playback fixture", enabled: true },
      });
      await db.mediaFile.create({
        data: {
          id: fileId,
          storageId,
          mediaId,
          key: "fixture.mp4",
          originalName: "fixture.mp4",
          extension: "mp4",
          mimeType: "video/mp4",
          size: 1n,
          origin: "EXTERNAL",
          status: "READY",
        },
      });

      await t.test(
        "one actual profile allows one stream, regardless of a cap of 20, deleted or foreign profiles",
        async () => {
          await start();
          await assert.rejects(start(), { message: "STREAM_LIMIT" });
          assert.equal(await db.playbackSession.count({ where: { fileId } }), 1);
          await clear();
        },
      );
      await t.test("simultaneous requests for the final slot cannot both succeed", async () => {
        const result = await Promise.allSettled([start(), start()]);
        assert.equal(result.filter((value) => value.status === "fulfilled").length, 1);
        assert.equal(
          result.find((value) => value.status === "rejected").reason.message,
          "STREAM_LIMIT",
        );
        await clear();
      });
      await t.test(
        "adding and deleting real profiles changes capacity without updating the user",
        async () => {
          const added = await profiles.create(userId, { name: "Second" });
          await start();
          await start();
          await assert.rejects(start(), { message: "STREAM_LIMIT" });
          await clear();
          await profiles.remove(userId, added.id);
          await start();
          await assert.rejects(start(), { message: "STREAM_LIMIT" });
          await clear();
        },
      );
      await t.test(
        "owned replacements work at capacity and failed replacements roll back retirement",
        async () => {
          const old = await start();
          const replacement = await start({ previousId: old.sessionId });
          assert.ok(
            (await db.playbackSession.findUnique({ where: { id: old.sessionId } })).endedAt,
          );
          // Simulate a lower capacity with an additional pre-existing valid stream.
          await db.playbackSession.create({
            data: { profileId, sessionId, fileId, expiresAt: new Date(Date.now() + 75_000) },
          });
          await assert.rejects(start({ previousId: replacement.sessionId }), {
            message: "STREAM_LIMIT",
          });
          assert.equal(
            (await db.playbackSession.findUnique({ where: { id: replacement.sessionId } })).endedAt,
            null,
          );
          await clear();
        },
      );
      await t.test(
        "expired, ended, deleted and inactive-session playbacks do not consume capacity",
        async () => {
          const otherSession = randomUUID();
          await db.session.create({
            data: {
              id: otherSession,
              userId,
              deviceId,
              refreshHash: "unused",
              revokedAt: new Date(),
              expiresAt: new Date(Date.now() + 3600_000),
            },
          });
          const valid = { profileId, sessionId, fileId, expiresAt: new Date(Date.now() + 75_000) };
          await db.playbackSession.createMany({
            data: [
              { ...valid, expiresAt: new Date(0) },
              { ...valid, endedAt: new Date() },
              { ...valid, deleted: true },
              { ...valid, sessionId: otherSession },
            ],
          });
          await start();
          await assert.rejects(start(), { message: "STREAM_LIMIT" });
          await clear();
        },
      );
      await t.test(
        "admission waits for profile creation and sees the committed new capacity",
        async () => {
          await start();
          const id = randomUUID();
          await whileProfileChangeHoldsLock(
            (tx) => tx.profile.create({ data: { id, userId, name: "Pending creation" } }),
            start,
          );
          await clear();
          await profiles.remove(userId, id);
        },
      );
      await t.test(
        "admission waits for profile deletion and sees the committed smaller capacity",
        async () => {
          const added = await profiles.create(userId, { name: "Pending deletion" });
          await start();
          await assert.rejects(
            whileProfileChangeHoldsLock(
              (tx) =>
                tx.profile.update({
                  where: { id: added.id },
                  data: { deleted: true, deletedAt: new Date() },
                }),
              start,
            ),
            { message: "STREAM_LIMIT" },
          );
          await clear();
        },
      );
      await t.test(
        "a target deleted after preflight is rejected again under the lock",
        async () => {
          await assert.rejects(
            whileProfileChangeHoldsLock(
              (tx) =>
                tx.profile.update({
                  where: { id: profileId },
                  data: { deleted: true, deletedAt: new Date() },
                }),
              start,
            ),
            { message: "PROFILE_NOT_FOUND" },
          );
          assert.equal(await db.playbackSession.count({ where: { fileId } }), 0);
        },
      );
    } finally {
      await clear();
      await db.watchProgress.deleteMany({
        where: { profile: { userId: { in: [userId, otherId] } } },
      });
      await db.session.deleteMany({ where: { userId: { in: [userId, otherId] } } });
      await db.device.deleteMany({ where: { userId: { in: [userId, otherId] } } });
      await db.profile.deleteMany({ where: { userId: { in: [userId, otherId] } } });
      await db.user.deleteMany({ where: { id: { in: [userId, otherId] } } });
      await db.mediaFile.deleteMany({ where: { id: fileId } });
      await db.media.deleteMany({ where: { id: mediaId } });
      await db.storage.deleteMany({ where: { id: storageId } });
      await db.$disconnect();
    }
  },
);
