import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sourceLifetime } from "../node_modules/.cache/playback-tests/modules/playback/utils/source-lifetime.js";
import { PlaybackFileService } from "../node_modules/.cache/playback-tests/modules/playback/services/playback-file.service.js";
import { LocalStorageProvider } from "../node_modules/.cache/playback-tests/modules/storage/providers/local-storage.provider.js";

const hour = 3600;
const file = {
  id: "ac43545c-19b9-4a7d-8c25-b97749a51251",
  storageId: "storage",
  key: "movie.mp4",
  size: 3n,
  mimeType: "video/mp4",
  inspection: { duration: 2 * hour },
};
const sessionId = "35e43753-97d0-4479-970e-d8ed88da40ab";

test("lifetime doubles duration, rounds up and stays between two and ten hours", () => {
  for (const [duration, expected] of [
    [45 * 60, 2 * hour],
    [2 * hour, 4 * hour],
    [3 * hour, 6 * hour],
    [12 * hour, 10 * hour],
    [4000.2, 8001],
  ])
    assert.equal(sourceLifetime({ duration }), expected);
  for (const inspection of [
    null,
    {},
    { duration: "7200" },
    { duration: 0 },
    { duration: -1 },
    { duration: NaN },
    { duration: Infinity },
  ])
    assert.equal(sourceLifetime(inspection), 2 * hour);
});

test("S3 receives and returns the same lifetime on every source issuance", async () => {
  const lifetimes = [];
  const provider = {
    stat: async () => ({ ContentLength: 3 }),
    playbackUrl: async (key, expiresIn) => {
      assert.equal(key, file.key);
      lifetimes.push(expiresIn);
      return "https://storage.example/video";
    },
  };
  const service = new PlaybackFileService(
    { operateSaved: (_, action) => action(provider) },
    { JWT_SECRET: "00".repeat(32) },
  );
  const first = await service.createSource(file, sessionId);
  const renewed = await service.createSource(
    { ...file, inspection: { duration: hour } },
    sessionId,
  );
  assert.equal(first.expiresIn, 4 * hour);
  assert.equal(renewed.expiresIn, 2 * hour);
  assert.deepEqual(lifetimes, [4 * hour, 2 * hour]);
});

test("local streaming ticket uses the advertised lifetime and preserves session/file claims", async () => {
  const directory = await mkdtemp(join(tmpdir(), "zynema-playback-"));
  try {
    const path = join(directory, "movie.mp4");
    await writeFile(path, "mp4");
    const provider = Object.create(LocalStorageProvider.prototype);
    provider.existingPath = async () => path;
    const service = new PlaybackFileService(
      { operateSaved: (_, action) => action(provider) },
      { JWT_SECRET: "00".repeat(32) },
    );
    const before = Math.floor(Date.now() / 1000);
    const source = await service.createSource(file, sessionId);
    const ticket = new URL(source.url, "http://localhost").searchParams.get("ticket");
    assert.deepEqual(await service.verify(ticket), { sub: sessionId, file: file.id });
    const claims = JSON.parse(Buffer.from(ticket.split(".")[1], "base64url").toString());
    assert.equal(source.expiresIn, 4 * hour);
    assert.ok(claims.exp >= before + source.expiresIn);
    assert.ok(claims.exp <= Math.floor(Date.now() / 1000) + source.expiresIn);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
