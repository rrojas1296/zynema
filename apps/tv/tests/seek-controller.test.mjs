import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";

const source = readFileSync(new URL("../src/features/playback/services/seek-controller.ts", import.meta.url), "utf8");
const { SeekController } = await import(`data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(source)).toString("base64")}`);

function setup(t, overrides = {}) {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 10000 });
  let preview = null;
  const actions = {
    preview: (value) => { preview = value; },
    pause: t.mock.fn(),
    restore: t.mock.fn(),
    apply: t.mock.fn(async () => {}),
    ...overrides,
  };
  const controller = new SeekController(actions);
  t.after(() => controller.reset());
  return {
    controller,
    actions,
    get preview() { return preview; },
    context: { position: 100, duration: 7200, playing: true },
  };
}

test("three +10 presses preview immediately and apply +30 once after 300 ms of inactivity", async (t) => {
  const s = setup(t);
  s.controller.quick(10, s.context);
  assert.equal(s.preview.destination, 110);
  t.mock.timers.tick(200);
  s.controller.quick(10, s.context);
  t.mock.timers.tick(200);
  s.controller.quick(10, s.context);
  assert.equal(s.preview.destination, 130);
  t.mock.timers.tick(299);
  assert.equal(s.actions.apply.mock.callCount(), 0);
  t.mock.timers.tick(1);
  assert.deepEqual(s.actions.apply.mock.calls[0].arguments.slice(0, 2), [130, null]);
  await Promise.resolve();
  assert.equal(s.preview, null);
  assert.equal(s.actions.pause.mock.callCount(), 0);
});

test("quick presses accumulate from the draft, not timeupdate, including direction changes", async (t) => {
  const s = setup(t);
  s.controller.quick(10, s.context);
  s.controller.quick(10, { ...s.context, position: 102 });
  s.controller.quick(-10, { ...s.context, position: 104 });
  assert.equal(s.preview.destination, 110);
  t.mock.timers.tick(300);
  await Promise.resolve();
  assert.equal(s.actions.apply.mock.callCount(), 1);
});

test("selection pauses once, previews only, and confirms one seek with original playback state", async (t) => {
  const s = setup(t);
  s.controller.step(1, false, s.context);
  s.controller.step(1, false, { ...s.context, playing: false });
  s.controller.release();
  assert.equal(s.preview.destination, 120);
  assert.equal(s.actions.pause.mock.callCount(), 1);
  assert.equal(s.actions.apply.mock.callCount(), 0);
  t.mock.timers.tick(1000);
  assert.equal(s.actions.apply.mock.callCount(), 0);
  await s.controller.confirm();
  assert.deepEqual(s.actions.apply.mock.calls[0].arguments.slice(0, 2), [120, true]);
  assert.equal(s.preview, null);
});

test("paused video stays paused after confirmation", async (t) => {
  const s = setup(t);
  s.controller.select({ ...s.context, playing: false }, -10);
  await s.controller.confirm();
  assert.deepEqual(s.actions.apply.mock.calls[0].arguments.slice(0, 2), [90, false]);
});

test("Back cancels without seeking and restores previous playback state", (t) => {
  const s = setup(t);
  s.controller.select(s.context, 30);
  assert.equal(s.controller.cancel(), true);
  assert.equal(s.preview, null);
  assert.deepEqual(s.actions.restore.mock.calls[0].arguments, [true]);
  assert.equal(s.actions.apply.mock.callCount(), 0);
  assert.equal(s.controller.cancel(), false);
});

test("hold is rate-limited and accelerates to 30 then 60 seconds", (t) => {
  const s = setup(t);
  s.controller.step(1, false, s.context);
  t.mock.timers.tick(180);
  assert.equal(s.preview.destination, 120);
  s.controller.step(1, true, s.context);
  assert.equal(s.preview.destination, 120);
  // Tick individually so the simulated Date advances at each scheduler invocation.
  for (let i = 0; i < 5; i++) t.mock.timers.tick(180);
  assert.equal(s.preview.destination, 190);
  for (let i = 0; i < 11; i++) t.mock.timers.tick(180);
  assert.equal(s.preview.destination, 550);
  s.controller.step(-1, true, s.context);
  assert.equal(s.preview.destination, 540);
  s.controller.release();
  t.mock.timers.tick(1000);
  assert.equal(s.preview.destination, 540);
  s.controller.step(1, true, s.context);
  assert.equal(s.preview.destination, 550);
});

test("clamps at the beginning and end, even for short titles", (t) => {
  const s = setup(t);
  s.controller.quick(-1000, s.context);
  assert.equal(s.preview.destination, 0);
  s.controller.quick(10000, s.context);
  assert.equal(s.preview.destination, 7199.95);
  s.controller.reset();
  s.controller.select({ position: 0, duration: 0.01, playing: false }, 10);
  assert.equal(s.preview.destination, 0);
});

test("entering selection cancels the debounce and preserves the pending destination", async (t) => {
  const s = setup(t);
  s.controller.quick(10, s.context);
  s.controller.select(s.context, 10);
  assert.equal(s.preview.destination, 120);
  t.mock.timers.tick(1000);
  assert.equal(s.actions.apply.mock.callCount(), 0);
  await s.controller.confirm();
  assert.equal(s.actions.apply.mock.callCount(), 1);
});

test("reset cancels pending work on source change or unmount", (t) => {
  const s = setup(t);
  s.controller.quick(10, s.context);
  s.controller.reset();
  t.mock.timers.tick(1000);
  assert.equal(s.actions.apply.mock.callCount(), 0);
  assert.equal(s.actions.restore.mock.callCount(), 0);
});

test("repeated confirmations or input during an in-flight seek cannot duplicate it", async (t) => {
  let finish;
  const s = setup(t, { apply: t.mock.fn(() => new Promise((resolve) => { finish = resolve; })) });
  s.controller.select(s.context, 10);
  const pending = s.controller.confirm();
  assert.equal(s.preview.mode, "applying");
  await s.controller.confirm();
  s.controller.select(s.context, 10);
  assert.equal(s.controller.cancel(), false);
  assert.equal(s.actions.apply.mock.callCount(), 1);
  finish();
  await pending;
  assert.equal(s.preview, null);
});

test("quick inputs during renewal are queued and applied serially after their own debounce", async (t) => {
  let finish;
  const s = setup(t, { apply: t.mock.fn(() => new Promise((resolve) => { finish = resolve; })) });
  s.controller.quick(10, s.context);
  t.mock.timers.tick(300);
  assert.equal(s.actions.apply.mock.callCount(), 1);
  s.controller.quick(10, s.context);
  s.controller.quick(10, s.context);
  assert.equal(s.preview.destination, 130);
  finish();
  await Promise.resolve();
  assert.equal(s.preview.mode, "quick");
  t.mock.timers.tick(299);
  assert.equal(s.actions.apply.mock.callCount(), 1);
  t.mock.timers.tick(1);
  assert.equal(s.actions.apply.mock.callCount(), 2);
  assert.deepEqual(s.actions.apply.mock.calls[1].arguments.slice(0, 2), [130, null]);
  finish();
  await Promise.resolve();
  assert.equal(s.preview, null);
});

test("an obsolete completion cannot erase a new draft after reset", async (t) => {
  let finish;
  const s = setup(t, { apply: t.mock.fn(() => new Promise((resolve) => { finish = resolve; })) });
  s.controller.select(s.context, 10);
  const pending = s.controller.confirm();
  const valid = s.actions.apply.mock.calls[0].arguments[2];
  assert.equal(valid(), true);
  s.controller.reset();
  assert.equal(valid(), false);
  s.controller.select(s.context, -10);
  finish();
  await pending;
  assert.equal(s.preview.destination, 90);
});
