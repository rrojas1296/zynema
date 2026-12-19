import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { tizen6Css } from "./scripts/tizen6-css.mjs";

export default defineConfig(({ mode }) => {
  const tizen6 = mode === "tizen6";
  const target = tizen6 ? "chrome76" : "chrome120";
  return {
    plugins: [react(), tailwindcss(), {
      name: "zynema-tizen6-widget",
      apply: "build",
      transformIndexHtml: {
        order: "post",
        handler(html) {
          // Widgets load from local storage. Use a classic entry to avoid
          // the module loader's CORS checks on the widget's own files.
          return tizen6
            ? html.replace('<script type="module" crossorigin ', '<script defer ')
                .replace('<link rel="stylesheet" crossorigin ', '<link rel="stylesheet" ')
            : html;
        },
      },
      generateBundle: {
        order: "post",
        handler(_, bundle) {
          if (!tizen6) return;
          for (const asset of Object.values(bundle)) {
            if (asset.type === "asset" && asset.fileName.endsWith(".css")) {
              asset.source = tizen6Css(String(asset.source));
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
      ...(tizen6 && {
        outDir: "dist-tizen6",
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
