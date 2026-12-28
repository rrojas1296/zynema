import assert from "node:assert/strict";
import { test } from "node:test";
import { UploadManager } from "../src/features/uploads/upload-manager.ts";
import {
  chunkChecksum,
  encodeQueue,
  decodeQueue,
  queueStorageKey,
} from "../src/features/uploads/utils/queue-persistence.ts";
import {
  uploadQueueEs,
  uploadQueueEn,
  uploadQueuePt,
  uploadQueueErrors,
} from "../src/features/uploads/i18n.ts";

const id = "00000000-0000-4000-8000-000000000001";
const target = {
  storageId: "00000000-0000-4000-8000-000000000002",
  targetId: "00000000-0000-4000-8000-000000000003",
  folder: "",
  kind: "movie",
};
const file = () => new File(["0123456789"], "film.mp4", { lastModified: 100 });
const wait = async (predicate) => {
  for (let i = 0; i < 500; i++) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  throw new Error("Condition not reached");
};
function fixture(options = {}) {
  const records = new Map(),
    memory = options.memory ?? new Map(),
    parts = [],
    starts = [],
    cancel = [];
  let ready = 0,
    active = 0,
    maxActive = 0;
  const transport = {
    async list(signal) {
      signal.throwIfAborted();
      return structuredClone([...records.values()]);
    },
    async start(input, signal) {
      signal.throwIfAborted();
      starts.push(input);
      if (!records.has(input.id))
        records.set(input.id, {
          ...input,
          originalName: input.originalName,
          status: "UPLOADING",
          mode: "local",
          partSize: 4,
          size: String(input.size),
          parts: [],
          error: null,
          createdAt: "2030-01-01T00:00:00Z",
          updatedAt: "2030-01-01T00:00:00Z",
          expiresAt: "2030-02-01T00:00:00Z",
        });
      return { data: { id: input.id, mode: "local", partSize: 4 } };
    },
    async status(id, signal) {
      signal.throwIfAborted();
      return structuredClone(records.get(id));
    },
    async part(id, number, chunk, checksum, mode, signal, progress) {
      signal.throwIfAborted();
      parts.push(number);
      await options.beforePart?.({ id, number, signal });
      signal.throwIfAborted();
      assert.equal(await chunkChecksum(chunk), checksum);
      progress(chunk.size);
      const record = records.get(id);
      record.parts = [
        ...record.parts.filter((part) => part.number !== number),
        { number, size: chunk.size, checksum },
      ];
    },
    async complete(id, signal) {
      signal.throwIfAborted();
      const record = records.get(id);
      record.status = "QUEUED";
      return structuredClone(record);
    },
    async retry(id, signal) {
      signal.throwIfAborted();
      records.get(id).status = "QUEUED";
      return structuredClone(records.get(id));
    },
    async cancel(id, signal) {
      signal.throwIfAborted();
      cancel.push(id);
      if (records.has(id)) records.get(id).status = "CANCELLED";
    },
  };
  const manager = new UploadManager({
    transport,
    storage: {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => memory.set(key, value),
      removeItem: (key) => memory.delete(key),
      key: (index) => [...memory.keys()][index] ?? null,
      get length() {
        return memory.size;
      },
    },
    publish: () => {},
    ready: () => ready++,
    resolve: async () => target,
    inspect: options.inspect,
    async lock(id, signal, run) {
      if (options.otherTab) throw new Error("UPLOAD_OTHER_TAB");
      active++;
      maxActive = Math.max(maxActive, active);
      try {
        await run();
      } finally {
        active--;
      }
    },
  });
  manager.bind("owner-a", "queue-a");
  manager.setAllowed(true);
  return {
    manager,
    records,
    memory,
    parts,
    starts,
    cancel,
    transport,
    ready: () => ready,
    maxActive: () => maxActive,
  };
}

test("browser metadata is sent at creation when available and parser failure does not block upload", async () => {
  const metadata = { duration: 30, width: 1280, height: 720, codec: "h264", codecString: "avc1.64001f", tracks: [] };
  const accepted = fixture({ inspect: async (source, signal) => {
    signal.throwIfAborted();
    assert.equal(source.name, "film.mp4");
    return metadata;
  } });
  const fallback = fixture({ inspect: async () => { throw new Error("parser unavailable"); } });
  for (const { manager } of [accepted, fallback]) manager.enqueue([{ id, file: file(), target }]);
  await wait(() => [accepted, fallback].every(({ manager }) => manager.jobs[0]?.state === "QUEUED"));
  assert.deepEqual(accepted.starts[0].browserInspection, metadata);
  assert.equal(fallback.starts[0].browserInspection, undefined);
});

test("global manager transfers chunks sequentially, queues validation and only reports READY from server", async () => {
  const f = fixture();
  f.manager.enqueue([
    { id, file: file(), target },
    { id: "00000000-0000-4000-8000-000000000004", file: file(), target },
  ]);
  await wait(() => f.manager.jobs.every((job) => job.state === "QUEUED"));
  assert.deepEqual(f.parts, [1, 2, 3, 1, 2, 3]);
  assert.equal(f.maxActive(), 1);
  assert.equal(f.ready(), 0);
  f.records.get(id).status = "READY";
  await f.manager.sync();
  assert.equal(f.manager.jobs.find((job) => job.id === id).file, undefined);
  assert.equal(f.ready(), 1);
  assert.equal(f.manager.jobs[0].bytes, 10);
});

test("a temporary failure retains session/confirmed chunks and resumes without DELETE or a new id", async () => {
  let fail = true;
  const f = fixture({
    beforePart: ({ number }) => {
      if (number === 2 && fail) {
        fail = false;
        throw new Error("network failed");
      }
    },
  });
  f.manager.enqueue([{ id, file: file(), target }]);
  await wait(() => f.manager.jobs[0].state === "RETRY_WAIT");
  assert.deepEqual(f.cancel, []);
  assert.equal(f.records.get(id).parts.length, 1);
  f.manager.resume(id);
  await wait(() => f.manager.jobs[0].state === "QUEUED");
  assert.deepEqual(f.parts, [1, 2, 2, 3]);
  assert.equal(new Set(f.starts.map((input) => input.id)).size, 1);
});

test("pause aborts only local transfer, preserving data and allowing continuation", async () => {
  let entered = false;
  const f = fixture({
    beforePart: async ({ number, signal }) => {
      if (number !== 2 || entered) return;
      entered = true;
      await new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true }));
    },
  });
  f.manager.enqueue([{ id, file: file(), target }]);
  await wait(() => entered);
  f.manager.pause(id);
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(f.manager.jobs[0].state, "PAUSED");
  assert.deepEqual(f.cancel, []);
  f.manager.resume(id);
  await wait(() => f.manager.jobs[0].state === "QUEUED");
  assert.deepEqual(f.parts, [1, 2, 2, 3]);
});

test("reload persists metadata only and verifies every received chunk before sending a replacement file", async () => {
  let fail = true;
  const original = fixture({
    beforePart: ({ number }) => {
      if (number === 2 && fail) {
        fail = false;
        throw new Error("offline");
      }
    },
  });
  original.manager.enqueue([{ id, file: file(), target }]);
  await wait(() => original.manager.jobs[0].state === "RETRY_WAIT");
  const stored = original.memory.get(`queue-a:item:${id}`);
  assert.ok(!stored.includes("accessToken"));
  assert.ok(!stored.includes('file":'));
  assert.ok(!stored.includes("0123456789"));
  original.manager.bind(null, null);
  const recovered = fixture({ memory: original.memory });
  for (const [id, record] of original.records) recovered.records.set(id, structuredClone(record));
  await recovered.manager.sync();
  assert.equal(recovered.manager.jobs[0].state, "NEEDS_FILE");
  assert.equal(recovered.manager.jobs[0].file, undefined);
  recovered.manager.attach(id, new File(["xxxxxxxxxx"], "film.mp4", { lastModified: 100 }));
  await wait(() => recovered.manager.jobs[0].state === "ERROR");
  assert.equal(recovered.manager.jobs[0].error, "UPLOAD_FILE_MISMATCH");
  assert.deepEqual(recovered.parts, []);
  await recovered.manager.sync();
  assert.equal(
    recovered.manager.jobs[0].error,
    "UPLOAD_FILE_MISMATCH",
    "polling preserves the actionable local error",
  );
  recovered.manager.attach(id, file());
  await wait(() => recovered.manager.jobs[0].state === "QUEUED");
  assert.deepEqual(recovered.parts, [2, 3]);
});

test("a server-only upload can be monitored without becoming a local recovery on reload", async () => {
  const f = fixture();
  const signal = new AbortController().signal;
  await f.transport.start({ id, ...target, originalName: "film.mp4", size: 10, lastModified: 100 }, signal);
  await f.manager.sync();
  assert.equal(f.manager.jobs[0].state, "REMOTE");
  assert.equal(f.memory.has(`queue-a:item:${id}`), false);
  f.manager.resume(id);
  assert.equal(f.manager.jobs[0].state, "REMOTE");

  const chunk = file().slice(0, 4);
  const checksum = await chunkChecksum(chunk);
  await f.transport.part(id, 1, chunk, checksum, "local", signal, () => {});
  await f.manager.sync();
  assert.equal(f.manager.jobs[0].bytes, 4);
  assert.equal(f.manager.jobs[0].state, "REMOTE");

  f.manager.bind(null, null);
  f.manager.bind("owner-a", "queue-a");
  f.manager.setAllowed(true);
  await wait(() => f.manager.jobs[0]?.state === "REMOTE");
  assert.equal(f.manager.jobs[0].bytes, 4);
  f.manager.attach(id, file());
  await wait(() => f.manager.jobs[0].state === "QUEUED");
  assert.deepEqual(f.parts, [1, 2, 3]);
  assert.ok(f.memory.has(`queue-a:item:${id}`));
});

test("account/server change aborts old work and prevents completion or mutation of the new queue", async () => {
  let entered = false;
  const f = fixture({
    beforePart: async ({ signal }) => {
      entered = true;
      await new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true }));
    },
  });
  f.manager.enqueue([{ id, file: file(), target }]);
  await wait(() => entered);
  // The new account's endpoint returns only its own sessions, like the real service.
  f.transport.list = async (signal) => {
    signal.throwIfAborted();
    return [];
  };
  f.manager.bind("owner-b", "queue-b");
  f.manager.setAllowed(true);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(f.manager.jobs, []);
  assert.equal(f.records.get(id).status, "UPLOADING");
  assert.deepEqual(f.cancel, []);
  assert.notEqual(
    queueStorageKey("https://a", "server1", "admin"),
    queueStorageKey("https://b", "server1", "admin"),
  );
  assert.notEqual(
    queueStorageKey("https://a", "server1", "admin"),
    queueStorageKey("https://a", "server2", "admin"),
  );
});

test("another tab cannot execute the same upload and explicit cancel never deletes a ready file", async () => {
  const f = fixture({ otherTab: true });
  f.manager.enqueue([{ id, file: file(), target }]);
  await wait(() => f.manager.jobs[0].state === "OTHER_TAB");
  assert.deepEqual(f.starts, []);
  await f.manager.cancel(id);
  assert.equal(f.manager.jobs[0].state, "CANCELLED");
  const ready = fixture();
  ready.manager.enqueue([{ id, file: file(), target }]);
  await wait(() => ready.manager.jobs[0].state === "QUEUED");
  ready.records.get(id).status = "READY";
  await ready.manager.sync();
  await ready.manager.cancel(id);
  assert.deepEqual(ready.cancel, []);
});

test("invalid persistence, file sizes and incomplete ownership fail closed; locales complete", async () => {
  assert.deepEqual(decodeQueue("{bad"), []);
  assert.deepEqual(decodeQueue(JSON.stringify({ version: 2, jobs: [] })), []);
  const f = fixture();
  assert.throws(
    () => f.manager.enqueue([{ id, file: new File([], "film.mp4"), target }]),
    /UPLOAD_INVALID_FILE/,
  );
  f.manager.setAllowed(false);
  assert.throws(() => f.manager.enqueue([{ id, file: file(), target }]), /UPLOAD_SESSION_REQUIRED/);
  assert.ok(
    !encodeQueue([{ id, name: "a", size: 1, lastModified: 1, target, state: "READY" }]).includes(
      id,
    ),
  );
  for (const locale of [uploadQueueEn, uploadQueuePt])
    assert.deepEqual(Object.keys(locale).sort(), Object.keys(uploadQueueEs).sort());
  assert.deepEqual(
    Object.keys(uploadQueueErrors.en).sort(),
    Object.keys(uploadQueueErrors.es).sort(),
  );
  assert.deepEqual(
    Object.keys(uploadQueueErrors.pt).sort(),
    Object.keys(uploadQueueErrors.es).sort(),
  );
});

test("invalid batches are rejected atomically without scheduling the valid prefix", async () => {
  const f = fixture();
  assert.throws(
    () =>
      f.manager.enqueue([
        { id, file: file(), target },
        { id: "00000000-0000-4000-8000-000000000099", file: new File([], "bad.mp4"), target },
      ]),
    /UPLOAD_INVALID_FILE/,
  );
  f.manager.tick();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.deepEqual(f.manager.jobs, []);
  assert.deepEqual(f.starts, []);
});

test("queued cancellation is excluded synchronously from scheduling even when DELETE has a delayed 404", async () => {
  let releasePart,
    releaseCancel,
    entered = false;
  const partGate = new Promise((resolve) => {
    releasePart = resolve;
  });
  const cancelGate = new Promise((resolve) => {
    releaseCancel = resolve;
  });
  const second = "00000000-0000-4000-8000-000000000004";
  const f = fixture({
    beforePart: async ({ id: current, number }) => {
      if (current === id && number === 1) {
        entered = true;
        await partGate;
      }
    },
  });
  f.transport.cancel = async () => {
    await cancelGate;
    throw { response: { status: 404 } };
  };
  f.manager.enqueue([
    { id, file: file(), target },
    { id: second, file: file(), target },
  ]);
  await wait(() => entered);
  const cancelling = f.manager.cancel(second);
  assert.equal(f.manager.jobs[1].state, "CANCELLING");
  releasePart();
  await wait(() => f.manager.jobs[0].state === "QUEUED");
  assert.equal(
    f.starts.some((input) => input.id === second),
    false,
  );
  releaseCancel();
  await cancelling;
  f.manager.tick();
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(f.manager.jobs[1].state, "CANCELLED");
  assert.equal(
    f.starts.some((input) => input.id === second),
    false,
  );
});

test("a delayed pre-cancellation poll cannot resurrect a cancelled transfer", async () => {
  const f = fixture();
  f.manager.enqueue([{ id, file: file(), target }]);
  await wait(() => f.manager.jobs[0].state === "QUEUED");
  let release;
  const old = structuredClone([...f.records.values()]);
  f.transport.list = async () =>
    new Promise((resolve) => {
      release = () => resolve(old);
    });
  const polling = f.manager.sync();
  await f.manager.cancel(id);
  assert.equal(f.manager.jobs[0].state, "CANCELLED");
  release();
  await polling;
  assert.equal(f.manager.jobs[0].state, "CANCELLED");
});

test("idle tabs do not replace another tab's pre-session durable assignment", async () => {
  let release,
    entered = false;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const memory = new Map();
  const active = fixture({
    memory,
    beforePart: async () => {
      entered = true;
      await gate;
    },
  });
  active.manager.enqueue([{ id, file: file(), target }]);
  await wait(() => entered);
  const stored = memory.get(`queue-a:item:${id}`);
  const idle = fixture({ memory });
  await idle.manager.sync();
  assert.equal(memory.get(`queue-a:item:${id}`), stored);
  assert.equal(decodeQueue(memory.get(`queue-a:item:${id}`))[0].target.targetId, target.targetId);
  active.manager.bind(null, null);
  release();
});

test("cross-tab cancellation storage events abort the writer and leave durable cancellation intent", async () => {
  let entered = false;
  const f = fixture({
    beforePart: async ({ signal }) => {
      entered = true;
      await new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true }));
    },
  });
  f.manager.enqueue([{ id, file: file(), target }]);
  await wait(() => entered);
  f.memory.set(`queue-a:cancel:${id}`, "1");
  f.manager.storageChanged(`queue-a:cancel:${id}`, "1");
  await wait(() => f.manager.jobs[0].state === "CANCELLED");
  assert.equal(f.records.get(id).status, "CANCELLED");
  assert.deepEqual(f.cancel, [id]);
});

test("all received chunks can be finalized after reload without selecting the source again", async () => {
  const f = fixture();
  await f.transport.start(
    { id, ...target, originalName: "film.mp4", size: 10, lastModified: 100 },
    new AbortController().signal,
  );
  const source = file();
  for (let number = 1; number <= 3; number++) {
    const blob = source.slice((number - 1) * 4, number * 4);
    await f.transport.part(
      id,
      number,
      blob,
      await chunkChecksum(blob),
      "local",
      new AbortController().signal,
      () => {},
    );
  }
  f.parts.length = 0;
  await f.manager.sync();
  assert.equal(f.manager.jobs[0].state, "PAUSED");
  assert.equal(f.manager.jobs[0].file, undefined);
  f.manager.resume(id);
  await wait(() => f.manager.jobs[0].state === "QUEUED");
  assert.deepEqual(f.parts, []);
});

test("pre-session cancellation intent is replayed on reload even with an empty server history", async () => {
  const memory = new Map();
  memory.set(
    `queue-a:item:${id}`,
    encodeQueue([{ id, name: "film.mp4", size: 10, lastModified: 100, target, state: "PAUSED" }]),
  );
  memory.set(`queue-a:cancel:${id}`, "1");
  const f = fixture({ memory });
  await wait(() => f.manager.jobs[0]?.state === "CANCELLED");
  assert.deepEqual(f.cancel, [id]);
  assert.equal(memory.has(`queue-a:item:${id}`), false);
});

test("retry repairs a missing unpublished chunk without resending valid confirmations", async () => {
  const f = fixture();
  f.manager.enqueue([{ id, file: file(), target }]);
  await wait(() => f.manager.jobs[0].state === "QUEUED");
  f.records.get(id).status = "ERROR";
  await f.manager.sync();
  assert.equal(f.manager.jobs[0].state, "ERROR");
  f.parts.length = 0;
  f.transport.retry = async () => {
    const record = f.records.get(id);
    record.status = "UPLOADING";
    record.parts = record.parts.filter((part) => part.number !== 3);
    return structuredClone(record);
  };
  await f.manager.retry(id);
  await wait(() => f.manager.jobs[0].state === "QUEUED");
  assert.deepEqual(f.parts, [3]);
});

test("terminal server history never evicts an active File or a newly queued item", async () => {
  let entered = false,
    release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const f = fixture({
    beforePart: async () => {
      entered = true;
      await gate;
    },
  });
  f.manager.enqueue([{ id, file: file(), target }]);
  await wait(() => entered);
  for (let number = 0; number < 110; number++)
    f.records.set(`history-${number}`, {
      ...structuredClone(f.records.get(id)),
      id: `history-${number}`,
      status: "READY",
    });
  await f.manager.sync();
  assert.equal(f.manager.jobs.length, 100);
  assert.ok(f.manager.jobs.find((job) => job.id === id)?.file);
  const second = "00000000-0000-4000-8000-000000000077";
  f.manager.enqueue([{ id: second, file: file(), target }]);
  assert.equal(f.manager.jobs.length, 100);
  assert.ok(f.manager.jobs.find((job) => job.id === id)?.file);
  assert.ok(f.manager.jobs.find((job) => job.id === second)?.file);
  release();
  await wait(() => f.manager.jobs.find((job) => job.id === second)?.state === "QUEUED");
});
