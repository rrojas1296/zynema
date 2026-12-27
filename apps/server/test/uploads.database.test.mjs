import "reflect-metadata";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { PrismaService } from "../node_modules/.cache/upload-tests/prisma/services/prisma.service.js";
import { LocalStorageProvider } from "../node_modules/.cache/upload-tests/modules/storage/providers/local-storage.provider.js";
import { S3StorageProvider } from "../node_modules/.cache/upload-tests/modules/storage/providers/s3-storage.provider.js";
import { UploadsService } from "../node_modules/.cache/upload-tests/modules/uploads/services/uploads.service.js";
import { UploadLockService } from "../node_modules/.cache/upload-tests/modules/uploads/services/upload-lock.service.js";
import { UploadWorkerService } from "../node_modules/.cache/upload-tests/modules/uploads/services/upload-worker.service.js";

// Opt in ONLY with an explicitly migrated disposable database, never DATABASE_URL.
const url = process.env.UPLOADS_TEST_DATABASE_URL;
test("durable local upload recovery and pg-boss dispatch on disposable PostgreSQL", {
  skip: !url && "Set UPLOADS_TEST_DATABASE_URL to a migrated disposable PostgreSQL database",
}, async (t) => {
  assert.match(new URL(url).pathname, /test|disposable/i, "Refusing a database without a test/disposable name");
  const temporary = await mkdtemp(join(tmpdir(), "zynema-upload-db-"));
  const root = await realpath(temporary);
  const schema = `upload_test_${randomUUID().replaceAll("-", "")}`;
  const environment = {
    DATABASE_URL: url, UPLOAD_WORKER_CONCURRENCY: 2, UPLOAD_LOCK_TIMEOUT_SECONDS: 7200,
    UPLOAD_DISPATCH_SECONDS: 1, UPLOAD_INACTIVITY_HOURS: 72, UPLOAD_QUEUE_SCHEMA: schema,
  };
  const db = new PrismaService(environment);
  const locks = new UploadLockService(environment);
  const otherLocks = new UploadLockService(environment);
  const provider = new LocalStorageProvider(root, [root]);
  const storage = { operateSaved: async (_id, action) => action(provider), operateUploadRecovery: async (_id, action) => action(provider) };
  const bytes = Buffer.from("disposable upload source");
  const checksum = createHash("sha256").update(bytes).digest("hex");
  const inspection = { inspectSource: async () => ({ size: BigInt(bytes.length), inspection: { fixture: true } }) };
  const service = new UploadsService(db, storage, inspection, locks, environment);
  const otherService = new UploadsService(db, storage, inspection, otherLocks, environment);
  const [userId, otherUserId, storageId, targetId] = Array.from({ length: 4 }, randomUUID);
  const sessionIds = [];
  let worker;

  async function create() {
    const id = randomUUID();
    sessionIds.push(id);
    const input = { id, storageId, targetId, kind: "movie", folder: "", originalName: "movie.mp4", size: bytes.length };
    const result = await service.create(userId, input);
    return { id, input, result };
  }
  function request() {
    const stream = Readable.from([bytes]);
    stream.headers = { "content-type": "application/octet-stream", "content-length": String(bytes.length), "x-upload-checksum": checksum };
    return stream;
  }
  async function waitFor(id, status) {
    for (let attempt = 0; attempt < 150; attempt++) {
      const upload = await db.uploadSession.findUnique({ where: { id } });
      if (upload.status === status) return upload;
      await delay(100);
    }
    assert.fail(`Upload did not reach ${status}`);
  }

  try {
    await db.storage.create({ data: { id: storageId, name: "Upload disposable fixture", type: "LOCAL", credentials: "unused" } });
    await db.media.create({ data: { id: targetId, type: "MOVIE", originalTitle: "Upload disposable fixture" } });

    await t.test("resumable local parts survive a fresh service instance; UUID aliases share staging", async () => {
      const { id, input, result } = await create();
      assert.deepEqual(await otherService.create(userId, input), result);
      await assert.rejects(otherService.create(userId, { ...input, size: bytes.length + 1 }), /UPLOAD_ID_CONFLICT/);
      await assert.rejects(service.status(otherUserId, id), /NOT_FOUND/);
      await service.localPart(userId, id.toUpperCase(), 1, request());
      assert.equal((await otherService.status(userId, id)).parts[0].checksum, checksum);
      assert.equal((await otherService.complete(userId, id)).status, "QUEUED");
      await otherService.process(id);
      const final = await db.uploadSession.findUnique({ where: { id } });
      assert.equal(final.status, "READY");
      assert.deepEqual(await readFile(join(root, final.key)), bytes);
      await service.abort(userId, id);
      assert.equal((await service.status(userId, id)).status, "READY");
      assert.equal(await db.mediaFile.count({ where: { storageId, key: final.key } }), 1);
    });

    await t.test("independent lock pools serialize case aliases across operations", async () => {
      const { id } = await create();
      let release;
      let entered;
      const gate = new Promise((resolve) => { release = resolve; });
      const ready = new Promise((resolve) => { entered = resolve; });
      const first = locks.run(id, async () => { entered(); await gate; });
      await ready;
      let secondEntered = false;
      const second = otherLocks.run(id.toUpperCase(), async () => { secondEntered = true; });
      try {
        const snapshot = await Promise.race([
          otherService.status(userId, id),
          delay(500).then(() => assert.fail("Status blocked behind an active transfer lock")),
        ]);
        assert.equal(snapshot.status, "UPLOADING");
        await delay(100);
        assert.equal(secondEntered, false);
      } finally {
        release();
      }
      await Promise.all([first, second]);
      assert.equal(secondEntered, true);
    });

    await t.test("a lost advisory-lock connection cannot resume publication after another process cancels", async () => {
      const { id } = await create();
      await service.localPart(userId, id, 1, request());
      await service.complete(userId, id);
      const upload = await db.uploadSession.findUnique({ where: { id } });
      let release;
      let entered;
      const gate = new Promise((resolve) => { release = resolve; });
      const ready = new Promise((resolve) => { entered = resolve; });
      const publish = provider.publishParts.bind(provider);
      provider.publishParts = async (...args) => { entered(); await gate; return publish(...args); };
      const processing = service.process(id).then(() => ({ ok: true }), (error) => ({ error }));
      await ready;
      try {
        const holders = await db.$queryRaw`SELECT DISTINCT a.pid FROM pg_locks l JOIN pg_stat_activity a ON a.pid = l.pid
          WHERE l.locktype = 'advisory' AND l.granted AND a.datname = current_database()`;
        assert.equal(holders.length, 1);
        await db.$queryRaw`SELECT pg_terminate_backend(${holders[0].pid})`;
        await otherService.abort(userId, id);
        await otherService.process(id);
      } finally {
        provider.publishParts = publish;
        release();
      }
      assert.ok((await processing).error, "stale operation must fail its lock ownership check");
      const cancelled = await db.uploadSession.findUnique({ where: { id } });
      assert.equal(cancelled.status, "CANCELLED");
      assert.ok(cancelled.cleanedAt);
      assert.equal(await provider.managedExists(upload.key, bytes.length), false);
    });

    await t.test("a stale S3 initializer cannot create after cancellation swept an empty listing", async () => {
      const { id, input } = await create();
      await db.uploadSession.update({ where: { id }, data: { initialized: false, mode: "multipart" } });
      const remote = new S3StorageProvider({ type: "S3", region: "us-east-1", bucket: "unused", prefix: "", accessKey: "unused", secretKey: "unused" });
      let release;
      let entered;
      let listings = 0;
      let starts = 0;
      const gate = new Promise((resolve) => { release = resolve; });
      const ready = new Promise((resolve) => { entered = resolve; });
      remote.findUploads = async () => { if (++listings === 1) { entered(); await gate; } return []; };
      remote.startUpload = async () => { starts++; return "must-not-create"; };
      remote.discardManaged = async () => {};
      const remoteStorage = { operateSaved: async (_id, action) => action(remote), operateUploadRecovery: async (_id, action) => action(remote) };
      const stale = new UploadsService(db, remoteStorage, inspection, locks, environment);
      const recovery = new UploadsService(db, remoteStorage, inspection, otherLocks, environment);
      const initializing = stale.create(userId, input).then(() => ({ ok: true }), (error) => ({ error }));
      await ready;
      try {
        const [holder] = await db.$queryRaw`SELECT DISTINCT a.pid FROM pg_locks l JOIN pg_stat_activity a ON a.pid = l.pid
          WHERE l.locktype = 'advisory' AND l.granted AND a.datname = current_database()`;
        assert.ok(holder);
        await db.$queryRaw`SELECT pg_terminate_backend(${holder.pid})`;
        await recovery.abort(userId, id);
        await recovery.process(id);
        assert.ok((await db.uploadSession.findUnique({ where: { id } })).cleanedAt);
      } finally {
        release();
      }
      try {
        assert.ok((await initializing).error);
        assert.equal(starts, 0);
        assert.equal((await db.uploadSession.findUnique({ where: { id } })).status, "CANCELLED");
        await recovery.process(id); // safely services a re-armed cleanup intent, if any
      } finally {
        remote.destroy();
      }
    });

    await t.test("a separate pg-boss worker discovers unpublished QUEUED intents and cancellation/expiry cleanup", async () => {
      const complete = await create();
      await service.localPart(userId, complete.id, 1, request());
      await service.complete(userId, complete.id); // intentionally no enqueue from API
      const cancelled = await create();
      await service.localPart(userId, cancelled.id, 1, request());
      await service.abort(userId, cancelled.id);
      const expired = await create();
      await db.uploadSession.update({ where: { id: expired.id }, data: { expiresAt: new Date(0) } });
      worker = new UploadWorkerService(db, otherService, environment);
      await worker.onModuleInit();
      const final = await waitFor(complete.id, "READY");
      await waitFor(expired.id, "CANCELLED");
      for (let attempt = 0; attempt < 100; attempt++) {
        if ((await db.uploadSession.findUnique({ where: { id: cancelled.id } })).cleanedAt) break;
        await delay(100);
      }
      assert.ok((await db.uploadSession.findUnique({ where: { id: cancelled.id } })).cleanedAt);
      assert.equal(await provider.partExists(cancelled.id, 1, bytes.length), false);
      assert.deepEqual(await readFile(join(root, final.key)), bytes);
      const [{ count }] = await db.$queryRawUnsafe(`SELECT count(*)::int AS count FROM "${schema}".job WHERE name = 'finalize-upload'`);
      assert.ok(count > 0, "real durable pg-boss jobs were created");
    });
  } finally {
    if (worker) await worker.onModuleDestroy();
    await db.uploadPart.deleteMany({ where: { sessionId: { in: sessionIds } } });
    await db.uploadSession.deleteMany({ where: { id: { in: sessionIds } } });
    await db.mediaFile.deleteMany({ where: { storageId } });
    await db.media.deleteMany({ where: { id: targetId } });
    await db.storage.deleteMany({ where: { id: storageId } });
    await db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await Promise.all([locks.onModuleDestroy(), otherLocks.onModuleDestroy(), db.$disconnect()]);
    await rm(temporary, { recursive: true, force: true });
  }
});
