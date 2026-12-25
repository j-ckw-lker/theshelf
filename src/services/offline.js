// Pictures saved ahead of time, so they're there with no signal.
import { pool } from "../lib.js";

// Save these exact picture URLs through the service worker, in the order given. One is only reported complete after Cache Storage
// confirms it exists; failed responses and failed cache writes stay eligible for a later retry.
export async function warmImageCache(urls, { fetcher = fetch, cacheStorage = caches, concurrency = 4, signal } = {}) {
  const cached = async (url) => (await cacheStorage.match(url, { cacheName: "images-v2", ignoreVary: true }))?.ok;
  const done = new Set();
  const todo = [];
  for (const url of new Set(urls.filter(Boolean))) {
    try {
      if (await cached(url)) { done.add(url); continue; }
    } catch { /* a cache lookup failure should be retried through the network */ }
    todo.push(url);
  }
  await pool(todo, concurrency, async (url) => {
    if (signal?.aborted) return;
    try {
      const response = await fetcher(url, { mode: "cors", signal });
      if (response.ok && await cached(url)) done.add(url);
    } catch { /* offline or unavailable: leave it out so the next launch retries */ }
  });
  return [...done];
}
