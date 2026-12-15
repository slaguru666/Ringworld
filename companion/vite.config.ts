import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// `npm run build` → companion/dist (multi-file, for GitHub Pages or any static host)
// `npm run build:single` → companion/dist-single/index.html (one self-contained file)
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: mode === "single" ? [preact(), viteSingleFile()] : [preact()],
  server: { fs: { allow: [".."] } },
  build: {
    outDir: mode === "single" ? "dist-single" : "dist",
    emptyOutDir: true
  }
}));
