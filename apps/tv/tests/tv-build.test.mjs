import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { loadConfigFromFile } from "vite";
import { tizen6Css } from "../scripts/tizen6-css.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

async function config(mode) {
  return (await loadConfigFromFile({ command: "build", mode }, join(root, "vite.config.ts"), root)).config;
}

test("webOS 22 targets Chromium 87 in a separate classic-script build", async () => {
  const { build, plugins } = await config("webos22");
  assert.equal(build.target, "chrome87");
  assert.equal(build.cssTarget, "chrome87");
  assert.equal(build.outDir, "dist-webos22");
  assert.equal(build.modulePreload, false);
  assert.equal(build.rolldownOptions.output.format, "iife");
  assert.equal(build.rolldownOptions.output.codeSplitting, false);
  const widget = plugins.find((plugin) => plugin.transformIndexHtml);
  const html = widget.transformIndexHtml.handler('<script type="module" crossorigin src="./app.js"></script><link rel="stylesheet" crossorigin href="./app.css">');
  assert.match(html, /<script defer src=/);
  assert.doesNotMatch(html, /type="module"|crossorigin/);
  const bundle = { css: { type: "asset", fileName: "app.css", source: "@layer utilities{.gap-4{gap:1rem}}" } };
  widget.generateBundle.handler({}, bundle);
  assert.doesNotMatch(bundle.css.source, /@layer|margin-left|margin-top/);
  assert.match(bundle.css.source, /gap:1rem/);
});

test("Tizen 6 and modern TV retain their original build settings", async () => {
  const tizen = await config("tizen6");
  assert.equal(tizen.build.target, "chrome76");
  assert.equal(tizen.build.outDir, "dist-tizen6");
  assert.equal(tizen.build.modulePreload, false);
  assert.equal(tizen.build.rolldownOptions.output.format, "iife");
  const modern = await config("production");
  assert.equal(modern.build.target, "chrome120");
  assert.equal(modern.build.outDir, undefined);
  assert.equal(modern.build.rolldownOptions, undefined);
});

test("webOS 22 keeps native flex gaps while Tizen 6 keeps its margin fallback", () => {
  const css = "@layer utilities{.gap-4{gap:1rem}.aspect-video{aspect-ratio:16/9}.item:focus-visible{color:white}}";
  const tizen = tizen6Css(css);
  const webos = tizen6Css(css, { supportsFlexGap: true });
  assert.match(tizen, /margin-left/);
  assert.match(tizen, /margin-top/);
  assert.doesNotMatch(webos, /margin-left|margin-top|margin-right|margin-bottom/);
  assert.match(webos, /gap:1rem/);
  assert.doesNotMatch(webos, /@layer|:focus-visible/);
  assert.match(webos, /padding-top:\s*56\.25%/);
  assert.equal(tizen, tizen6Css(css, { supportsFlexGap: false }));
});

function fixture(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "zynema-tv-package-")));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  function put(path, contents) {
    const destination = join(dir, path);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, contents);
  }
  put("scripts/package.mjs", readFileSync(join(root, "scripts/package.mjs")));
  put("dist/index.html", "modern");
  put("dist-tizen6/index.html", "tizen6");
  put("dist-webos22/index.html", "webos22");
  put("platform/tizen/config.xml", '<widget><tizen:application required_version="9.0" /></widget>');
  put("platform/webos/appinfo.json", readFileSync(join(root, "platform/webos/appinfo.json")));
  put("src/assets/brand/icon.png", "icon");
  put("artifacts/tizen6/keep.txt", "existing Samsung package");
  return { dir, put };
}

function runPackage(dir, platform, ...args) {
  return spawnSync(process.execPath, [join(dir, "scripts/package.mjs"), platform, ...args], { encoding: "utf8" });
}

test("webOS 22 staging uses its own assets and LG manifest, leaving Samsung untouched", (t) => {
  const { dir } = fixture(t);
  const result = runPackage(dir, "webos22", "--stage");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(dir, "artifacts/webos22/index.html"), "utf8"), "webos22");
  assert.equal(JSON.parse(readFileSync(join(dir, "artifacts/webos22/appinfo.json"))).id, "app.zynema.tv");
  assert.equal(existsSync(join(dir, "artifacts/webos22/config.xml")), false);
  assert.equal(readFileSync(join(dir, "artifacts/tizen6/keep.txt"), "utf8"), "existing Samsung package");
  assert.equal(readFileSync(join(dir, "dist-tizen6/index.html"), "utf8"), "tizen6");
});

test("webOS 22 packages with the LG CLI, isolated output and no second minification", (t) => {
  const { dir, put } = fixture(t);
  put("bin/ares-package", '#!/usr/bin/env node\nrequire("node:fs").writeFileSync(process.env.ZYNEMA_TEST_ARGS, JSON.stringify(process.argv.slice(2)));\n');
  chmodSync(join(dir, "bin/ares-package"), 0o755);
  const captured = join(dir, "args.json");
  const result = spawnSync(process.execPath, [join(dir, "scripts/package.mjs"), "webos22"], {
    encoding: "utf8",
    env: { ...process.env, PATH: `${join(dir, "bin")}:${process.env.PATH}`, ZYNEMA_TEST_ARGS: captured, ZYNEMA_TIZEN_PROFILE: "" },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(readFileSync(captured)), [join(dir, "artifacts/webos22"), "--no-minify", "-o", join(dir, "artifacts/webos22")]);
  assert.equal(readFileSync(join(dir, "artifacts/tizen6/keep.txt"), "utf8"), "existing Samsung package");
});

test("webOS 22 never silently packages the modern build if its build is missing", (t) => {
  const { dir } = fixture(t);
  rmSync(join(dir, "dist-webos22"), { recursive: true });
  const result = runPackage(dir, "webos22", "--stage");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /build:webos22/);
  assert.equal(existsSync(join(dir, "artifacts/webos22")), false);
});

test("existing modern LG and Samsung staging keep their original manifests and directories", (t) => {
  const { dir } = fixture(t);
  for (const [platform, entry, manifest] of [
    ["webos", "modern", "appinfo.json"],
    ["tizen", "modern", "config.xml"],
    ["tizen6", "tizen6", "config.xml"],
  ]) {
    const result = runPackage(dir, platform, "--stage");
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(join(dir, `artifacts/${platform}/index.html`), "utf8"), entry);
    assert.ok(existsSync(join(dir, `artifacts/${platform}/${manifest}`)));
  }
  assert.match(readFileSync(join(dir, "artifacts/tizen/config.xml"), "utf8"), /required_version="9.0"/);
  assert.match(readFileSync(join(dir, "artifacts/tizen6/config.xml"), "utf8"), /required_version="6.0"/);
});
