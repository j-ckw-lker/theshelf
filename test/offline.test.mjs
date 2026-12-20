import assert from "node:assert/strict";
import { warmPosterCache } from "../src/services/offline.js";

const cached = new Set(["https://image.tmdb.org/t/p/w92/already.jpg"]);
const requests = [];
const cacheStorage = { match: async (url) => cached.has(url) ? { ok: true } : undefined };
const fetcher = async (url, options) => {
  requests.push({ url, options });
  if (url.endsWith("/failed.jpg")) return { ok: false };
  if (url.endsWith("/uncached.jpg")) return { ok: true };
  cached.add(url);
  return { ok: true };
};

const done = await warmPosterCache(["/already.jpg", "/saved.jpg", "/failed.jpg", "/uncached.jpg", "/saved.jpg"],
  { fetcher, cacheStorage, concurrency: 2 });
assert.deepEqual(new Set(done), new Set(["/already.jpg", "/saved.jpg"]));
assert.equal(requests.some((r) => r.url.endsWith("/already.jpg")), false, "already cached art is not fetched again");
assert.equal(requests.every((r) => r.options.mode === "cors"), true, "warm requests expose HTTP success instead of opaque no-cors responses");

console.log("\n3 offline poster checks passed");
