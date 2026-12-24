import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(new URL("../package.json", import.meta.url));
const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

test("NativeWind's JSX Babel plugin is a direct build dependency, not an incidental pnpm hoist", () => {
  const plugin = "@babel/plugin-transform-react-jsx";
  assert.ok(manifest.devDependencies[plugin], `${plugin} must be declared in the mobile app for EAS builds`);
  assert.ok(require.resolve(plugin), `${plugin} must resolve from the mobile project`);
});
