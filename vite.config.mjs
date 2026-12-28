import { defineConfig } from "vite";
import { cpSync } from "node:fs";
cpSync("node_modules/@mediapipe/tasks-vision/wasm", "public/wasm", {
  recursive: true,
  filter: (p) => !p.includes("mask_tracker"),
});
export default defineConfig({
  publicDir: false,
  build: {
    outDir: "public/game",
    lib: {
      entry: "engine/main.js",
      formats: ["es"],
      fileName: () => "arena.js",
    },
  },
});
