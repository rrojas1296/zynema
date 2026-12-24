import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const [platform, mode] = process.argv.slice(2);
if (!["tizen", "tizen6", "webos", "webos22"].includes(platform) || (mode && mode !== "--stage")) {
  console.error("Uso: node scripts/package.mjs tizen|tizen6|webos|webos22 [--stage]");
  process.exit(1);
}
const legacy = platform === "tizen6";
const webos22 = platform === "webos22";
const samsung = platform === "tizen" || legacy;
const buildCommand = legacy ? "build:tizen6" : webos22 ? "build:webos22" : "build";
const dist = resolve(root, legacy ? "dist-tizen6" : webos22 ? "dist-webos22" : "dist");
if (!existsSync(resolve(dist, "index.html"))) {
  console.error(
    `Ejecuta pnpm ${buildCommand} antes de preparar el paquete TV.`,
  );
  process.exit(1);
}
const stage = resolve(root, "artifacts", platform);
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
cpSync(dist, stage, { recursive: true });
cpSync(resolve(root, "platform", samsung ? "tizen" : "webos"), stage, { recursive: true });
if (samsung) {
  copyFileSync(resolve(root, "src/assets/brand/icon.png"), resolve(stage, "icon.png"));
  if (legacy) {
    const config = resolve(stage, "config.xml");
    const manifest = readFileSync(config, "utf8");
    if (!/required_version="[\d.]+"/.test(manifest))
      throw new Error("Falta required_version en config.xml");
    writeFileSync(config, manifest.replace(/required_version="[\d.]+"/, 'required_version="6.0"'));
  }
}
if (mode === "--stage") {
  console.log(`Paquete sin firmar preparado en ${stage}`);
} else {
  const profile = process.env.ZYNEMA_TIZEN_PROFILE;
  if (samsung && !profile) {
    console.error("Configura ZYNEMA_TIZEN_PROFILE con un perfil de certificados Samsung del SDK.");
    process.exit(1);
  }
  const executable = samsung ? "tizen" : "ares-package";
  const args = samsung
    ? ["package", "-t", "wgt", "-s", profile, "--", stage]
    : webos22
      ? [stage, "--no-minify", "-o", stage]
      : [stage, "-o", resolve(root, "artifacts")];
  const run = spawnSync(executable, args, { stdio: "inherit", cwd: stage });
  if (run.error) console.error(`No se pudo ejecutar ${executable}: ${run.error.message}`);
  console.log({ erro: run.error });
  process.exitCode = run.status ?? 1;
}
