import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { tizen6Css } from "../scripts/tizen6-css.mjs";

const source = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
const component = source("shared/components/loading-state.tsx");
const css = source("shared/components/loading-state.css");

test("TV loaders announce one status without becoming remote-focus targets", () => {
  assert.match(component, /data-loading\s/);
  assert.match(component, /role="status"/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /aria-atomic="true"/);
  assert.match(component, /aria-hidden="true"/);
  assert.doesNotMatch(component, /data-focus|tabIndex|useEffect|setInterval/);
});

test("screen loading owns the viewport instead of inheriting page padding", () => {
  const screen = css.match(/\[data-loading-layout="screen"\] \{([^}]+)\}/)?.[1];
  assert.match(screen, /position: fixed/);
  assert.match(screen, /inset: 0/);
  assert.match(screen, /pointer-events: none/);
  assert.match(screen, /margin: 0 !important/);
  assert.match(css, /align-items: center/);
  assert.match(css, /justify-content: center/);
  assert.match(css, /text-align: center/);
  assert.doesNotMatch(screen, /100dvh|100vh/);
});

test("loader motion is opt-in and its neutral styling survives Tizen 6 lowering", () => {
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{\s*\.tv-loading-indicator \{\s*animation:/);
  const lowered = tizen6Css(css);
  for (const token of ["--tv-ink", "--tv-accent", "--tv-muted"]) assert.ok(lowered.includes(token));
  assert.match(lowered, /position: fixed/);
  assert.match(lowered, /margin-top: 1.5rem/);
  assert.match(lowered, /margin-left: 0.75rem/);
  assert.doesNotMatch(lowered, /oklab|oklch|color-mix|:has\(/);
});

test("shared request states and player fallback use the same loader; errors retain retry", () => {
  const request = source("shared/components/request-status.tsx");
  assert.match(request, /<LoadingState layout=\{layout\}/);
  assert.match(request, /<Notice[^>]+retry=\{retry\}/);
  assert.match(source("app/components/player-route.tsx"), /<LoadingState/);
  assert.match(source("features/catalog/components/catalog-results.tsx"), /tab === "search" \? "region" : "screen"/);
  assert.match(source("features/catalog/components/search-screen.tsx"), /<LoadingState\s+layout="region"/);
  assert.match(source("features/settings/components/settings-screen.tsx"), /<LoadingState layout="region"/);
});
