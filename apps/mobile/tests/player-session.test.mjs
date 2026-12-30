import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import ts from "typescript";

// Resolve the extensionless import used by Metro without bundling Expo's native player into Node.
const sessionModule = new URL("../src/features/player/services/player-session.ts", import.meta.url);
const utilsModule = new URL("../src/features/player/utils/playback.ts", import.meta.url);
const hooks = registerHooks({
  load(url, context, nextLoad) {
    if (![sessionModule.href, utilsModule.href].includes(url)) return nextLoad(url, context);
    const { outputText } = ts.transpileModule(readFileSync(new URL(url), "utf8"), {
      compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext },
    });
    return { format: "module", source: outputText, shortCircuit: true };
  },
  resolve(specifier, context, nextResolve) {
    return nextResolve(
      context.parentURL === sessionModule.href && specifier === "../utils/playback"
        ? `${specifier}.ts`
        : specifier,
      context,
    );
  },
});
const { PlayerSession } = await import(sessionModule.href);
hooks.deregister();

const target = { profileId: "profile", kind: "movie", id: "movie" };
const version = { id: "file", mimeType: "video/mp4", duration: 7_200 };
const expired = new Error("PLAYBACK_EXPIRED");

function setup(t, apis = ["Date"]) {
  t.mock.timers.enable({ apis, now: 0 });
  let currentTime = 0;
  const setTime = t.mock.fn((value) => {
    currentTime = value;
  });
  const listeners = new Map();
  const emit = (name, event) => listeners.get(name)?.(event);
  const player = {
    get currentTime() {
      return currentTime;
    },
    set currentTime(value) {
      setTime(value);
    },
    bufferedPosition: 0,
    playing: false,
    addListener(name, listener) {
      listeners.set(name, listener);
      return { remove: () => listeners.delete(name) };
    },
    replaceAsync: t.mock.fn(async (source) => {
      currentTime = 0;
      emit("sourceLoad", {
        videoSource: source,
        duration: version.duration,
        availableAudioTracks: [],
        availableSubtitleTracks: [],
      });
    }),
    play() {
      player.playing = true;
      emit("playingChange", { isPlaying: true });
    },
    pause() {
      player.playing = false;
      emit("playingChange", { isPlaying: false });
    },
  };
  const api = {
    authorize: t.mock.fn(async () => ({
      sessionId: "first",
      url: "/stream/first",
      expiresIn: 300,
      position: 5,
    })),
    heartbeat: t.mock.fn(async () => null),
    progress: t.mock.fn(async () => {}),
    end: t.mock.fn(async () => {}),
  };
  let state;
  const session = new PlayerSession(
    player,
    api,
    "https://example.test",
    (next) => (state = next),
    () => {},
  );
  t.after(() => session.dispose());
  const moveTo = (currentTime) => {
    player.currentTime = currentTime;
    emit("timeUpdate", { currentTime, bufferedPosition: currentTime + 5 });
  };
  return { api, session, player, emit, moveTo, setTime, state: () => state };
}

test("a healthy stream is not replaced when its URL expires", async (t) => {
  const { session, api, player, moveTo } = setup(t);
  await session.start(target, version);
  moveTo(295);
  t.mock.timers.setTime(301_000);
  await session.tick();
  assert.deepEqual(api.heartbeat.mock.calls[0].arguments[0], { sessionId: "first", renew: false });
  assert.equal(player.replaceAsync.mock.callCount(), 1);
  assert.equal(player.currentTime, 295);
  assert.equal(player.playing, true);
});

test("a failed range read after expiry renews and resumes from the last known position", async (t) => {
  const { session, api, player, moveTo, emit, state } = setup(t);
  await session.start(target, version);
  moveTo(308);
  player.currentTime = 0; // Native playback may already have reset after the error.
  player.playing = false;
  t.mock.timers.setTime(310_000);
  api.heartbeat.mock.mockImplementationOnce(async () => ({
    url: "/stream/renewed",
    expiresIn: 300,
  }));
  emit("statusChange", { status: "error", error: { message: "Stream read failed" } });
  await setImmediate();
  assert.equal(api.heartbeat.mock.calls[0].arguments[0].renew, true);
  assert.equal(api.authorize.mock.callCount(), 1);
  assert.equal(player.currentTime, 308);
  assert.equal(player.playing, true);
  assert.equal(state().error, null);
});

test("an expired range read during a heartbeat is recovered after that heartbeat", async (t) => {
  const { session, api, player, emit, moveTo } = setup(t);
  await session.start(target, version);
  const heartbeat = Promise.withResolvers();
  api.heartbeat.mock.mockImplementationOnce(() => heartbeat.promise);
  t.mock.timers.setTime(310_000);
  moveTo(302);
  const pending = session.tick();
  api.heartbeat.mock.mockImplementationOnce(async () => ({
    url: "/stream/renewed",
    expiresIn: 300,
  }));
  emit("statusChange", { status: "error" });
  assert.equal(api.heartbeat.mock.callCount(), 1);
  heartbeat.resolve(null);
  await pending;
  await setImmediate();
  assert.equal(api.heartbeat.mock.callCount(), 2);
  assert.equal(api.heartbeat.mock.calls[1].arguments[0].renew, true);
  assert.equal(player.currentTime, 302);
  assert.equal(player.playing, true);
});

test("returning after lease expiry reauthorizes even with hours left on the URL and preserves pause", async (t) => {
  const { session, api, player, moveTo, state } = setup(t);
  api.authorize.mock.mockImplementationOnce(async () => ({
    sessionId: "first",
    url: "/stream/first",
    expiresIn: 14_400,
    position: 5,
  }));
  await session.start(target, version);
  moveTo(141);
  session.setBackground(true);
  t.mock.timers.setTime(80_000);
  api.heartbeat.mock.mockImplementationOnce(async () => {
    throw expired;
  });
  api.authorize.mock.mockImplementationOnce(async () => ({
    sessionId: "second",
    url: "/stream/second",
    expiresIn: 14_400,
    position: 100,
  }));
  session.setBackground(false);
  await setImmediate();
  assert.deepEqual(api.authorize.mock.calls[1].arguments[0], {
    ...target,
    fileId: version.id,
    previousId: "first",
  });
  assert.equal(player.currentTime, 141);
  assert.equal(player.playing, false);
  assert.equal(state().error, null);
  await session.toggle();
  assert.equal(api.heartbeat.mock.calls[1].arguments[0].sessionId, "second");
  assert.equal(player.playing, true);
});

test("a seek with an expiring URL resumes the new source directly at its destination", async (t) => {
  const { session, api, player, setTime } = setup(t);
  await session.start(target, version);
  t.mock.timers.setTime(295_000);
  api.heartbeat.mock.mockImplementationOnce(async () => ({
    url: "/stream/renewed",
    expiresIn: 300,
  }));
  await session.seek(800);
  assert.equal(api.heartbeat.mock.calls[0].arguments[0].renew, true);
  assert.equal(player.replaceAsync.mock.callCount(), 2);
  assert.equal(player.currentTime, 800);
  assert.deepEqual(
    setTime.mock.calls.map(({ arguments: [value] }) => value),
    [5, 800],
  );
});

test("rapid skips preview the cumulative destination and perform one seek after the last press", async (t) => {
  const { session, player, api, moveTo, setTime, state } = setup(t, ["Date", "setTimeout"]);
  await session.start(target, version);
  moveTo(50);
  setTime.mock.resetCalls();
  session.skipBy(10);
  t.mock.timers.tick(200);
  session.skipBy(10);
  t.mock.timers.tick(200);
  session.skipBy(10);
  t.mock.timers.tick(299);
  assert.deepEqual(state().skipPreview, { position: 80, delta: 30 });
  assert.equal(state().position, 50);
  assert.equal(state().buffered, 55);
  assert.equal(setTime.mock.callCount(), 0);
  assert.equal(api.heartbeat.mock.callCount(), 0);

  t.mock.timers.tick(1);
  await setImmediate();
  assert.deepEqual(
    setTime.mock.calls.map(({ arguments: [value] }) => value),
    [80],
  );
  assert.equal(api.heartbeat.mock.callCount(), 1);
  assert.equal(api.progress.mock.callCount(), 1);
  assert.equal(player.currentTime, 80);
  assert.equal(state().skipPreview, null);
  assert.equal(state().buffered, 0);
});

test("a queued skip waits for a heartbeat already in flight", async (t) => {
  const { session, api, player, setTime, state } = setup(t, ["Date", "setTimeout"]);
  await session.start(target, version);
  setTime.mock.resetCalls();
  session.skipBy(10);
  const heartbeat = Promise.withResolvers();
  api.heartbeat.mock.mockImplementationOnce(() => heartbeat.promise);
  const pending = session.tick();
  t.mock.timers.tick(300);
  assert.equal(setTime.mock.callCount(), 0);
  assert.equal(state().skipPreview.position, 15);
  heartbeat.resolve(null);
  await pending;
  await setImmediate();
  assert.equal(setTime.mock.callCount(), 1);
  assert.equal(player.currentTime, 15);
  assert.equal(state().skipPreview, null);
});

test("opposite skips cancel and cumulative destinations are clamped to the timeline", async (t) => {
  const { session, api, moveTo, setTime, state } = setup(t, ["Date", "setTimeout"]);
  await session.start(target, version);
  setTime.mock.resetCalls();
  session.skipBy(10);
  session.skipBy(-10);
  assert.equal(state().skipPreview, null);
  t.mock.timers.tick(300);
  await setImmediate();
  assert.equal(setTime.mock.callCount(), 0);
  assert.equal(api.heartbeat.mock.callCount(), 0);

  session.skipBy(10);
  session.skipBy(10);
  session.skipBy(-10);
  assert.deepEqual(state().skipPreview, { position: 15, delta: 10 });
  session.cancelSkip();
  session.skipBy(-10);
  session.skipBy(-10);
  assert.deepEqual(state().skipPreview, { position: 0, delta: -5 });
  t.mock.timers.tick(300);
  await setImmediate();
  assert.equal(state().position, 0);

  moveTo(version.duration - 5);
  session.skipBy(10);
  session.skipBy(10);
  assert.deepEqual(state().skipPreview, { position: version.duration, delta: 5 });
  t.mock.timers.tick(300);
  await setImmediate();
  assert.equal(state().position, version.duration);
});

test("drag cancellation and source changes discard queued skips and stale buffer", async (t) => {
  const { session, api, moveTo, state } = setup(t, ["Date", "setTimeout"]);
  await session.start(target, version);
  moveTo(50);
  session.skipBy(10);
  session.cancelSkip();
  t.mock.timers.tick(300);
  await setImmediate();
  assert.equal(state().skipPreview, null);
  assert.equal(state().buffered, 55);
  assert.equal(api.heartbeat.mock.callCount(), 0);

  session.skipBy(10);
  await session.start(target, { ...version, id: "replacement" });
  t.mock.timers.tick(300);
  await setImmediate();
  assert.equal(state().skipPreview, null);
  assert.equal(state().position, 5);
  assert.equal(state().buffered, 0);
  assert.equal(api.heartbeat.mock.callCount(), 0);
});

test("paused playback polls for buffer changes and drops unknown buffer values", async (t) => {
  const { session, player, state } = setup(t, ["Date", "setInterval"]);
  await session.start(target, version, false, false);
  player.bufferedPosition = 34;
  t.mock.timers.tick(500);
  assert.equal(state().position, 5);
  assert.equal(state().buffered, 34);
  player.bufferedPosition = -1;
  t.mock.timers.tick(500);
  assert.equal(state().buffered, 0);
});

test("a rejected reauthorization surfaces the error without retrying in a loop", async (t) => {
  const { session, api, player, state } = setup(t);
  await session.start(target, version);
  const denied = new Error("STREAM_LIMIT");
  api.heartbeat.mock.mockImplementationOnce(async () => {
    throw expired;
  });
  api.authorize.mock.mockImplementationOnce(async () => {
    throw denied;
  });
  await session.tick();
  await session.tick();
  assert.equal(api.authorize.mock.callCount(), 2);
  assert.equal(player.playing, false);
  assert.equal(state().error, denied);
});

test("a lease returned after leaving is closed without touching the player", async (t) => {
  const { session, api, player } = setup(t);
  await session.start(target, version);
  const replacement = Promise.withResolvers();
  api.heartbeat.mock.mockImplementationOnce(async () => {
    throw expired;
  });
  api.authorize.mock.mockImplementationOnce(() => replacement.promise);
  const tick = session.tick();
  await setImmediate();
  await session.stop();
  replacement.resolve({ sessionId: "second", url: "/stream/second", expiresIn: 300, position: 0 });
  await tick;
  assert.deepEqual(
    api.end.mock.calls.map(({ arguments: args }) => args[0]),
    ["first", "second"],
  );
  assert.equal(player.replaceAsync.mock.callCount(), 1);
});
