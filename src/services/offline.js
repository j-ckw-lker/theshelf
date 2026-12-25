// Offline: the small poster copies the Library shows with no signal.
import { pool } from "../lib.js";
import { img } from "./tmdb.js";

// Warm the exact small poster URLs the offline Library needs. A path is only reported complete after Cache Storage
// confirms it exists; failed responses and failed cache writes stay eligible for a later retry.
export async function warmPosterCache(paths, { fetcher = fetch, cacheStorage = caches, concurrency = 4, signal } = {}) {
  const unique = [...new Set(paths.filter(Boolean))];
  const cached = async (path) => (await cacheStorage.match(img(path, "w92"), { cacheName: "images-v2", ignoreVary: true }))?.ok;
  const done = new Set();
  const todo = [];
  for (const path of unique) {
    try {
      if (await cached(path)) { done.add(path); continue; }
    } catch { /* a cache lookup failure should be retried through the network */ }
    todo.push(path);
  }
  await pool(todo, concurrency, async (path) => {
    if (signal?.aborted) return;
    try {
      const response = await fetcher(img(path, "w92"), { mode: "cors", signal });
      if (response.ok && await cached(path)) done.add(path);
    } catch { /* offline or unavailable: leave it out so the next launch retries */ }
  });
  return [...done];
}
