import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execSync } from "node:child_process";
import { LOOKS, TONED, DEFAULT_LOOK } from "./src/theme/looks.js";

// Build id shown in Preferences and checked against /version.json, so an installed app can tell it is running an old build.
const sha = (process.env.VERCEL_GIT_COMMIT_SHA || (() => { try { return execSync("git rev-parse HEAD").toString().trim(); } catch { return "dev"; } })()).slice(0, 7);
const BUILD = { id: sha, at: new Date().toISOString() };
// index.html's boot script paints the saved look before the app starts; it gets the look list from the same registry the app uses.
const lookBoot = JSON.stringify({ looks: Object.fromEntries(Object.entries(LOOKS).map(([k, l]) => [k, [l.bar, l.darkBar || ""]])), toned: [...TONED], def: DEFAULT_LOOK });
const bootLooks = { name: "boot-looks", transformIndexHtml: (html) => html.replace("__LOOK_BOOT__", lookBoot) };
// It also lists the build's scripts, which the service worker saves so every screen opens offline (all but the barcode reader: big, and no use offline).
const versionFile = { name: "version-file", generateBundle(_, bundle) {
  const files = Object.values(bundle).filter((c) => c.type === "chunk" && !c.moduleIds.some((m) => m.includes("@zxing"))).map((c) => "/" + c.fileName);
  this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ ...BUILD, files }) });
} };

export default defineConfig({ plugins: [react(), versionFile, bootLooks], define: { __BUILD__: JSON.stringify(BUILD) }, build: {
  chunkSizeWarningLimit: 800,
  // React and the bundled collection rarely change: in files of their own, a new version only re-downloads the app's code.
  rollupOptions: { output: { manualChunks: { react: ["react", "react-dom"], films: ["src/data/bundled/collection.json"] } } },
} });
