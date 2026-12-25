import assert from "node:assert/strict";
import { warmImageCache } from "../src/services/offline.js";

const w92 = (name) => `https://image.tmdb.org/t/p/w92/${name}.jpg`;
const cached = new Set([w92("already")]);
const requests = [];
const cacheStorage = { match: async (url) => cached.has(url) ? { ok: true } : undefined };
const fetcher = async (url, options) => {
  requests.push({ url, options });
  if (url.endsWith("/failed.jpg")) return { ok: false };
  if (url.endsWith("/uncached.jpg")) return { ok: true };
  cached.add(url);
  return { ok: true };
};

const done = await warmImageCache([...["already", "saved", "failed", "uncached", "saved"].map(w92), undefined],
  { fetcher, cacheStorage, concurrency: 2 });
assert.deepEqual(new Set(done), new Set([w92("already"), w92("saved")]));
assert.equal(requests.some((r) => r.url.endsWith("/already.jpg")), false, "already cached art is not fetched again");
assert.equal(requests.every((r) => r.options.mode === "cors"), true, "warm requests expose HTTP success instead of opaque no-cors responses");

console.log("\n3 offline poster checks passed");
