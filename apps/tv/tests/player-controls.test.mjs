import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (file) => readFileSync(new URL(`../src/features/playback/components/${file}`, import.meta.url), "utf8");
const player = read("player-screen.tsx");
const options = read("player-options.tsx");

test("TV transport removes on-screen ±10 buttons but retains remote media seeking", () => {
  assert.doesNotMatch(player, /data-focus="player-(forward|rewind)"|RotateCw,/);
  assert.match(player, /MediaFastForward/);
  assert.match(player, /MediaRewind/);
  assert.match(player, /seeker\.quick\(offset, seekContext\(\)\)/);
});

test("TV speed access is an accessible icon and the panel contains only rates", () => {
  const button = player.match(/data-focus="player-options"[\s\S]*?<\/Button>/)?.[0];
  assert.match(button, /aria-label=\{t\("Velocidad de reproducción"/);
  assert.match(button, /<Gauge size=/);
  assert.doesNotMatch(button, /<\/?>span|Opciones/);
  assert.match(options, /const speeds = \[0\.5, 0\.75, 1, 1\.25, 1\.5, 1\.75, 2\]/);
  assert.match(options, /aria-pressed=\{rate === speed\}/);
  assert.doesNotMatch(options, /versions|selected|selectVersion|Monitor/);
});

test("episode navigation lives only below the timeline, including the ended state", () => {
  const [above, footer] = player.split("<PlayerTimeline");
  assert.doesNotMatch(above, /data-focus="player-(previous|next)"/);
  const controls = footer.split("</section>")[0];
  for (const name of ["previous", "next", "episodes", "options"]) {
    assert.ok(controls.includes(`data-focus="player-${name}"`));
  }
  assert.match(controls, /series && episodes\.length > 0/);
  assert.match(controls, /disabled=\{!ready \|\| !previous\}/);
  assert.match(controls, /disabled=\{!ready \|\| !next\}/);
  assert.match(controls, /ref=\{nextButton\}/);
  assert.match(above, /next \? nextButton\.current : replayButton\.current/);
});

test("secondary transport actions remain transparent with a non-filled focus indicator", () => {
  const css = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
  assert.match(player, /const pill = "tv-player-control min-h-12!"/);
  assert.equal((css.match(/not\(\.tv-player-control\)/g) ?? []).length, 2);
  assert.match(css, /\.tv-player-control\[data-focus\] \{[^}]*background-color: transparent !important;[^}]*background-image: none !important;/);
  assert.match(css, /\.tv-player-control\[data-focus\]:not\(:disabled\):focus,[\s\S]*?border-color: var\(--tv-focus\) !important;/);
});

test("episode dialog stays compact and scrolls seasons and episodes independently", () => {
  const panel = read("player-panel.tsx");
  const episodes = read("player-episodes.tsx");
  assert.match(panel, /h-\[60vh\] max-h-\[36rem\]/);
  assert.doesNotMatch(panel, /h-full max-h-full|rounded-none/);
  assert.match(panel, /min-h-0 flex-1 overflow-hidden/);
  assert.match(panel, /scrollIntoView\(\{ block: "nearest", inline: "nearest" \}\)/);
  assert.match(episodes, /sm:grid-cols-\[9\.5rem_minmax\(0,1fr\)\]/);
  assert.match(episodes, /max-h-40 gap-2 overflow-auto/);
  assert.match(episodes, /flex-1 space-y-2 overflow-y-auto/);
  assert.match(episodes, /key=\{season.id\}/);
  assert.doesNotMatch(episodes, /<header|<h2/);
  assert.match(episodes, /aria-current=\{active \? "true" : undefined\}/);
  assert.match(episodes, /disabled=\{active \|\| disabled\}/);
});
