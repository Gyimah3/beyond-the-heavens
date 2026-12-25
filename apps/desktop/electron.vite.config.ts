import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";
import type { Plugin } from "vite";

const apps = resolve(import.meta.dirname, "..");

/** Added to built pages only, because Vite's development server needs inline scripts. */
const contentSecurityPolicy: Plugin = {
  name: "content-security-policy",
  apply: "build",
  transformIndexHtml: () => [
    {
      tag: "meta",
      attrs: {
        "http-equiv": "Content-Security-Policy",
        content: [
          "default-src 'self'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' bth-picture: blob:",
          "media-src bth-picture: blob:",
        ].join("; "),
      },
      injectTo: "head-prepend",
    },
  ],
};

export default defineConfig({
  main: {
    build: { rollupOptions: { input: resolve(import.meta.dirname, "src/main/index.ts") } },
  },
  preload: {
    build: {
      // A sandboxed preload script cannot load a second file.
      isolatedEntries: true,
      rollupOptions: {
        input: {
          operator: resolve(import.meta.dirname, "src/preload/operator.ts"),
          output: resolve(import.meta.dirname, "src/preload/output.ts"),
        },
        // Sandboxed preload scripts must be CommonJS.
        output: { format: "cjs", entryFileNames: "[name].cjs" },
      },
    },
  },
  renderer: {
    root: apps,
    plugins: [react(), contentSecurityPolicy],
    build: {
      outDir: resolve(import.meta.dirname, "out/renderer"),
      emptyOutDir: true,
      rollupOptions: {
        input: {
          operator: resolve(apps, "operator/index.html"),
          output: resolve(apps, "output/index.html"),
        },
      },
    },
  },
});
