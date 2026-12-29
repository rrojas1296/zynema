import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";

// Exercise the real hook logic with deterministic hook slots, media events and network calls.
// This does not emulate React scheduling or a browser decoder.
const moduleUrl = new URL("../src/features/player/hooks/use-player-session.ts", import.meta.url);
const names = [
  "useEffect",
  "useEffectEvent",
  "useRef",
  "useState",
  "isAxiosError",
  "useQueryClient",
  "useEndPlayback",
  "useFetchPlayback",
  "usePlaybackHeartbeat",
  "useSaveWatchProgress",
  "useConnectionStore",
];
const loader = registerHooks({
  load(url, context, nextLoad) {
    if (url !== moduleUrl.href) return nextLoad(url, context);
    const outputText = stripTypeScriptTypes(readFileSync(moduleUrl, "utf8"));
    return {
      format: "module",
      shortCircuit: true,
      source:
        `const { ${names.join(", ")} } = globalThis.__webPlayerHooks;\n` +
        outputText.replace(/^import[\s\S]*?from ["'][^"']+["'];\n/gm, ""),
    };
  },
});
let harness;
globalThis.__webPlayerHooks = Object.fromEntries(
  names.map((name) => [name, (...args) => harness[name](...args)]),
);
const { usePlayerSession } = await import(moduleUrl.href);
loader.deregister();

const target = { kind: "movie", id: "movie", profileId: "profile" };
const expired = { isAxiosError: true, response: { data: { message: "PLAYBACK_EXPIRED" } } };
const flush = () => new Promise((resolve) => setImmediate(resolve));
const networkError = { code: 2, MEDIA_ERR_NETWORK: 2 };
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

function setup(t, expiresIn = 14400) {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1000 });
  const slots = [];
  const effects = [];
  const listeners = new Map();
  const visibility = new Map();
  let index = 0;
  let interval;
  let initial = true;
  const video = {
    currentTime: 0,
    paused: false,
    ended: false,
    error: null,
    readyState: 4,
    HAVE_FUTURE_DATA: 3,
    addEventListener: (name, fn) => listeners.set(name, fn),
    removeEventListener: (name) => listeners.delete(name),
  };
  const source = { sessionId: "first", url: "/first", expiresIn, position: 12 };
  const api = {
    authorize: t.mock.fn(async () => ({ data: source })),
    heartbeat: t.mock.fn(async ({ renew }) => ({
      data: renew ? { url: "/renewed", expiresIn } : null,
    })),
    save: t.mock.fn(async () => {}),
    end: t.mock.fn(async () => {}),
  };
  globalThis.document = {
    hidden: false,
    addEventListener: (name, fn) => visibility.set(name, fn),
    removeEventListener: (name) => visibility.delete(name),
  };
  globalThis.window = {
    setInterval: (fn) => {
      interval = fn;
      return 1;
    },
    clearInterval() {},
    setTimeout: (...args) => setTimeout(...args),
    clearTimeout: (id) => clearTimeout(id),
  };
  harness = {
    useRef(value) {
      const slot = index++;
      return (slots[slot] ??= { current: value });
    },
    useState(value) {
      const slot = index++;
      if (!(slot in slots)) slots[slot] = value;
      return [
        slots[slot],
        (next) => {
          slots[slot] = next;
        },
      ];
    },
    useEffect(fn) {
      if (initial) effects.push(fn);
    },
    useEffectEvent: (fn) => fn,
    isAxiosError: (error) => error?.isAxiosError === true,
    useQueryClient: () => ({ invalidateQueries() {} }),
    useEndPlayback: () => ({ mutateAsync: api.end }),
    useFetchPlayback: () => ({ mutateAsync: api.authorize }),
    usePlaybackHeartbeat: () => ({ mutateAsync: api.heartbeat }),
    useSaveWatchProgress: () => ({ mutateAsync: api.save }),
    useConnectionStore: (select) => select({ url: "https://zynema.example" }),
  };
  const ref = { current: video };
  const render = function useTestRender() {
    index = 0;
    const state = usePlayerSession(ref);
    initial = false;
    return state;
  };
  let state = render();
  const cleanups = effects.map((effect) => effect());
  let mounted = true;
  const unmount = () => {
    if (mounted) {
      mounted = false;
      cleanups.forEach((fn) => fn?.());
    }
  };
  t.after(unmount);
  return {
    api,
    video,
    render,
    unmount,
    start: async () => {
      await state.start(target, "file");
      state = render();
      video.currentTime = state.source.position;
      state.ready();
      return state;
    },
    move(position) {
      video.currentTime = position;
      listeners.get("timeupdate")?.();
    },
    tick: async () => {
      interval();
      await flush();
    },
    foreground: async () => {
      visibility.get("visibilitychange")();
      await flush();
    },
    emit: (event) => listeners.get(event)?.(),
  };
}

test("healthy playback is not reloaded when its URL expires", async (t) => {
  const h = setup(t, 300);
  await h.start();
  t.mock.timers.setTime(302000);
  await h.tick();
  assert.deepEqual(h.api.heartbeat.mock.calls[0].arguments[0], {
    sessionId: "first",
    renew: false,
  });
  assert.equal(h.render().source.url, "/first");
});

test("background playback keeps the lease alive without changing the source on return", async (t) => {
  const h = setup(t);
  await h.start();
  document.hidden = true;
  let lastHeartbeat = Date.now();
  h.api.heartbeat.mock.mockImplementation(async () => {
    if (Date.now() - lastHeartbeat >= 75_000) throw expired;
    lastHeartbeat = Date.now();
    return { data: null };
  });
  for (let seconds = 20; seconds <= 10 * 60; seconds += 20) {
    t.mock.timers.tick(20_000);
    h.move(seconds);
    await h.tick();
  }
  document.hidden = false;
  await h.foreground();
  assert.equal(h.api.authorize.mock.callCount(), 1);
  assert.equal(h.api.heartbeat.mock.callCount(), 31);
  assert.ok(h.api.heartbeat.mock.calls.every((call) => call.arguments[0].renew === false));
  assert.equal(h.render().source.url, "/first");
  assert.equal(h.api.save.mock.calls.at(-1).arguments[0].position, 600);
});

test("hidden paused or ended media does not send heartbeats", async (t) => {
  const h = setup(t);
  await h.start();
  document.hidden = true;
  h.video.paused = true;
  await h.tick();
  h.video.paused = false;
  h.video.ended = true;
  await h.tick();
  assert.equal(h.api.heartbeat.mock.callCount(), 0);
});

test("an expired background lease does not replace a healthy source until foreground", async (t) => {
  const h = setup(t);
  await h.start();
  document.hidden = true;
  h.api.heartbeat.mock.mockImplementation(async () => {
    throw expired;
  });
  h.api.authorize.mock.mockImplementation(async () => ({
    data: { sessionId: "second", url: "/second", expiresIn: 14400, position: 10 },
  }));
  h.move(500);
  await h.tick();
  await h.tick();
  assert.equal(h.api.heartbeat.mock.callCount(), 1);
  assert.equal(h.api.authorize.mock.callCount(), 1);
  assert.equal(h.render().source.url, "/first");
  document.hidden = false;
  h.move(530);
  await h.foreground();
  assert.equal(h.api.authorize.mock.callCount(), 2);
  assert.equal(h.render().source.url, "/second");
  assert.equal(h.render().source.position, 530);
  assert.equal(h.render().source.autoPlay, true);
});

test("foreground replaces an expired lease even with hours left on the URL, preserving pause and position", async (t) => {
  const h = setup(t);
  await h.start();
  h.move(145);
  h.video.paused = true;
  h.emit("pause");
  t.mock.timers.setTime(100000);
  h.api.heartbeat.mock.mockImplementation(async () => {
    throw expired;
  });
  h.api.authorize.mock.mockImplementation(async () => ({
    data: { sessionId: "second", url: "/second", expiresIn: 14400, position: 10 },
  }));
  await h.foreground();
  const state = h.render();
  assert.equal(state.source.sessionId, "second");
  assert.equal(state.source.position, 145);
  assert.equal(state.source.autoPlay, false);
  assert.equal(h.api.authorize.mock.callCount(), 2);
  assert.equal(h.api.authorize.mock.calls[1].arguments[0].previousId, "first");
});

test("seek to zero is preserved when renewing, including while paused", async (t) => {
  const h = setup(t, 300);
  const state = await h.start();
  h.video.paused = true;
  h.emit("pause");
  h.move(0);
  t.mock.timers.setTime(260000);
  await state.renew();
  assert.equal(h.render().source.position, 0);
  assert.equal(h.render().source.autoPlay, false);
});

test("media error recovers the last valid position after native time reset", async (t) => {
  const h = setup(t, 300);
  await h.start();
  h.move(250);
  h.video.error = networkError;
  h.video.currentTime = 0;
  h.emit("timeupdate");
  h.emit("error");
  await flush();
  assert.equal(h.render().source.url, "/renewed");
  assert.equal(h.render().source.position, 250);
  await h.render().save();
  assert.equal(h.api.save.mock.calls.at(-1).arguments[0].position, 250);
});

test("concurrent renewal shares a heartbeat and failed reauthorization does not loop", async (t) => {
  const h = setup(t, 300);
  const state = await h.start();
  const pending = deferred();
  h.api.heartbeat.mock.mockImplementation(() => pending.promise);
  h.api.authorize.mock.mockImplementation(async () => {
    throw new Error("STREAM_LIMIT");
  });
  t.mock.timers.setTime(302000);
  const first = state.renew(true);
  const second = state.renew(true);
  pending.resolve(Promise.reject(expired));
  await Promise.all([first, second]);
  assert.equal(h.api.heartbeat.mock.callCount(), 1);
  assert.equal(h.api.authorize.mock.callCount(), 2);
  assert.equal(h.render().error.message, "STREAM_LIMIT");
  await h.tick();
  assert.equal(h.api.heartbeat.mock.callCount(), 1);
});

test("late replacement after stop is ended, never installed", async (t) => {
  const h = setup(t);
  const state = await h.start();
  const pending = deferred();
  h.api.heartbeat.mock.mockImplementation(async () => {
    throw expired;
  });
  h.api.authorize.mock.mockImplementation(() => pending.promise);
  const recovery = state.renew(true);
  await flush();
  await state.stop();
  pending.resolve({ data: { sessionId: "late", url: "/late", expiresIn: 14400, position: 0 } });
  await recovery;
  assert.equal(h.render().source, null);
  assert.ok(h.api.end.mock.calls.some((call) => call.arguments[0] === "late"));
});

test("stop cancels a start waiting for an in-flight heartbeat", async (t) => {
  const h = setup(t);
  const state = await h.start();
  const pending = deferred();
  h.api.heartbeat.mock.mockImplementation(() => pending.promise);
  const heartbeat = state.renew(true);
  const switching = state.start({ ...target, id: "next" }, "next-file");
  await state.stop();
  pending.resolve({ data: null });
  await heartbeat;
  assert.equal(await switching, false);
  assert.equal(h.render().source, null);
  assert.equal(h.api.authorize.mock.callCount(), 1);
});

test("transient heartbeat failure can recover on the next heartbeat", async (t) => {
  const h = setup(t);
  await h.start();
  h.api.heartbeat.mock.mockImplementationOnce(async () => {
    throw new Error("NETWORK");
  });
  await h.tick();
  assert.equal(h.render().error.message, "NETWORK");
  await h.tick();
  assert.equal(h.api.heartbeat.mock.callCount(), 2);
  assert.equal(h.render().error, undefined);
});

test("recover reports a failed renewal rather than a replaced source", async (t) => {
  const h = setup(t, 300);
  await h.start();
  h.api.heartbeat.mock.mockImplementation(async () => {
    throw new Error("NETWORK");
  });
  h.video.error = networkError;
  h.emit("error");
  await flush();
  assert.equal(h.render().error.message, "NETWORK");
  assert.equal(h.render().source.url, "/first");
});

test("a media renewal requested during an ordinary heartbeat runs after it", async (t) => {
  const h = setup(t, 300);
  await h.start();
  const pending = deferred();
  h.api.heartbeat.mock.mockImplementationOnce(() => pending.promise);
  const ticking = h.tick();
  h.video.error = networkError;
  h.emit("error");
  pending.resolve({ data: null });
  await ticking;
  assert.equal(h.render().source.url, "/renewed");
  assert.equal(h.api.heartbeat.mock.callCount(), 2);
  assert.equal(h.api.heartbeat.mock.calls[1].arguments[0].renew, true);
});

test("a failed media renewal is retried as a source renewal, not just a heartbeat", async (t) => {
  const h = setup(t, 300);
  await h.start();
  h.move(250);
  h.video.error = networkError;
  h.video.currentTime = 0;
  h.api.heartbeat.mock.mockImplementationOnce(async () => {
    throw new Error("NETWORK");
  });
  h.emit("error");
  await flush();
  assert.equal(h.render().error.message, "NETWORK");
  await h.tick();
  assert.equal(h.api.heartbeat.mock.calls[1].arguments[0].renew, true);
  assert.equal(h.render().source.url, "/renewed");
  assert.equal(h.render().source.position, 250);
});

test("a fetch stall with playable data does not show buffering or reload the video", async (t) => {
  const h = setup(t);
  await h.start();
  h.move(50);
  h.emit("stalled");
  h.emit("waiting"); // A queued event can run after the browser already has data again.
  t.mock.timers.tick(8_000);
  await flush();
  assert.equal(h.render().buffering, false);
  assert.equal(h.api.heartbeat.mock.callCount(), 0);
});

test("a brief wait or user pause cancels automatic media recovery", async (t) => {
  const h = setup(t);
  await h.start();
  h.video.readyState = 2;
  h.emit("waiting");
  assert.equal(h.render().buffering, true);
  h.video.readyState = 4;
  h.emit("playing");
  t.mock.timers.tick(8_000);
  assert.equal(h.render().buffering, false);
  h.video.readyState = 2;
  h.emit("waiting");
  h.video.paused = true;
  h.emit("pause");
  t.mock.timers.tick(8_000);
  await flush();
  assert.equal(h.render().buffering, false);
  assert.equal(h.api.heartbeat.mock.callCount(), 0);
});

test("sustained buffering renews at the local position and does not loop without progress", async (t) => {
  const h = setup(t);
  await h.start();
  h.move(50);
  h.video.readyState = 2;
  h.emit("waiting");
  t.mock.timers.tick(7_999);
  assert.equal(h.api.heartbeat.mock.callCount(), 0);
  t.mock.timers.tick(1);
  await flush();
  assert.equal(h.api.heartbeat.mock.calls[0].arguments[0].renew, true);
  assert.equal(h.render().source.position, 50);
  assert.equal(h.render().source.autoPlay, true);
  h.emit("emptied");
  h.render().ready();
  h.emit("waiting");
  t.mock.timers.tick(8_000);
  await flush();
  assert.equal(h.api.heartbeat.mock.callCount(), 1);
  assert.equal(h.render().buffering, false);
  assert.equal(h.render().error.message, "PLAYBACK_INTERRUPTED");
  h.video.readyState = 4;
  h.emit("playing");
  h.move(56);
  assert.equal(h.render().error, undefined);
  h.video.readyState = 2;
  h.emit("waiting");
  t.mock.timers.tick(8_000);
  await flush();
  assert.equal(h.api.heartbeat.mock.callCount(), 2);
});

test("does not keep retrying an incompatible file with a fresh link", async (t) => {
  const h = setup(t);
  await h.start();
  h.video.error = { code: 4, MEDIA_ERR_NETWORK: 2 };
  h.emit("error");
  await flush();
  assert.equal(h.render().error.message, "INCOMPATIBLE_VIDEO");
  assert.equal(h.api.heartbeat.mock.callCount(), 0);
});

test("temporary reauthorization failure can retry on the next interval", async (t) => {
  const h = setup(t);
  await h.start();
  h.api.heartbeat.mock.mockImplementation(async () => {
    throw expired;
  });
  h.api.authorize.mock.mockImplementationOnce(async () => {
    throw new Error("NETWORK");
  });
  await h.tick();
  assert.equal(h.render().error.message, "NETWORK");
  await h.tick();
  assert.equal(h.api.authorize.mock.callCount(), 3);
  assert.equal(h.render().error, undefined);
});

test("transient recovery retries are bounded to three failed intervals", async (t) => {
  const h = setup(t);
  await h.start();
  h.api.heartbeat.mock.mockImplementation(async () => {
    throw new Error("NETWORK");
  });
  for (let i = 0; i < 5; i++) await h.tick();
  assert.equal(h.api.heartbeat.mock.callCount(), 3);
  assert.equal(h.render().error.message, "NETWORK");
});
