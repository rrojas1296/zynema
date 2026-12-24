import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { tizen6Css } from "./scripts/tizen6-css.mjs";

export default defineConfig(({ mode }) => {
  const tizen6 = mode === "tizen6";
  const webos22 = mode === "webos22";
  const legacyWidget = tizen6 || webos22;
  const target = tizen6 ? "chrome76" : webos22 ? "chrome87" : "chrome120";
  return {
    plugins: [react(), tailwindcss(), {
      name: "zynema-tizen6-widget",
      apply: "build",
      transformIndexHtml: {
        order: "post",
        handler(html) {
          // Widgets load from local storage. Use a classic entry to avoid
          // the module loader's CORS checks on the widget's own files.
          return legacyWidget
            ? html.replace('<script type="module" crossorigin ', '<script defer ')
                .replace('<link rel="stylesheet" crossorigin ', '<link rel="stylesheet" ')
            : html;
        },
      },
      generateBundle: {
        order: "post",
        handler(_, bundle) {
          if (!legacyWidget) return;
          for (const asset of Object.values(bundle)) {
            if (asset.type === "asset" && asset.fileName.endsWith(".css")) {
              // Chromium 87 has native flex gap; M76 still needs the margin fallback.
              asset.source = tizen6Css(String(asset.source), { supportsFlexGap: webos22 });
            }
          }
        },
      },
    }],
    base: "./",
    resolve: { tsconfigPaths: true },
    build: {
      target,
      cssTarget: target,
      ...(legacyWidget && {
        outDir: tizen6 ? "dist-tizen6" : "dist-webos22",
        modulePreload: false,
        cssCodeSplit: false,
        rolldownOptions: {
          // Vite still emits an empty preload call for the inlined player.
          onwarn(warning, warn) {
            if (warning.code !== "EMPTY_IMPORT_META") warn(warning);
          },
          output: { format: "iife" as const, codeSplitting: false },
        },
      }),
    },
  };
});
