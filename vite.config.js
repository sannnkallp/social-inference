import { defineConfig } from "vite";

// Vite serves index.html and bundles CSS from src/.
// public/ files (app.js, favicon.svg) are copied to dist/ unchanged.
export default defineConfig({
  root: ".",
  publicDir: "public",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
    target: "es2019",
  },
  server: {
    port: 5173,
    host: true,
  },
  preview: {
    port: 4173,
    host: true,
  },
});
