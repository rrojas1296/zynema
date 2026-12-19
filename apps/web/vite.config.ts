import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    allowedHosts: ["herbal-semisweet-good.ngrok-free.dev"],
    proxy: {
      "/api/": {
        target: process.env.ZYNEMA_API_UPSTREAM ?? "http://127.0.0.1:8000",
        changeOrigin: false,
      },
    },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
