import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { tizen6Css } from "../scripts/tizen6-css.mjs";

const theme = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");
const token = (name) => theme.match(new RegExp(`--tv-${name}:\\s*([^;]+);`))?.[1];
const utility = (name) => theme.match(new RegExp(`@utility tv-surface-${name} \\{([^}]+)\\}`))?.[1];
function luminance(hex) {
  const channels = hex
    .slice(1)
    .match(/../g)
    .map((part) => {
      const value = parseInt(part, 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrast(a, b) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test("TV uses neutral linear gradients for ambient, panel and selected surfaces", () => {
  assert.equal(token("selected"), "#20242c");
  assert.equal(token("primary"), "#292d35");
  assert.match(
    utility("wash"),
    /linear-gradient\(155deg, var\(--tv-control\), var\(--tv-background\) 78%\)/,
  );
  assert.doesNotMatch(utility("wash"), /--tv-selected/);
  for (const name of ["wash", "panel", "selected", "header", "play"]) {
    assert.match(utility(name), /background-color:/);
    assert.match(utility(name), /background-image: linear-gradient\(/);
    assert.doesNotMatch(utility(name), /oklab|oklch|color-mix/);
  }
});

test("cinematic TV preserves every previous palette token without adding a red accent", () => {
  const previous = {
    background: "#090b11",
    ink: "#f4f4f6",
    panel: "#11151d",
    control: "#191e28",
    primary: "#292d35",
    line: "#303641",
    input: "#7d838e",
    muted: "#afb1bb",
    accent: "#e1e1e7",
    selected: "#20242c",
    focus: "#f4f4f6",
  };
  for (const [name, value] of Object.entries(previous)) assert.equal(token(name), value, name);
  assert.match(utility("play"), /var\(--tv-primary\)/);
  assert.match(utility("play"), /var\(--tv-selected\)/);
  assert.doesNotMatch(utility("play"), /#[0-9a-f]/i);
});

test("Tizen profile sizing uses the same responsive token as the redesigned picker", () => {
  const source = readFileSync(
    new URL("../src/features/profiles/components/profile-screen.tsx", import.meta.url),
    "utf8",
  );
  assert.equal((source.match(/basis-\[var\(--tv-profile-width\)\]/g) ?? []).length, 2);
  const output = tizen6Css(
    `:root { --tv-profile-width: ${token("profile-width")}; } .aspect-square { aspect-ratio: 1 / 1; }`,
  );
  assert.match(output, /--tv-profile-width: 13vw/);
  assert.match(output, /width: calc\(var\(--tv-profile-width\) - \.9rem - 2px\)/);
  assert.doesNotMatch(output, /9rem - 1\.25rem/);
});

test("hero, navigation and two-line tile captions remain readable over white artwork", () => {
  const hero = theme.match(
    /linear-gradient\(90deg, #[0-9a-f]{8}, (#[0-9a-f]{8}) calc\(34rem \+ var\(--tv-gutter\)\)/,
  )?.[1];
  const navigation = theme.match(
    /@utility tv-navigation \{\s*background-image: linear-gradient\(180deg, #[0-9a-f]{8}, (#[0-9a-f]{8})\)/,
  )?.[1];
  const tile = theme.match(
    /linear-gradient\(0deg, #[0-9a-f]{8}, (#[0-9a-f]{8}) calc\(100% - 1\.8rem\)/,
  )?.[1];
  assert.ok(
    parseInt(navigation.slice(7), 16) / 255 < 0.8,
    "Navigation must remain translucent, not a dark slab",
  );
  const navigationSource = readFileSync(
    new URL("../src/app/components/top-navigation.tsx", import.meta.url),
    "utf8",
  );
  assert.match(navigationSource, /font-medium text-ui-accent/);
  assert.doesNotMatch(navigationSource, /text-ui-muted/);
  for (const [matte, foregrounds] of [
    [hero, ["ink", "muted", "accent"]],
    [navigation, ["ink", "accent"]],
    [tile, ["ink", "muted", "accent"]],
    ["#20242ce6", ["ink", "muted", "accent"]],
  ]) {
    assert.ok(matte, "The entire text footprint needs a protected matte");
    const alpha = parseInt(matte.slice(7), 16) / 255;
    const background =
      "#" +
      matte
        .slice(1, 7)
        .match(/../g)
        .map((part) =>
          Math.round(parseInt(part, 16) * alpha + 255 * (1 - alpha))
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
    for (const foreground of foregrounds)
      assert.ok(
        contrast(token(foreground), background) >= 4.5,
        `${foreground} over white through ${matte}`,
      );
  }
});

test("TV text, controls and remote focus retain contrast on every gradient endpoint", () => {
  for (const background of ["background", "panel", "control", "primary", "selected"]) {
    for (const foreground of ["ink", "muted"])
      assert.ok(
        contrast(token(foreground), token(background)) >= 4.5,
        `${foreground} on ${background}`,
      );
    assert.ok(contrast(token("focus"), token(background)) >= 3, `Focus on ${background}`);
    assert.ok(contrast(token("input"), token(background)) >= 3, `Input on ${background}`);
  }
});

test("Tizen 6 CSS lowering preserves the standard sRGB surface gradients", () => {
  const input = ["wash", "panel", "selected", "header", "play"]
    .map((name) => `.surface-${name} {${utility(name)}}`)
    .join("\n");
  const output = tizen6Css(input);
  for (const name of ["wash", "panel", "selected", "header", "play"]) {
    const gradient = utility(name).match(/background-image: ([^;]+);/)?.[1];
    assert.ok(output.includes(gradient), `${name} gradient was changed by compatibility lowering`);
  }
});

test("remote focus inverts the control, not its photographs or saved profile colors", () => {
  assert.ok(contrast(token("focus"), token("background")) >= 4.5);
  const rules = theme.slice(
    theme.indexOf("@layer utilities"),
    theme.indexOf("@utility tv-page-heading"),
  );
  const output = tizen6Css(rules);
  for (const css of [rules, output]) {
    assert.match(css, /background-image: none !important/);
    assert.match(css, /color: var\(--tv-focus-ink\) !important/);
    assert.match(css, /\.tv-focus-label:focus-within/);
    assert.match(css, /\.tv-focus-caption/);
    assert.match(css, /\.tv-media-surface/);
    assert.match(css, /background-clip: padding-box/);
    assert.match(css, /not\(\.tv-focus-passive\)/);
    assert.match(css, /not\(\.tv-focus-media\)/);
    assert.match(css, /not\(\.tv-focus-info\)/);
    assert.match(css, /not\(\s*:disabled\s*\)/);
    assert.doesNotMatch(css, /:has\(|outline:\s*[1-9]/);
  }
  assert.doesNotMatch(output, /@layer/);
});

test("media stays graphite while non-clickable detail blocks use a reading marker without a fill", () => {
  const details = readFileSync(
    new URL("../src/features/catalog/components/detail-information.tsx", import.meta.url),
    "utf8",
  );
  assert.equal((details.match(/className="tv-focus-info /g) ?? []).length, 4);
  assert.match(details, /tv-cast-section/);
  assert.match(details, /scroll-mt-12/);
  const rules = theme.slice(
    theme.indexOf("@layer utilities"),
    theme.indexOf("@utility tv-page-heading"),
  );
  for (const css of [rules, tizen6Css(rules)]) {
    assert.match(css, /background-color: var\(--tv-selected\)/);
    assert.match(css, /#20242ce6/);
    assert.match(
      css,
      /\.tv-focus-info:focus\s*\{\s*background-color: transparent;\s*background-image: none;/,
    );
    assert.match(css, /\.tv-cast-section:focus-within > h2::after/);
    assert.match(css, /h2\.tv-focus-info:focus::after/);
  }
});

test("auth centers the form and welcome copy against the viewport without a growing flex spacer", () => {
  const auth = readFileSync(
    new URL("../src/features/auth/components/auth-layout.tsx", import.meta.url),
    "utf8",
  );
  assert.match(auth, /data-auth-content/);
  assert.match(auth, /grid min-h-screen content-center items-center/);
  assert.match(auth, /data-auth-card/);
  assert.match(auth, /data-auth-message/);
  assert.doesNotMatch(auth, /flex-1|py-10/);
  assert.match(auth, /<header className="absolute/);
  assert.match(auth, /<footer className="absolute/);
  assert.match(auth, /max-\[720px\]:pt-\[6rem\]/);
});

test("header uses rounded surfaces and an integrated active marker, not an offset ring", () => {
  const navigation = theme.slice(
    theme.indexOf("@utility tv-nav-link"),
    theme.indexOf("@utility tv-surface-play"),
  );
  assert.match(navigation, /border: 1px solid transparent/);
  assert.match(navigation, /border-radius: 999px/);
  assert.match(navigation, /\[aria-current="page"\]::after/);
  assert.match(navigation, /background-color: var\(--tv-accent\)/);
  assert.match(theme, /--tv-focus-border: var\(--tv-input\)/);
  assert.doesNotMatch(navigation, /outline|box-shadow/);
});

test("played and remaining timeline segments keep at least 3:1 contrast at rest and in focus", () => {
  const css = readFileSync(
    new URL("../src/features/playback/components/player-timeline.css", import.meta.url),
    "utf8",
  );
  const base = css.match(/\.player-timeline \{([^}]+)\}/)?.[1];
  const focus = css.match(/\.player-timeline:focus:not\(:disabled\) \{([^}]+)\}/)?.[1];
  assert.match(base, /--track-color: var\(--tv-input\)/);
  assert.match(base, /--fill-color: var\(--tv-focus\)/);
  assert.ok(focus);
  assert.doesNotMatch(focus, /--(?:track|fill)-color:/);
  assert.ok(contrast(token("focus"), token("input")) >= 3);
  assert.match(
    css,
    /var\(--fill-color\) var\(--playback-progress\),\s*var\(--track-color\) var\(--playback-progress\)/,
  );
});

test("range and full-screen wake targets have dedicated borderless focus", () => {
  const source = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
  const range = source("../src/features/playback/components/player-timeline.tsx");
  const css = source("../src/features/playback/components/player-timeline.css");
  const player = source("../src/features/playback/components/player-screen.tsx");
  assert.match(range, /tv-focus-passive player-timeline/);
  assert.match(
    css,
    /:focus:not\(:disabled\) \{\s*--track-height: 0\.45rem;\s*--thumb-size: 1\.2rem;/,
  );
  assert.match(css, /forced-colors: active/);
  assert.match(player, /tv-focus-passive group absolute inset-0/);
  assert.doesNotMatch(player, /tv-wake-hint|OK ·/);
  assert.doesNotMatch(theme, /tv-wake-hint/);
  assert.match(player, /data-focus="player-show-controls"/);
  assert.match(player, /Mostrar controles de reproducción/);
  assert.match(theme, /\.tv-focus-solid:focus \{\s*transform: scale\(1\.12\)/);
});
