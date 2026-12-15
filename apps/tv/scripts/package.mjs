import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const [platform, mode] = process.argv.slice(2);
if (!["tizen", "webos"].includes(platform) || (mode && mode !== "--stage")) {
  console.error("Uso: node scripts/package.mjs tizen|webos [--stage]");
  process.exit(1);
}
const dist = resolve(root, "dist");
if (!existsSync(resolve(dist, "index.html"))) {
  console.error("Ejecuta pnpm build antes de preparar el paquete TV.");
  process.exit(1);
}
const stage = resolve(root, "artifacts", platform);
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
cpSync(dist, stage, { recursive: true });
cpSync(resolve(root, "platform", platform), stage, { recursive: true });
if (platform === "tizen")
  copyFileSync(resolve(root, "src/assets/brand/icon.png"), resolve(stage, "icon.png"));
if (mode === "--stage") {
  console.log(`Paquete sin firmar preparado en ${stage}`);
} else {
  const profile = process.env.ZYNEMA_TIZEN_PROFILE;
  if (platform === "tizen" && !profile) {
    console.error("Configura ZYNEMA_TIZEN_PROFILE con un perfil de certificados Samsung del SDK.");
    process.exit(1);
  }
  const executable = platform === "tizen" ? "tizen" : "ares-package";
  const args =
    platform === "tizen"
      ? ["package", "-t", "wgt", "-s", profile, "--", stage]
      : [stage, "-o", resolve(root, "artifacts")];
  const run = spawnSync(executable, args, { stdio: "inherit", cwd: stage });
  if (run.error) console.error(`No se pudo ejecutar ${executable}: ${run.error.message}`);
  process.exitCode = run.status ?? 1;
}
