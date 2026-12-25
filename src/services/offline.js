// Save these exact picture URLs through the service worker, in the order given. One is only reported complete after Cache Storage
// confirms it exists; failed responses and failed cache writes stay eligible for a later retry.
export async function warmImageCache(urls, { fetcher = fetch, cacheStorage = caches, concurrency = 4, signal } = {}) {
  const unique = [...new Set(urls.filter(Boolean))];
  const done = new Set();
  const todo = [];
  for (const url of unique) {
    try {
      if ((await cacheStorage.match(url, { cacheName: "images-v2", ignoreVary: true }))?.ok) { done.add(url); continue; }
    } catch { /* a cache lookup failure should be retried through the network */ }
    todo.push(url);
  }
  let index = 0;
  const worker = async () => {
    while (index < todo.length && !signal?.aborted) {
      const url = todo[index++];
      try {
        const response = await fetcher(url, { mode: "cors", signal });
        if (response.ok && (await cacheStorage.match(url, { cacheName: "images-v2", ignoreVary: true }))?.ok) done.add(url);
      } catch { /* offline or unavailable: leave it out so the next launch retries */ }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, todo.length) }, worker));
  return [...done];
}
