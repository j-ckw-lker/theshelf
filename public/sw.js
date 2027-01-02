// The Shelf's service worker: lets the installed app open and work with no signal (the record store problem).
//
//   App pages      the saved copy opens at once (waiting for the server was all black screen); the current version downloads behind
//                  it, for the next open or the app's "A new version is ready" bar.
//   /assets/*      cache first: Vite names them by content hash, so a cached file is never stale.
//   /api/tmdb, /api/omdb, /api/img   network first, else the last answer (film pages you've opened work offline).
//   /api/sync, everything else under /api   never cached.
//   TMDB images    cache first. The worker always fetches them itself in CORS mode (TMDB allows it), so what it keeps is a real,
//                  readable response: its status is checked, it satisfies both a plain <img> and a crossorigin one, and there is no
//                  opaque copy that could later break a crossorigin request or hide a cached error. Offline, a missing size falls
//                  back to the nearest size of the same picture we do have.
//                  The app also saves small copies of every owned poster and every title logo ahead of time (src/data/chores.js).
const V = "v1";
const SHELL = "shell-" + V, ASSETS = "assets-" + V, API = "api-" + V, IMAGES = "images-v2";   // v2: v1 held opaque copies (unknown status, unusable for crossorigin <img>)
const KEEP = [SHELL, ASSETS, API, IMAGES];
const BUILDS = "/saved-builds";   // in SHELL: [{ id, files }], newest first
// Room for everything one collection asks for: each poster at four sizes, its logo and its banners come to about 4,000 pictures. The cap drops
// the oldest first, and those are the Library's own posters, so a tight one leaves the wall blank until they download again.
const MAX_IMAGES = 6000, MAX_API = 1500;

const entryFiles = (html) => [...new Set([...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)].map((m) => m[1]).filter((path) => path.startsWith("/assets/")))];
async function saveShell(response) {
  if (!response.ok) throw new Error("Couldn't download the app shell.");
  const html = await response.clone().text();
  const assets = entryFiles(html);
  if (!assets.some((path) => path.endsWith(".js"))) throw new Error("The app shell has no build entry.");
  const cache = await caches.open(SHELL);
  // Do not swap HTML until its entry scripts and styles are available. Keep the old hashes for
  // open tabs. Cache.addAll is all-or-nothing, and a failed update leaves the previous HTML in place.
  const missing = [];
  for (const path of assets) if (!await cache.match(path)) missing.push(path);
  if (missing.length) await cache.addAll(missing);
  await cache.put("/", response);
}
const savedAsset = async (key) => await caches.match(key, { cacheName: SHELL }) || await caches.match(key, { cacheName: ASSETS });
// The rest of that build: scripts for screens that load on first use. A deploy removes the old ones from the server, so a saved
// copy of the app without them would crash on Stats or Reviews. Best effort, and retried on every open until they're all here.
async function saveScreens() {
  try {
    const { id, files = [] } = await (await fetch("/version.json", { cache: "no-store" })).json();
    const cache = await caches.open(ASSETS);
    await Promise.all(files.map(async (path) => { if (!await savedAsset(path)) await cache.add(path); }));
    await dropOldBuilds(id, files);
  } catch { /* next open */ }
}
// Once a build is all here, the scripts and styles of builds older than the one before it go, or every deploy would stay on the
// phone for good. The one before stays: a page may still be open on it. Fonts and pictures aren't tied to a build.
async function dropOldBuilds(id, files) {
  const shell = await caches.open(SHELL), noted = await shell.match(BUILDS);
  const before = noted ? (await noted.json()) : [];
  if (before[0]?.id === id) return;
  const builds = [{ id, files: [...files, ...entryFiles(await (await shell.match("/")).text())] }, ...before.slice(0, 1)];
  await shell.put(BUILDS, new Response(JSON.stringify(builds)));
  if (!before.length) return;   // nothing noted yet, so no telling which build is the one before
  const wanted = new Set(builds.flatMap((b) => b.files));
  for (const c of [shell, await caches.open(ASSETS)]) for (const req of await c.keys()) {
    const { pathname } = new URL(req.url);
    if (/^\/assets\/.+\.(js|css)$/.test(pathname) && !wanted.has(pathname)) await c.delete(req);
  }
}
async function installShell() {
  const response = await fetch("/", { cache: "no-store" });
  const cache = await caches.open(SHELL);
  await cache.addAll(["/manifest.json", "/icon-192.png"]);
  await saveShell(response);
  await saveScreens();
}
self.addEventListener("install", (e) => {
  e.waitUntil(installShell().then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error("slow")), ms));
async function trim(name, max) {
  const c = await caches.open(name);
  const keys = await c.keys();
  if (keys.length > max) await Promise.all(keys.slice(0, keys.length - max).map((k) => c.delete(k)));
}
let saved = false;   // anything since the last tidy
async function put(name, req, res) {
  const c = await caches.open(name);
  await c.put(req, res);
  saved = true;
}
// Counting what's saved makes Safari hold back every picture until it's done: about half a second with a few thousand of them, and a film
// page opened meanwhile sat there with no poster or banner. So it happens only as the app leaves the screen (main.jsx), never while it's in use.
async function tidy() {
  if (!saved) return;
  saved = false;
  await trim(IMAGES, MAX_IMAGES);
  await trim(API, MAX_API);
}
const keep = async (...args) => { try { await put(...args); } catch { /* quota/cache failure must not hide a good network response */ } };

async function networkFirst(req, name, ms) {
  try {
    const res = await Promise.race([fetch(req), timeout(ms)]);
    if (res.ok) await keep(name, req, res.clone());
    return res;
  } catch {
    const hit = await caches.match(req, { cacheName: name });
    if (hit) return hit;
    throw new Error("offline");
  }
}

// A tap on the "new version" bar's Reload: that one page load waits for the new version instead of settling for the saved copy.
let updating = false;
self.addEventListener("message", (e) => {
  if (e.data === "update") updating = true;
  if (e.data === "tidy") e.waitUntil(tidy().catch(() => {}));
});
async function page(e) {
  const wait = updating;
  updating = false;
  const fresh = fetch(e.request).then(async (res) => {
    if (res.ok) try { await saveShell(res.clone()); } catch { /* keep the previous offline launchable shell */ }
    return res;
  });
  e.waitUntil(fresh.then(saveScreens, () => {}));   // keeps downloading after the saved copy has opened
  const saved = await caches.match("/", { cacheName: SHELL });
  if (saved && !wait) return saved;
  try {
    const res = await (saved ? Promise.race([fresh, timeout(15000)]) : fresh);
    return res.ok || !saved ? res : saved;
  } catch {
    return saved || Response.error();
  }
}

async function asset(req) {
  const hit = await savedAsset(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) await keep(ASSETS, req, res.clone());
  return res;
}

const SIZES = ["w92", "w154", "w185", "w300", "w342", "w500", "w780", "w1280", "original"];
// The saved copy nearest in size, larger ones first. A banner never settles for less than w500: a thumbnail blown up across the
// screen looks broken, and the page handles a missing banner itself.
async function savedAtAnotherSize(url) {
  const m = url.match(/\/t\/p\/([a-z0-9]+)\/.+$/), at = m ? SIZES.indexOf(m[1]) : -1;
  if (at < 0) return;
  const least = at >= SIZES.indexOf("w780") ? SIZES.indexOf("w500") : 0;
  const c = await caches.open(IMAGES);
  for (const s of [...SIZES.slice(at + 1), ...SIZES.slice(least, at).reverse()]) {
    const alt = await c.match(url.replace("/t/p/" + m[1] + "/", "/t/p/" + s + "/"), { ignoreVary: true });
    if (alt) return alt;
  }
}
async function image(req) {
  const url = req.url;
  const hit = await caches.match(url, { cacheName: IMAGES, ignoreVary: true });
  if (hit) return hit;
  // TMDB sends its CORS header only when asked with an Origin, and doesn't say so (no Vary). So a copy the browser's own cache kept
  // from a plain request fails CORS here, every time, for a year: on failure ask again past that cache, which also replaces it.
  for (const cache of ["default", "reload"]) {
    try {
      const res = await fetch(url, { mode: "cors", cache });
      if (res.ok) await keep(IMAGES, url, res.clone());   // only good answers are kept; a 404 or 5xx is passed on, never stored
      return res;
    } catch { /* that copy, or no network */ }
  }
  // Offline: the browser's own copy if it has one, else another size of the same image, which beats a blank tile.
  try { return await fetch(req); } catch (err) {
    const alt = await savedAtAnotherSize(url);
    if (alt) return alt;
    throw err;
  }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname === "image.tmdb.org") return e.respondWith(image(req));
  if (url.origin !== location.origin) return;
  if (req.mode === "navigate") return e.respondWith(page(e));
  if (url.pathname.startsWith("/assets/")) return e.respondWith(asset(req));
  if (/^\/api\/(tmdb|omdb|img)$/.test(url.pathname)) return e.respondWith(networkFirst(req, API, 8000));
});
