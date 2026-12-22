import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";

const source = readFileSync(new URL("../src/constants/design-tokens.ts", import.meta.url), "utf8");
const { palettes, mobileGradients } = await import(
  `data:text/javascript,${encodeURIComponent(stripTypeScriptTypes(source))}`
);
const colors = palettes.dark;
const web = readFileSync(new URL("../../web/src/styles/theme.css", import.meta.url), "utf8");
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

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

test("sheet close and header search have no background or border and retain icon touch targets", () => {
  const field = read("../src/components/ui/select-field.tsx");
  const header = read("../src/features/home/components/home-masthead.tsx");
  const close = field.match(/<Button[^>]*accessibilityLabel=\{closeLabel\}[^>]*>/s)?.[0];
  const search = header.match(/<Button[^>]*accessibilityLabel=\{t\("search"\)\}[^>]*>/s)?.[0];
  for (const button of [close, search]) {
    assert.ok(button);
    assert.match(button, /variant="ghost"/);
    assert.match(button, /size="icon"/);
    assert.match(button, /className="border-0 bg-transparent"/);
  }
  assert.match(field, /onPress=\{close\}/);
  assert.match(header, /router.navigate\("\/\(tabs\)\/search"\)/);
  assert.match(read("../src/components/ui/button.tsx"), /icon: "h-12 w-12"/);
});

test("select-sheet headings have no separate background or sticky overlap with options", () => {
  const field = read("../src/components/ui/select-field.tsx");
  const heading = field.split("ListHeaderComponent={")[1]?.split("{search ?")[0];
  assert.ok(heading);
  assert.doesNotMatch(field, /stickyHeaderIndices/);
  assert.doesNotMatch(heading, /backgroundColor|SurfaceGradient|mobileGradients|border-b/);
  assert.match(field, /variant=\{checked \? "default" : "ghost"\}/);
  assert.match(field, /accessibilityState=\{\{ checked \}\}/);
  assert.match(field, /checked \? <Check/);
});

test("Android shares the web graphite panel, without blue ambient or selected backgrounds", () => {
  const webColor = (name) =>
    web.match(new RegExp(`--${name}:\\s*(#[\\da-f]+);`, "i"))?.[1].toUpperCase();
  assert.deepEqual(mobileGradients.panel, [webColor("accent"), webColor("card")]);
  assert.deepEqual(mobileGradients.screen, [colors.secondary, colors.background]);
  assert.deepEqual(mobileGradients.selected, [colors.primary, "#20242C"]);
  assert.doesNotMatch(JSON.stringify({ colors, mobileGradients }), /131d2e|293244/i);
});

test("text, statuses and input borders keep contrast across the native gradient endpoints", () => {
  const backgrounds = [colors.background, ...mobileGradients.panel, ...mobileGradients.selected];
  for (const background of backgrounds) {
    for (const foreground of [colors.foreground, colors.muted])
      assert.ok(contrast(foreground, background) >= 4.5, `${foreground} on ${background}`);
    assert.ok(contrast(colors.input, background) >= 3, `Input border on ${background}`);
  }
  for (const background of [colors.background, ...mobileGradients.panel])
    for (const foreground of [colors.destructive, colors.success, colors.warning])
      assert.ok(contrast(foreground, background) >= 4.5, `${foreground} on ${background}`);
});

test("native decorative gradients are noninteractive, diagonal and cover the screen", () => {
  const component = read("../src/components/ui/gradient-surface.tsx");
  assert.match(component, /wash: \{ \.\.\.StyleSheet\.absoluteFill \}/);
  assert.match(component, /const start = \{ x: 0, y: 0 \}/);
  assert.match(component, /const end = \{ x: 1, y: 1 \}/);
  assert.equal((component.match(/pointerEvents="none"/g) ?? []).length, 2);
  assert.match(component, /Math\.max\(0, radius - 1\)/);
  assert.doesNotMatch(component, /bg-secondary|height: 280/);
  const input = read("../src/components/ui/input.tsx");
  assert.match(input, /<TextInput/);
  assert.match(input, /<SurfaceGradient radius=\{9999\}/);
  assert.match(input, /bg-transparent/);
  const sheet = read("../src/components/ui/select-field.tsx");
  assert.match(sheet, /Platform\.OS === "web" \? TextInput : BottomSheetTextInput/);
  assert.match(sheet, /keyboardShouldPersistTaps="handled"/);
});
