import { img } from "./tmdb.js";

// Warm the exact small poster URLs the offline Library needs. A path is only reported complete after Cache Storage
// confirms it exists; failed responses and failed cache writes stay eligible for a later retry.
export async function warmPosterCache(paths, { fetcher = fetch, cacheStorage = caches, concurrency = 4, signal } = {}) {
  const unique = [...new Set(paths.filter(Boolean))];
  const done = new Set();
  const todo = [];
  for (const path of unique) {
    const url = img(path, "w92");
    try {
      if ((await cacheStorage.match(url, { cacheName: "images-v2", ignoreVary: true }))?.ok) { done.add(path); continue; }
    } catch { /* a cache lookup failure should be retried through the network */ }
    todo.push(path);
  }
  let index = 0;
  const worker = async () => {
    while (index < todo.length && !signal?.aborted) {
      const path = todo[index++], url = img(path, "w92");
      try {
        const response = await fetcher(url, { mode: "cors", signal });
        if (response.ok && (await cacheStorage.match(url, { cacheName: "images-v2", ignoreVary: true }))?.ok) done.add(path);
      } catch { /* offline or unavailable: leave it out so the next launch retries */ }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, todo.length) }, worker));
  return [...done];
}
