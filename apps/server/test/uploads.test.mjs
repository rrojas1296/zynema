import "reflect-metadata";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { test } from "node:test";
import { LocalStorageProvider } from "../node_modules/.cache/upload-tests/modules/storage/providers/local-storage.provider.js";
import { S3StorageProvider } from "../node_modules/.cache/upload-tests/modules/storage/providers/s3-storage.provider.js";
import {
  UploadsService,
  uploadInput,
} from "../node_modules/.cache/upload-tests/modules/uploads/services/uploads.service.js";

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const bytes = Buffer.from("verified movie source");
const guard = { assertHeld: async () => {}, signal: new AbortController().signal };
const environment = { UPLOAD_INACTIVITY_HOURS: 72 };

async function localFixture(t) {
  const temporary = await mkdtemp(join(tmpdir(), "zynema-uploads-"));
  const root = await realpath(temporary);
  t.after(() => rm(temporary, { recursive: true, force: true }));
  return { root, provider: new LocalStorageProvider(root, [root]), id: randomUUID() };
}

function lockFixture() {
  const pending = new Map();
  return {
    async run(id, action) {
      id = id.toLowerCase();
      const previous = pending.get(id) ?? Promise.resolve();
      const operation = previous.catch(() => {}).then(() => action(guard));
      pending.set(id, operation);
      try {
        return await operation;
      } finally {
        if (pending.get(id) === operation) pending.delete(id);
      }
    },
  };
}

function serviceFixture(provider, overrides = {}) {
  const id = randomUUID();
  const state = {
    upload: {
      id,
      userId: randomUUID(),
      storageId: randomUUID(),
      targetId: randomUUID(),
      key: `movies/${randomUUID()}.mp4`,
      kind: "movie",
      folder: "",
      originalName: "movie.mp4",
      size: BigInt(bytes.length),
      partSize: 67108864,
      mode: provider instanceof S3StorageProvider ? "multipart" : "local",
      uploadId: "multipart-id",
      initialized: true,
      sourceComplete: false,
      legacy: false,
      cleanedAt: null,
      status: "UPLOADING",
      error: null,
      lastModified: null,
      expiresAt: new Date(Date.now() + 3600_000),
      createdAt: new Date(),
      updatedAt: new Date(),
      parts: [{ number: 1, size: bytes.length, checksum: sha(bytes), etag: '"etag"' }],
    },
    file: { status: "UPLOADING", deleted: false },
    failReadyAck: false,
  };
  const match = (record, where = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (["storageId_key", "storageId", "key", "id"].includes(key)) return true;
      if (value && typeof value === "object" && "not" in value) return record[key] !== value.not;
      if (value && typeof value === "object" && "in" in value)
        return value.in.includes(record[key]);
      return record[key] === value;
    });
  const snapshot = () => structuredClone(state.upload);
  const db = {
    uploadSession: {
      findFirst: async ({ where }) =>
        state.upload && match(state.upload, where) ? snapshot() : null,
      findUnique: async () => state.upload && snapshot(),
      findMany: async () => (state.upload ? [snapshot()] : []),
      create: async ({ data }) => {
        state.upload = { ...state.upload, ...data, parts: [] };
        return snapshot();
      },
      update: async ({ where, data }) => {
        if (!match(state.upload, where)) throw new Error("Record not found");
        Object.assign(state.upload, data, { updatedAt: new Date() });
        return snapshot();
      },
      updateMany: async ({ where, data }) => {
        if (!match(state.upload, where)) return { count: 0 };
        Object.assign(state.upload, data);
        return { count: 1 };
      },
    },
    uploadPart: {
      upsert: async ({ create, update }) => {
        const part = state.upload.parts.find((part) => part.number === create.number);
        if (part) Object.assign(part, update);
        else state.upload.parts.push(create);
      },
      deleteMany: async ({ where }) => {
        state.upload.parts = state.upload.parts.filter(
          (part) => !where.number.in.includes(part.number),
        );
      },
    },
    mediaFile: {
      findUnique: async () => structuredClone(state.file),
      create: async ({ data }) => {
        state.file = { ...data, deleted: false };
        return state.file;
      },
      update: async ({ where, data }) => {
        if (!match(state.file, where)) throw new Error("Record not found");
        Object.assign(state.file, data);
        return state.file;
      },
      updateMany: async ({ where, data }) => {
        if (!match(state.file, where)) return { count: 0 };
        Object.assign(state.file, data);
        return { count: 1 };
      },
    },
    media: { findFirst: async () => ({ id: state.upload.targetId }) },
    storage: { findFirst: async () => ({ type: state.upload.mode === "local" ? "LOCAL" : "S3" }) },
    $transaction: async (operations) => {
      const result = await Promise.all(operations);
      if (state.failReadyAck && state.upload.status === "READY") {
        state.failReadyAck = false;
        throw new Error("Commit acknowledgement lost");
      }
      return result;
    },
  };
  const storage = {
    operateSaved: async (_id, action) => action(provider),
    operateUploadRecovery: async (_id, action) => action(provider),
  };
  const inspection = {
    inspectSource: async () => ({ size: BigInt(bytes.length), inspection: {} }),
    ...overrides,
  };
  return {
    state,
    db,
    storage,
    inspection,
    service: new UploadsService(db, storage, inspection, lockFixture(), environment),
  };
}

function remoteFixture() {
  const provider = new S3StorageProvider({
    type: "S3",
    region: "us-east-1",
    bucket: "fixture",
    prefix: "",
    accessKey: "unused",
    secretKey: "unused",
  });
  const remote = { complete: false, completions: 0, deletes: 0, aborted: [], pending: [] };
  provider.completedUpload = async () => remote.complete;
  provider.listParts = async () => [
    { number: 1, size: bytes.length, checksum: sha(bytes), etag: '"etag"' },
  ];
  provider.findUploads = async () => remote.pending;
  provider.abortUpload = async (_key, id) => remote.aborted.push(id);
  provider.discardManaged = async () => {
    remote.deletes++;
  };
  provider.completeUpload = async () => {
    remote.completions++;
    remote.complete = true;
  };
  return { provider, remote };
}

test("local chunks reject truncated, oversized, mismatched and interrupted streams without confirming partial files", async (t) => {
  const { root, provider, id } = await localFixture(t);
  for (const [source, size, checksum] of [
    [Readable.from([bytes.subarray(1)]), bytes.length, sha(bytes)],
    [Readable.from([bytes]), bytes.length - 1, sha(bytes)],
    [Readable.from([bytes]), bytes.length, "0".repeat(64)],
    [
      Readable.from(
        (async function* () {
          yield bytes.subarray(0, 3);
          throw new Error("Disconnected");
        })(),
      ),
      bytes.length,
      sha(bytes),
    ],
  ]) {
    await assert.rejects(provider.writePart(id, 1, source, size, checksum));
    assert.equal(await provider.partExists(id, 1, bytes.length), false);
    assert.deepEqual(await readdir(join(root, "..zynema-uploads", id)), []);
  }
  await provider.writePart(id, 1, Readable.from([bytes]), bytes.length, sha(bytes));
  await provider.writePart(id, 1, Readable.from([bytes]), bytes.length, sha(bytes));
  assert.equal(await provider.partExists(id, 1, bytes.length), true);
  assert.deepEqual(await readFile(join(root, "..zynema-uploads", id, "1")), bytes);
});

test("local assembly verifies each part and publishes atomically without replacing a different existing object", async (t) => {
  const { root, provider, id } = await localFixture(t);
  await provider.writePart(id, 1, Readable.from([bytes]), bytes.length, sha(bytes));
  const manifest = [{ number: 1, size: bytes.length, checksum: sha(bytes) }];
  await provider.publishParts(id, "movies/final.mp4", manifest);
  await provider.publishParts(id, "movies/final.mp4", manifest); // lost publication acknowledgement
  assert.deepEqual(await readFile(join(root, "movies/final.mp4")), bytes);
  await writeFile(join(root, "movies/final.mp4"), "different");
  await assert.rejects(
    provider.publishParts(id, "movies/final.mp4", manifest),
    /Existing upload object mismatch/,
  );
  assert.equal(await readFile(join(root, "movies/final.mp4"), "utf8"), "different");
  await writeFile(join(root, "..zynema-uploads", id, "1"), Buffer.alloc(bytes.length));
  await assert.rejects(
    provider.publishParts(id, "movies/never.mp4", manifest),
    /checksum mismatch/,
  );
  assert.equal(await provider.managedExists("movies/never.mp4", bytes.length), false);
});

test("local staging and publication refuse symlinks and roots outside the allowlist", async (t) => {
  const { root, provider, id } = await localFixture(t);
  const outside = await mkdtemp(join(tmpdir(), "zynema-outside-"));
  t.after(() => rm(outside, { recursive: true, force: true }));
  await symlink(outside, join(root, "..zynema-uploads"));
  await assert.rejects(
    provider.writePart(id, 1, Readable.from([bytes]), bytes.length, sha(bytes)),
    /INVALID_STORAGE_PATH/,
  );
  assert.deepEqual(await readdir(outside), []);
  await assert.rejects(
    new LocalStorageProvider(outside, [root]).existingPath(""),
    /LOCAL_STORAGE_NOT_ALLOWED/,
  );
  await assert.rejects(
    new LocalStorageProvider("/", ["/"]).existingPath(""),
    /LOCAL_STORAGE_NOT_ALLOWED/,
  );
});

test("local lock-loss guard prevents publishing a staged chunk or assembled object", async (t) => {
  const { root, provider, id } = await localFixture(t);
  const lost = {
    ...guard,
    assertHeld: async () => {
      throw new Error("Lock lost");
    },
  };
  await assert.rejects(
    provider.writePart(id, 1, Readable.from([bytes]), bytes.length, sha(bytes), lost),
    /Lock lost/,
  );
  assert.equal(await provider.partExists(id, 1, bytes.length), false);
  await provider.writePart(id, 1, Readable.from([bytes]), bytes.length, sha(bytes));
  await assert.rejects(
    provider.publishParts(
      id,
      "movies/final.mp4",
      [{ number: 1, size: bytes.length, checksum: sha(bytes) }],
      lost,
    ),
    /Lock lost/,
  );
  assert.deepEqual(await readdir(join(root, "movies")), []);
});

test("legacy local PUT streams bounded chunks, retains only verified parts after truncation, and queues inspection", async (t) => {
  const { provider, root } = await localFixture(t);
  const { service, state } = serviceFixture(provider);
  Object.assign(state.upload, { parts: [], partSize: 8, uploadId: null });
  function request(chunks) {
    const stream = Readable.from(chunks);
    stream.headers = {
      "content-type": "application/octet-stream",
      "content-length": String(bytes.length),
    };
    return stream;
  }
  await assert.rejects(
    service.local(state.upload.userId, state.upload.id, request([bytes.subarray(0, 13)])),
    /UPLOAD_INVALID_SIZE/,
  );
  assert.equal(state.upload.status, "UPLOADING");
  assert.equal(state.upload.parts.length, 1);
  const result = await service.local(
    state.upload.userId,
    state.upload.id,
    request([bytes.subarray(0, 5), bytes.subarray(5, 17), bytes.subarray(17)]),
  );
  assert.equal(result.status, "QUEUED");
  assert.deepEqual(
    result.parts.map(({ number, size }) => ({ number, size })),
    [
      { number: 1, size: 8 },
      { number: 2, size: 8 },
      { number: 3, size: bytes.length - 16 },
    ],
  );
  await service.process(state.upload.id);
  assert.equal(state.upload.status, "READY");
  assert.deepEqual(await readFile(join(root, state.upload.key)), bytes);
});

test("S3 manifest pagination and completion bind ETag, size and SHA256 to acknowledgements", async () => {
  const { provider } = remoteFixture();
  const calls = [];
  provider.client.send = async (command) => {
    calls.push(command);
    if (command.constructor.name === "ListPartsCommand")
      return command.input.PartNumberMarker
        ? {
            Parts: [
              {
                PartNumber: 2,
                Size: 1,
                ETag: "second",
                ChecksumSHA256: Buffer.from(sha("b"), "hex").toString("base64"),
              },
            ],
          }
        : {
            Parts: [
              {
                PartNumber: 1,
                Size: 1,
                ETag: "first",
                ChecksumSHA256: Buffer.from(sha("a"), "hex").toString("base64"),
              },
            ],
            IsTruncated: true,
            NextPartNumberMarker: "1",
          };
    return {};
  };
  delete provider.listParts;
  delete provider.completeUpload;
  const manifest = await provider.listParts("key", "upload");
  assert.deepEqual(
    manifest.map((part) => part.number),
    [1, 2],
  );
  await provider.completeUpload("key", "upload", 2, 1, manifest);
  assert.equal(calls.at(-1).constructor.name, "CompleteMultipartUploadCommand");
  await assert.rejects(
    provider.completeUpload("key", "upload", 2, 1, [
      { ...manifest[0], etag: "changed" },
      manifest[1],
    ]),
    /Unexpected multipart manifest/,
  );
  provider.destroy();
});

test("S3 signatures carry the requested SHA256 without making a provider request", async () => {
  const { provider } = remoteFixture();
  const url = new URL(await provider.signPart("key.mp4", "upload", 1, bytes.length, sha(bytes)));
  assert.equal(
    url.searchParams.get("x-amz-checksum-sha256"),
    Buffer.from(sha(bytes), "hex").toString("base64"),
  );
  assert.equal(url.searchParams.get("partNumber"), "1");
  provider.destroy();
});

test("create input is UUID-normalized, size bounded and lastModified optional", () => {
  const input = {
    id: randomUUID().toUpperCase(),
    storageId: randomUUID(),
    targetId: randomUUID(),
    kind: "movie",
    originalName: "movie.mp4",
    size: bytes.length,
  };
  assert.equal(uploadInput.parse(input).id, input.id.toLowerCase());
  assert.equal(uploadInput.parse(input).lastModified, undefined);
  assert.equal(uploadInput.safeParse({ ...input, size: 67108864 * 1024 + 1 }).success, false);
  assert.equal(uploadInput.safeParse({ ...input, originalName: "../movie.mp4" }).success, false);
});

test("create is idempotent for identical input, rejects conflicts/foreign ownership, and records intent before S3 creation", async () => {
  const { provider, remote } = remoteFixture();
  const { service, state, db } = serviceFixture(provider);
  const original = structuredClone(state.upload);
  const input = {
    id: original.id,
    storageId: original.storageId,
    targetId: original.targetId,
    folder: "",
    kind: "movie",
    originalName: "movie.mp4",
    size: bytes.length,
  };
  state.upload = null;
  db.media.findFirst = async () => ({ id: original.targetId });
  db.storage.findFirst = async () => ({ type: "S3" });
  db.uploadSession.create = async ({ data }) => {
    state.upload = { ...original, ...data, parts: [], initialized: false, uploadId: null };
    return structuredClone(state.upload);
  };
  provider.startUpload = async () => {
    assert.ok(state.upload, "durable intent exists before external create");
    remote.pending = ["recovered-upload"];
    throw new Error("Create acknowledgement lost");
  };
  await assert.rejects(service.create(original.userId, input), /Create acknowledgement lost/);
  assert.equal(state.upload.initialized, false);
  assert.deepEqual(await service.create(original.userId, input), {
    id: original.id,
    mode: "multipart",
    partSize: 67108864,
  });
  assert.equal(state.upload.uploadId, "recovered-upload");
  await service.create(original.userId, input);
  await assert.rejects(
    service.create(original.userId, { ...input, size: bytes.length + 1 }),
    /UPLOAD_ID_CONFLICT/,
  );
  await assert.rejects(service.create(randomUUID(), input), /UPLOAD_ID_CONFLICT/);
  provider.destroy();
});

test("S3 ACK checks provider SHA256; status drops overwritten or unknown parts", async () => {
  const { provider } = remoteFixture();
  const { service, state } = serviceFixture(provider);
  await assert.rejects(
    service.confirm(state.upload.userId, state.upload.id, 1, "0".repeat(64)),
    /UPLOAD_PART_CONFLICT/,
  );
  state.upload.parts = [];
  await assert.rejects(
    service.confirm(state.upload.userId, state.upload.id, 1, "0".repeat(64)),
    /UPLOAD_CHECKSUM_MISMATCH/,
  );
  await assert.rejects(
    service.sign(state.upload.userId, state.upload.id, 1),
    /UPLOAD_INVALID_CHECKSUM/,
  );
  await service.confirm(state.upload.userId, state.upload.id, 1, sha(bytes));
  provider.listParts = async () => [
    { number: 1, size: bytes.length, checksum: sha(bytes), etag: '"overwritten"' },
  ];
  const result = await service.status(state.upload.userId, state.upload.id);
  assert.deepEqual(result.parts, []);
  await assert.rejects(service.complete(state.upload.userId, state.upload.id), /UPLOAD_INCOMPLETE/);
  await assert.rejects(service.status(randomUUID(), state.upload.id), /NOT_FOUND/);
  provider.destroy();
});

test("complete persists QUEUED promptly and repeated complete is safe; worker inspects separately", async () => {
  const { provider, remote } = remoteFixture();
  let inspections = 0;
  const { service, state } = serviceFixture(provider, {
    inspectSource: async () => {
      inspections++;
      return { size: BigInt(bytes.length) };
    },
  });
  const first = await service.complete(state.upload.userId, state.upload.id);
  assert.equal(first.status, "QUEUED");
  assert.equal(first.size, String(bytes.length));
  assert.equal(first.parts[0].checksum.length, 64);
  assert.equal(inspections, 0);
  assert.equal((await service.complete(state.upload.userId, state.upload.id)).status, "QUEUED");
  await service.process(state.upload.id);
  assert.equal(state.upload.status, "READY");
  assert.equal(remote.completions, 1);
  await service.process(state.upload.id);
  assert.equal(remote.completions, 1);
  provider.destroy();
});

test("worker reconciles a lost S3 completion acknowledgement before retrying completion", async () => {
  const { provider, remote } = remoteFixture();
  const { service, state } = serviceFixture(provider);
  state.upload.status = "QUEUED";
  provider.completeUpload = async () => {
    remote.completions++;
    remote.complete = true;
    throw new Error("S3 ACK lost");
  };
  await assert.rejects(service.process(state.upload.id), /S3 ACK lost/);
  assert.equal(state.upload.status, "ERROR");
  assert.equal(state.upload.sourceComplete, false);
  assert.equal(remote.deletes, 0);
  await service.retry(state.upload.userId, state.upload.id);
  await service.process(state.upload.id);
  assert.equal(state.upload.status, "READY");
  assert.equal(remote.completions, 1);
  provider.destroy();
});

test("inspection failure retains complete sources and manifests; retry reaches READY", async () => {
  const { provider, remote } = remoteFixture();
  const { service, state, inspection } = serviceFixture(provider, {
    inspectSource: async () => {
      throw new Error("ffprobe failed");
    },
  });
  state.upload.status = "QUEUED";
  await assert.rejects(service.process(state.upload.id), /ffprobe failed/);
  assert.equal(state.upload.status, "ERROR");
  assert.equal(state.upload.sourceComplete, true);
  assert.equal(state.upload.parts.length, 1);
  assert.equal(remote.deletes, 0);
  inspection.inspectSource = async () => ({ size: BigInt(bytes.length) });
  await service.retry(state.upload.userId, state.upload.id);
  await service.process(state.upload.id);
  assert.equal(state.upload.status, "READY");
  assert.equal(remote.completions, 1);
  provider.destroy();
});

test("ambiguous READY commit never deletes or downgrades a READY source", async () => {
  const { provider, remote } = remoteFixture();
  const { service, state } = serviceFixture(provider);
  state.upload.status = "QUEUED";
  state.failReadyAck = true;
  await assert.rejects(service.process(state.upload.id), /Commit acknowledgement lost/);
  assert.equal(state.upload.status, "READY");
  assert.equal(state.file.status, "READY");
  assert.equal(remote.deletes, 0);
  await service.abort(state.upload.userId, state.upload.id);
  await service.process(state.upload.id);
  assert.equal(remote.deletes, 0);
  provider.destroy();
});

test("cancellation is persisted first, cleaned by worker, terminal/idempotent, and refuses further writes", async () => {
  const { provider, remote } = remoteFixture();
  const { service, state } = serviceFixture(provider);
  await service.abort(state.upload.userId, state.upload.id);
  assert.equal(state.upload.status, "CANCELLED");
  assert.equal(remote.deletes, 0);
  await service.abort(state.upload.userId, state.upload.id);
  await service.process(state.upload.id);
  await service.process(state.upload.id);
  assert.equal(remote.deletes, 1);
  assert.ok(state.upload.cleanedAt);
  await assert.rejects(
    service.sign(state.upload.userId, state.upload.id, 1, sha(bytes)),
    /UPLOAD_NOT_WRITABLE/,
  );
  await assert.rejects(service.retry(state.upload.userId, state.upload.id), /UPLOAD_NOT_RETRYABLE/);
  provider.destroy();
});

test("cancellation serializes with inspection; a READY result is never destroyed", async () => {
  const { provider, remote } = remoteFixture();
  let release;
  let entered;
  const ready = new Promise((resolve) => {
    entered = resolve;
  });
  const paused = new Promise((resolve) => {
    release = resolve;
  });
  const { service, state } = serviceFixture(provider, {
    inspectSource: async () => {
      entered();
      await paused;
      return { size: BigInt(bytes.length) };
    },
  });
  state.upload.status = "QUEUED";
  const processing = service.process(state.upload.id);
  await ready;
  const cancelling = service.abort(state.upload.userId, state.upload.id.toUpperCase());
  release();
  await Promise.all([processing, cancelling]);
  assert.equal(state.upload.status, "READY");
  assert.equal(remote.deletes, 0);
  provider.destroy();
});

test("expiry cleans incomplete uploads but preserves complete legacy sources for inspection", async () => {
  const { provider, remote } = remoteFixture();
  const { service, state } = serviceFixture(provider);
  state.upload.parts = [];
  state.upload.expiresAt = new Date(0);
  await service.process(state.upload.id);
  assert.equal(state.upload.status, "CANCELLED");
  assert.equal(remote.deletes, 1);
  state.upload.status = "ERROR";
  state.upload.cleanedAt = null;
  state.upload.legacy = true;
  state.file.deleted = false;
  state.file.status = "ERROR";
  remote.complete = true;
  await service.process(state.upload.id);
  assert.equal(state.upload.status, "READY");
  assert.equal(remote.deletes, 1);
  provider.destroy();
});

test("READY cleanup aborts duplicate multipart initializations, never the completed object", async () => {
  const { provider, remote } = remoteFixture();
  const { service, state } = serviceFixture(provider);
  state.upload.status = "READY";
  state.file.status = "READY";
  remote.pending = ["orphan-from-sdk-retry"];
  await service.process(state.upload.id);
  assert.deepEqual(remote.aborted, ["orphan-from-sdk-retry"]);
  assert.equal(remote.deletes, 0);
  // A provider request can finish remotely after its client timed out: terminal sweeps recur safely.
  state.upload.cleanedAt = new Date(Date.now() - 2 * 3600_000);
  remote.pending = ["late-acknowledgement"];
  await service.process(state.upload.id);
  assert.deepEqual(remote.aborted, ["orphan-from-sdk-retry", "late-acknowledgement"]);
  assert.equal(remote.deletes, 0);
  state.upload.status = "CANCELLED";
  state.file.status = "DISABLED";
  state.file.deleted = true;
  state.upload.cleanedAt = new Date(Date.now() - 2 * 3600_000);
  await service.process(state.upload.id);
  assert.equal(remote.deletes, 1);
  provider.destroy();
});

test("cancelled sessions remove UUID-suffixed assemblies left by a crashed worker", async (t) => {
  const { root, provider } = await localFixture(t);
  const { service, state } = serviceFixture(provider);
  await mkdir(join(root, "movies"), { recursive: true });
  await writeFile(join(root, "movies", `.assemble-${state.upload.id}-${randomUUID()}`), bytes);
  await service.abort(state.upload.userId, state.upload.id);
  await service.process(state.upload.id);
  assert.deepEqual(await readdir(join(root, "movies")), []);
  assert.ok(state.upload.cleanedAt);
});

test("retry reopens missing unpublished parts for resending instead of stranding ERROR", async (t) => {
  const { provider } = await localFixture(t);
  const { service, state } = serviceFixture(provider);
  state.upload.status = "ERROR";
  const recovered = await service.retry(state.upload.userId, state.upload.id);
  assert.equal(recovered.status, "UPLOADING");
  assert.deepEqual(recovered.parts, []);
  const request = Readable.from([bytes]);
  request.headers = {
    "content-type": "application/octet-stream",
    "content-length": String(bytes.length),
    "x-upload-checksum": sha(bytes),
  };
  await service.localPart(state.upload.userId, state.upload.id, 1, request);
  assert.equal((await service.complete(state.upload.userId, state.upload.id)).status, "QUEUED");
});
