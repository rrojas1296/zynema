import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const theme = readFileSync(new URL("../src/styles/theme.css", import.meta.url), "utf8");
function token(name) {
  const value = theme.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();
  assert.ok(value, `Missing theme token: ${name}`);
  const reference = /^var\(--([\w-]+)\)$/.exec(value);
  return reference ? token(reference[1]) : value;
}
function luminance(hex) {
  const rgb = hex.match(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i);
  assert.ok(rgb, `Expected an sRGB color, received ${hex}`);
  const channels = rgb.slice(1).map((part) => {
    const channel = parseInt(part, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrast(a, b) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test("passive surfaces stay graphite, separate from the dark-blue selection role", () => {
  assert.notEqual(token("muted"), token("secondary"));
  assert.match(token("surface-wash"), /var\(--accent\)/);
  assert.doesNotMatch(token("surface-wash"), /var\(--secondary\)/);
  assert.match(
    token("surface-panel"),
    /linear-gradient\([\s\S]*var\(--accent\)[\s\S]*var\(--card\)/,
  );
  assert.match(token("surface-selected"), /linear-gradient\([\s\S]*var\(--secondary\)/);
});

test("normal and secondary text meet AA at all neutral and selected gradient endpoints", () => {
  const backgrounds = ["background", "card", "accent", "sidebar", "secondary", "primary"].map(
    token,
  );
  const selectedStart = token("surface-selected").match(/#[\da-f]{6}/i)?.[0];
  assert.ok(selectedStart);
  backgrounds.push(selectedStart);
  for (const foreground of ["foreground", "muted-foreground"])
    for (const background of backgrounds)
      assert.ok(
        contrast(token(foreground), background) >= 4.5,
        `${foreground} on ${background} must meet 4.5:1`,
      );
});

test("semantic status text and focus rings remain legible on dark surfaces", () => {
  for (const foreground of ["destructive", "success", "warning"])
    for (const background of ["background", "card", "accent"])
      assert.ok(
        contrast(token(foreground), token(background)) >= 4.5,
        `${foreground} on ${background}`,
      );
  for (const background of ["background", "card", "secondary"])
    assert.ok(contrast(token("ring"), token(background)) >= 3, `Focus ring on ${background}`);
  for (const background of ["background", "card"])
    assert.ok(contrast(token("input"), token(background)) >= 3, `Control border on ${background}`);
});
