import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execSync } from "node:child_process";

// Build id shown in Preferences and checked against /version.json, so an installed app can tell it is running an old build.
const sha = (process.env.VERCEL_GIT_COMMIT_SHA || (() => { try { return execSync("git rev-parse HEAD").toString().trim(); } catch { return "dev"; } })()).slice(0, 7);
const BUILD = { id: sha, at: new Date().toISOString() };
const versionFile = { name: "version-file", generateBundle() { this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify(BUILD) }); } };

export default defineConfig({ plugins: [react(), versionFile], define: { __BUILD__: JSON.stringify(BUILD) }, build: { chunkSizeWarningLimit: 800 } });
