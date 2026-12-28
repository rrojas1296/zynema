import "reflect-metadata";
import assert from "node:assert/strict";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { mkdtemp, realpath, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { ConfigModule } from "../node_modules/.cache/upload-tests/config/config.module.js";
import { PrismaModule } from "../node_modules/.cache/upload-tests/prisma/prisma.module.js";
import { PrismaService } from "../node_modules/.cache/upload-tests/prisma/services/prisma.service.js";
import { AuthModule } from "../node_modules/.cache/upload-tests/modules/auth/auth.module.js";
import { hashPassword } from "../node_modules/.cache/upload-tests/modules/auth/utils/password.js";
import { UploadsModule } from "../node_modules/.cache/upload-tests/modules/uploads/uploads.module.js";
import { UploadsService } from "../node_modules/.cache/upload-tests/modules/uploads/services/uploads.service.js";
import { UploadWorkerService } from "../node_modules/.cache/upload-tests/modules/uploads/services/upload-worker.service.js";
import { LocalStorageProvider } from "../node_modules/.cache/upload-tests/modules/storage/providers/local-storage.provider.js";
import { StorageService } from "../node_modules/.cache/upload-tests/modules/storage/services/storage.service.js";
import { ApiResponseInterceptor } from "../node_modules/.cache/upload-tests/common/interceptors/api-response.interceptor.js";
import { ApiErrorFilter } from "../node_modules/.cache/upload-tests/common/filters/api-error.filter.js";
import { ENVIRONMENT } from "../node_modules/.cache/upload-tests/config/environment.js";

const url = process.env.UPLOADS_TEST_DATABASE_URL;
test(
  "HTTP: authenticated local parts, idempotent manual targets and pg-boss/ffprobe finalization",
  { skip: !url && "Set UPLOADS_TEST_DATABASE_URL to a disposable migrated database" },
  async () => {
    assert.match(new URL(url).pathname, /test|disposable/i);
    const temporary = await mkdtemp(join(tmpdir(), "zynema-upload-http-"));
    const root = await realpath(temporary);
    Object.assign(process.env, {
      DATABASE_URL: url,
      NODE_ENV: "test",
      CORS_ORIGINS: "http://127.0.0.1",
      JWT_SECRET: randomBytes(32).toString("hex"),
      STORAGE_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
      INSTALLATION_TOKEN: randomBytes(32).toString("hex"),
      LOCAL_STORAGE_ROOTS: root,
      UPLOAD_QUEUE_SCHEMA: `http_upload_${randomUUID().replaceAll("-", "")}`,
      UPLOAD_DISPATCH_SECONDS: "1",
      CLOUDINARY_CLOUD_NAME: "",
      CLOUDINARY_API_KEY: "",
      CLOUDINARY_API_SECRET: "",
    });
    class FixtureModule {}
    Module({ imports: [ConfigModule, PrismaModule, AuthModule, UploadsModule] })(FixtureModule);
    const app = await NestFactory.create(FixtureModule, { logger: false });
    const storage = app.get(StorageService);
    const provider = new LocalStorageProvider(root, [root]);
    storage.operateSaved = async (_id, action) => action(provider);
    storage.operateUploadRecovery = async (_id, action) => action(provider);
    app.setGlobalPrefix("api");
    app.useGlobalFilters(new ApiErrorFilter());
    app.useGlobalInterceptors(new ApiResponseInterceptor());
    await app.listen(0, "127.0.0.1");
    const base = await app.getUrl(),
      db = app.get(PrismaService);
    const ids = [],
      targetId = randomUUID(),
      storageId = randomUUID(),
      uploadId = randomUUID();
    let worker;
    const request = (path, method = "GET", body, token, headers = {}) =>
      fetch(`${base}/api${path}`, {
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body && !(body instanceof Uint8Array) ? { "Content-Type": "application/json" } : {}),
          ...headers,
        },
        body:
          body === undefined ? undefined : body instanceof Uint8Array ? body : JSON.stringify(body),
      });
    try {
      const tokens = [];
      const password = "Upload-HTTP-fixture-123!";
      for (const role of ["ROOT", "ADMIN", "USER"]) {
        const user = await db.user.create({
          data: {
            name: "Upload HTTP fixture",
            email: `${randomUUID()}@example.test`,
            role,
            passwordHash: await hashPassword(password),
          },
        });
        ids.push(user.id);
        const response = await request("/auth/login", "POST", {
          email: user.email,
          password,
          device: {
            installationId: randomUUID(),
            name: "Upload test",
            platform: "browser",
            type: "WEB",
          },
        });
        assert.equal(response.status, 200);
        const session = (await response.json()).data;
        tokens.push(session.accessToken);
      }
      const [token, other, regular] = tokens;
      assert.equal((await request("/uploads")).status, 401);
      assert.equal((await request("/uploads", "GET", undefined, regular)).status, 403);
      assert.equal((await request("/uploads/history", "GET", undefined, regular)).status, 403);
      assert.equal((await request("/uploads/history?pageSize=51", "GET", undefined, token)).status, 400);
      const target = {
        operationId: targetId,
        type: "MOVIE",
        title: "Idempotent upload HTTP fixture",
        year: 2026,
      };
      const created = await Promise.all([
        request("/imports/target", "POST", target, token),
        request("/imports/target", "POST", target, token),
      ]);
      for (const response of created) {
        assert.equal(response.status, 201);
        assert.equal((await response.json()).data.id, targetId);
      }
      assert.equal(await db.media.count({ where: { id: targetId } }), 1);
      assert.equal(
        (
          await request(
            "/imports/target",
            "POST",
            { ...target, title: "Different identity" },
            token,
          )
        ).status,
        409,
      );
      await db.storage.create({
        data: { id: storageId, name: "HTTP upload fixture", type: "LOCAL", credentials: "unused" },
      });
      execFileSync("ffmpeg", [
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=c=black:s=16x16:r=1",
        "-t",
        "1",
        "-c:v",
        "mpeg4",
        "-an",
        "-y",
        join(root, "source.mp4"),
      ]);
      const bytes = await readFile(join(root, "source.mp4")),
        checksum = createHash("sha256").update(bytes).digest("hex");
      const input = {
        id: uploadId,
        storageId,
        targetId,
        kind: "movie",
        folder: "",
        originalName: "tiny.mp4",
        size: bytes.length,
        lastModified: 100,
      };
      assert.equal((await request("/uploads", "POST", input, token)).status, 201);
      assert.equal((await request(`/uploads/${uploadId}`, "GET", undefined, other)).status, 404);
      const headers = {
        "Content-Type": "application/octet-stream",
        "X-Upload-Checksum": "0".repeat(64),
      };
      assert.equal(
        (await request(`/uploads/${uploadId}/parts/1`, "PUT", bytes, token, headers)).status,
        422,
      );
      assert.equal(await db.uploadPart.count({ where: { sessionId: uploadId } }), 0);
      const put = await request(`/uploads/${uploadId}/parts/1`, "PUT", bytes, token, {
        ...headers,
        "X-Upload-Checksum": checksum,
      });
      assert.equal(put.status, 200);
      const status = (await (await request(`/uploads/${uploadId}`, "GET", undefined, token)).json())
        .data;
      assert.equal(status.parts[0].checksum, checksum);
      const queued = await request(`/uploads/${uploadId}/complete`, "POST", null, token);
      assert.equal(queued.status, 201);
      assert.equal((await queued.json()).data.status, "QUEUED");
      worker = new UploadWorkerService(db, app.get(UploadsService), app.get(ENVIRONMENT));
      await worker.onModuleInit();
      let final;
      for (let i = 0; i < 150; i++) {
        final = await db.uploadSession.findUnique({ where: { id: uploadId } });
        if (final.status === "READY") break;
        await delay(100);
      }
      assert.equal(final.status, "READY", final.error ?? "Worker failed to finalize");
      assert.deepEqual(await readFile(join(root, final.key)), bytes);
      assert.equal(
        await db.mediaFile.count({ where: { storageId, key: final.key, status: "READY" } }),
        1,
      );
      assert.equal((await request(`/uploads/${uploadId}`, "DELETE", undefined, token)).status, 204);
      assert.deepEqual(await readFile(join(root, final.key)), bytes);

      const newer = randomUUID(), foreign = randomUUID();
      await db.uploadSession.createMany({ data: [
        { id: newer, userId: ids[0], originalName: "TINY-100%.mp4" },
        { id: foreign, userId: ids[1], originalName: "tiny-private.mp4" },
      ].map((row) => ({
        ...row, storageId, key: `movies/${row.id}.mp4`, size: BigInt(bytes.length), status: "READY",
        mode: "local", kind: "episode", initialized: true, sourceComplete: true, cleanedAt: new Date(),
        createdAt: new Date(Date.now() + 10_000), expiresAt: new Date(),
      })) });
      const listing = async (path, bearer = token) => {
        const response = await request(path, "GET", undefined, bearer);
        assert.equal(response.status, 200);
        return (await response.json()).data;
      };
      const search = "/uploads/history?q=TiNy&status=READY&mode=local&pageSize=1";
      const first = await listing(search);
      assert.equal(first.total, 2);
      assert.equal(first.pages, 2);
      assert.deepEqual(first.items.map(({ id }) => id), [newer]);
      assert.equal(Object.hasOwn(first.items[0], "parts"), false);
      assert.deepEqual((await listing(`${search}&page=2`)).items.map(({ id }) => id), [uploadId]);
      assert.deepEqual((await listing(`${search}&kind=episode`)).items.map(({ id }) => id), [newer]);
      assert.deepEqual((await listing("/uploads/history?q=%25")).items.map(({ id }) => id), [newer]);
      assert.deepEqual((await listing(`/uploads/history?q=${uploadId}`)).items.map(({ id }) => id), [uploadId]);
      assert.deepEqual((await listing(search, other)).items.map(({ id }) => id), [foreign]);
      assert.deepEqual(await listing("/uploads"), []);
      assert.deepEqual((await listing(`/uploads?watch=${uploadId},${foreign}`)).map(({ id }) => id), [uploadId]);
    } finally {
      try {
        if (worker) await worker.onModuleDestroy();
        await db.uploadSession.deleteMany({ where: { storageId } });
        await db.mediaFile.deleteMany({ where: { storageId } });
        await db.mediaTranslation.deleteMany({ where: { mediaId: targetId } });
        await db.mediaGenre.deleteMany({ where: { mediaId: targetId } });
        await db.media.deleteMany({ where: { id: targetId } });
        await db.storage.deleteMany({ where: { id: storageId } });
        await db.session.deleteMany({ where: { userId: { in: ids } } });
        await db.device.deleteMany({ where: { userId: { in: ids } } });
        await db.profile.deleteMany({ where: { userId: { in: ids } } });
        await db.userPreference.deleteMany({ where: { userId: { in: ids } } });
        await db.activityLog.deleteMany({ where: { userId: { in: ids } } });
        await db.user.deleteMany({ where: { id: { in: ids } } });
      } finally {
        await app.close();
        await rm(root, { recursive: true, force: true });
      }
    }
  },
);
