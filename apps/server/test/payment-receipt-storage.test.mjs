import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Writable } from "node:stream";
import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { PaymentReceiptStorageService } from "../node_modules/.cache/billing-tests/modules/billing/services/payment-receipt-storage.service.js";

const environment = {
  CLOUDINARY_CLOUD_NAME: "receipt-fixture",
  CLOUDINARY_API_KEY: "12345",
  CLOUDINARY_API_SECRET: "fixture-not-a-real-secret",
  CLOUDINARY_FOLDER_MODE: "dynamic",
};
const evidence = { bytes: new Uint8Array([1, 2, 3]), mime: "image/png" };
const publicId = () => `payment-receipts/${randomUUID()}`;

async function providerFixture(run, resultOverride) {
  const upload = cloudinary.uploader.upload_stream;
  const destroy = cloudinary.uploader.destroy;
  const calls = { uploads: [], deleted: [], bytes: [] };
  cloudinary.uploader.upload_stream = (options, callback) => {
    calls.uploads.push(options);
    return new Writable({
      write(chunk, _encoding, done) {
        calls.bytes.push(chunk);
        done();
      },
      final(done) {
        const id = options.folder ? `${options.folder}/${options.public_id}` : options.public_id;
        callback(undefined, {
          public_id: id,
          type: "authenticated",
          resource_type: "image",
          format: "png",
          ...resultOverride,
        });
        done();
      },
    });
  };
  cloudinary.uploader.destroy = async (id, options) => {
    calls.deleted.push({ id, options });
    return { result: "ok" };
  };
  try {
    await run(calls);
  } finally {
    cloudinary.uploader.upload_stream = upload;
    cloudinary.uploader.destroy = destroy;
  }
}

test("receipts require credentials and reject IDs outside their folder", async () => {
  const service = new PaymentReceiptStorageService({});
  await assert.rejects(service.upload(evidence), /RECEIPTS_NOT_CONFIGURED/);
  await assert.rejects(service.download(publicId(), "image/png"), /RECEIPTS_NOT_CONFIGURED/);
  await assert.rejects(service.destroy(publicId()), /RECEIPTS_NOT_CONFIGURED/);
  await assert.rejects(service.destroy(`zynema/avatars/${randomUUID()}`), /RECEIPT_DELETE_FAILED/);
  await assert.rejects(
    service.download("https://example.test/file", "image/png"),
    /RECEIPT_DOWNLOAD_FAILED/,
  );
});

test("uploads use authenticated images in payment-receipts for dynamic and legacy fixed folders", async () => {
  await providerFixture(async (calls) => {
    for (const mode of ["dynamic", "fixed"]) {
      const service = new PaymentReceiptStorageService({
        ...environment,
        CLOUDINARY_FOLDER_MODE: mode,
      });
      const id = await service.upload(evidence);
      assert.match(id, /^payment-receipts\/[0-9a-f-]{36}$/);
      const options = calls.uploads.at(-1);
      assert.equal(options.type, "authenticated");
      assert.equal(options.resource_type, "image");
      assert.equal(options.overwrite, false);
      assert.equal(options.timeout, 20_000);
      assert.equal(options.api_secret, environment.CLOUDINARY_API_SECRET);
      assert.equal(options.signature_algorithm, "sha256");
      assert.deepEqual(options.allowed_formats, ["jpg", "png", "webp"]);
      if (mode === "dynamic") assert.equal(options.asset_folder, "payment-receipts");
      else {
        assert.equal(options.folder, "payment-receipts");
        assert.equal(options.asset_folder, undefined);
      }
      assert.deepEqual(calls.bytes.at(-1), Buffer.from(evidence.bytes));
    }
    assert.equal(calls.deleted.length, 0);
  });
});

test("unexpected public delivery or upload failures do not persist a public receipt", async () => {
  await providerFixture(
    async (calls) => {
      const service = new PaymentReceiptStorageService(environment);
      await assert.rejects(service.upload(evidence), /RECEIPT_UPLOAD_FAILED/);
      assert.equal(calls.deleted.length, 1);
      assert.equal(calls.deleted[0].id, calls.uploads[0].public_id);
      assert.equal(calls.deleted[0].options.type, "upload");
    },
    { type: "upload" },
  );
  await providerFixture(async (calls) => {
    cloudinary.uploader.upload_stream = (_options, callback) =>
      new Writable({
        write(_chunk, _encoding, done) {
          done();
        },
        final(done) {
          callback({ message: "Provider unavailable; must not leak upstream details" });
          done();
        },
      });
    await assert.rejects(
      new PaymentReceiptStorageService(environment).upload(evidence),
      /RECEIPT_UPLOAD_FAILED/,
    );
    assert.equal(calls.deleted.length, 1);
  });
});

test("private download uses a short-lived signed API URL only on the server, with bounded binary response", async () => {
  const originalFetch = globalThis.fetch;
  const service = new PaymentReceiptStorageService(environment);
  const id = publicId();
  try {
    globalThis.fetch = async (url, options) => {
      const parsed = new URL(url);
      assert.equal(parsed.origin, "https://api.cloudinary.com");
      assert.equal(parsed.pathname, "/v1_1/receipt-fixture/image/download");
      assert.equal(parsed.searchParams.get("public_id"), id);
      assert.equal(parsed.searchParams.get("type"), "authenticated");
      assert.equal(parsed.searchParams.get("format"), "png");
      assert.equal(parsed.searchParams.has("api_secret"), false);
      const duration =
        Number(parsed.searchParams.get("expires_at")) - Math.floor(Date.now() / 1000);
      assert.ok(duration >= 59 && duration <= 60);
      assert.ok(parsed.searchParams.get("signature"));
      assert.equal(options.redirect, "error");
      return new Response(evidence.bytes, { headers: { "content-type": "image/png" } });
    };
    assert.deepEqual(await service.download(id, "image/png"), Buffer.from(evidence.bytes));
    for (const response of [
      new Response("upstream failure", { status: 502 }),
      new Response("not an image", { headers: { "content-type": "text/html" } }),
      new Response(new Uint8Array(5 * 1024 * 1024 + 1), {
        headers: { "content-type": "image/png" },
      }),
      new Response(new Uint8Array(), { headers: { "content-type": "image/png" } }),
    ]) {
      globalThis.fetch = async () => response;
      await assert.rejects(service.download(id, "image/png"), /RECEIPT_DOWNLOAD_FAILED/);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("orphan reconciliation pages durable provider inventory and considers only expired owned authenticated images", async () => {
  const original = cloudinary.api.resources;
  const id = publicId();
  const before = new Date(Date.now() - 90 * 86400000);
  try {
    cloudinary.api.resources = async (options) => {
      assert.equal(options.type, "authenticated");
      assert.equal(options.prefix, "payment-receipts/");
      assert.equal(options.max_results, 100);
      assert.equal(options.next_cursor, "page-2");
      const asset = {
        public_id: id,
        type: "authenticated",
        resource_type: "image",
        created_at: new Date(before.getTime() - 1).toISOString(),
      };
      return {
        resources: [
          asset,
          { ...asset, public_id: publicId(), created_at: new Date().toISOString() },
          { ...asset, public_id: "payment-receipts/manually-uploaded-unmanaged-image" },
          { ...asset, public_id: `avatars/${randomUUID()}` },
          { ...asset, type: "upload" },
        ],
        next_cursor: "page-3",
      };
    };
    const result = await new PaymentReceiptStorageService(environment).listExpiredCandidates(
      before,
      "page-2",
    );
    assert.deepEqual(result, { publicIds: [id], nextCursor: "page-3" });
  } finally {
    cloudinary.api.resources = original;
  }
});

test("retention destroys authenticated assets with invalidation and is safe to retry", async () => {
  const original = cloudinary.uploader.destroy;
  const service = new PaymentReceiptStorageService(environment);
  try {
    for (const result of ["ok", "not found"]) {
      cloudinary.uploader.destroy = async (_id, options) => {
        assert.equal(options.type, "authenticated");
        assert.equal(options.invalidate, true);
        assert.equal(options.resource_type, "image");
        return { result };
      };
      await service.destroy(publicId());
    }
    cloudinary.uploader.destroy = async () => {
      throw new Error("private upstream detail");
    };
    await assert.rejects(service.destroy(publicId()), /RECEIPT_DELETE_FAILED/);
  } finally {
    cloudinary.uploader.destroy = original;
  }
});
