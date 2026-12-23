import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";

const sourceRoot = new URL("../src/", import.meta.url);
const loader = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/"))
      return nextResolve(new URL(`${specifier.slice(2)}.ts`, sourceRoot).href, context);
    if (context.parentURL?.startsWith(sourceRoot.href) && specifier.startsWith("."))
      return nextResolve(`${specifier}.ts`, context);
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (!url.startsWith(sourceRoot.href)) return nextLoad(url, context);
    return {
      format: "module",
      shortCircuit: true,
      source: stripTypeScriptTypes(readFileSync(new URL(url), "utf8")),
    };
  },
});
const { PlaybackSession } = await import("../src/features/playback/services/playback-session.ts");
const { ApiError } = await import("../src/shared/http/api-error.ts");
loader.deregister();

function setup(t, expiresIn = 14400) {
  t.mock.timers.enable({ apis: ["Date"], now: 1000 });
  const listeners = new Map();
  let tick;
  globalThis.document = {
    hidden: false,
    addEventListener: (name, fn) => listeners.set(name, fn),
    removeEventListener: (name) => listeners.delete(name),
  };
  globalThis.window = {
    setInterval: (fn) => {
      tick = fn;
      return 1;
    },
    clearInterval() {},
  };
  let position = 0;
  let paused = true;
  const engine = {
    load: t.mock.fn(async () => {}),
    seek: (next) => {
      position = next;
    },
    position: () => position,
    duration: () => 7200,
    paused: () => paused,
    play: async () => {
      paused = false;
    },
    pause: () => {
      paused = true;
    },
    release() {},
  };
  let sessionNumber = 0;
  const api = {
    server: { url: "https://zynema.example" },
    call: t.mock.fn(async (route, options) => {
      if (route === "/playback") {
        sessionNumber++;
        return {
          sessionId: `session-${sessionNumber}`,
          url: `/stream/${sessionNumber}`,
          expiresIn,
          position: 12,
        };
      }
      if (route === "/playback/heartbeat")
        return options.body.renew ? { url: "/stream/renewed", expiresIn } : null;
    }),
  };
  const session = new PlaybackSession(engine, api, {
    kind: "movie",
    id: "movie",
    profileId: "profile",
  });
  t.after(() => session.dispose());
  return {
    session,
    api,
    engine,
    tick: async () => {
      tick();
      await setImmediate();
    },
    hide() {
      document.hidden = true;
      listeners.get("visibilitychange")();
    },
  };
}

test("TV keeps a healthy stream after URL expiration", async (t) => {
  const h = setup(t, 300);
  await h.session.start("file");
  t.mock.timers.setTime(302000);
  await h.tick();
  assert.equal(h.engine.load.mock.callCount(), 1);
  const heartbeat = h.api.call.mock.calls.find(
    (call) => call.arguments[0] === "/playback/heartbeat",
  );
  assert.equal(heartbeat.arguments[1].body.renew, false);
});

test("TV reauthorizes a stale session on resume even when the URL has hours left", async (t) => {
  const h = setup(t);
  await h.session.start("file");
  h.engine.seek(145);
  h.hide();
  t.mock.timers.setTime(100000);
  document.hidden = false;
  h.api.call.mock.mockImplementationOnce(async (route) => {
    assert.equal(route, "/playback/heartbeat");
    throw new ApiError(404, "PLAYBACK_EXPIRED");
  });
  await h.session.toggle("play");
  assert.equal(h.engine.position(), 145);
  assert.equal(h.engine.paused(), false);
  assert.equal(h.engine.load.mock.callCount(), 2);
  const authorizations = h.api.call.mock.calls.filter((call) => call.arguments[0] === "/playback");
  assert.equal(authorizations.length, 2);
  assert.equal(authorizations[1].arguments[1].body.previousId, "session-1");
});

test("TV seek renewal preserves a paused state", async (t) => {
  const h = setup(t, 300);
  await h.session.start("file");
  h.engine.pause();
  t.mock.timers.setTime(260000);
  await h.session.seek(0);
  assert.equal(h.engine.position(), 0);
  assert.equal(h.engine.paused(), true);
  assert.equal(h.engine.load.mock.callCount(), 2);
});

for (const action of ["seek", "resume"]) {
  test(`TV invalidated ${action} cannot move or resume a new selection after renewal`, async (t) => {
    const h = setup(t, 300);
    await h.session.start("file");
    h.engine.pause();
    t.mock.timers.setTime(260000);
    let renew;
    let valid = true;
    h.api.call.mock.mockImplementationOnce(async (route) => {
      assert.equal(route, "/playback/heartbeat");
      await new Promise((resolve) => { renew = resolve; });
      return { url: "/stream/renewed", expiresIn: 300 };
    });
    const pending = action === "seek"
      ? h.session.seek(300, () => valid)
      : h.session.toggle("play", () => valid);
    valid = false;
    renew();
    await pending;
    assert.equal(h.engine.position(), 12);
    assert.equal(h.engine.paused(), true);
  });
}
