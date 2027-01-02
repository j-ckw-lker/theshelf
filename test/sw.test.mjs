import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");

function worker({ status = 200, putFails = false, counted = [] } = {}) {
  const listeners = {};
  let puts = 0, putFinished = false;
  const cache = {
    match: async () => undefined,
    keys: async () => [],
    delete: async () => true,
    put: async () => {
      puts++;
      await new Promise((resolve) => setTimeout(resolve, 10));
      if (putFails) throw new Error("quota");
      putFinished = true;
    },
  };
  const context = {
    self: { addEventListener: (name, listener) => { listeners[name] = listener; }, skipWaiting: async () => {} },
    caches: { open: async (name) => ({ ...cache, keys: async () => { counted.push(name); return []; } }), match: async () => undefined, keys: async () => [] },
    fetch: async () => new Response(status === 200 ? "image" : "unavailable", { status, headers: { "Access-Control-Allow-Origin": "*" } }),
    location: { origin: "https://theshelf.test" },
    Request, Response, URL, Promise, Error, setTimeout,
  };
  vm.runInNewContext(source, context);
  return { listeners, state: () => ({ puts, putFinished }) };
}

function installingWorker({ assetFailure = false } = {}) {
  const listeners = {}, added = [], stored = [];
  const shell = new Map([["/", new Response("old shell")]]);
  let skipped = false, offline = false, failAssets = assetFailure, answer = null;
  const timers = [];
  const keyOf = (key) => typeof key === "string" ? key : new URL(key.url).pathname;
  const cache = {
    put: async (key, response) => { stored.push(key); shell.set(keyOf(key), response); },
    addAll: async (paths) => {
      if (failAssets && paths.some((p) => p.startsWith("/assets/"))) throw new Error("interrupted");
      added.push(...paths);
      paths.forEach((path) => shell.set(path, new Response(path)));
    },
    add: async (path) => cache.addAll([path]),
    match: async (key) => shell.get(keyOf(key))?.clone(), keys: async () => [], delete: async () => true,
  };
  const context = {
    self: { addEventListener: (name, listener) => { listeners[name] = listener; }, skipWaiting: async () => { skipped = true; } },
    caches: { open: async () => cache, match: async (key, options) => options.cacheName === "shell-v1" ? cache.match(key) : undefined, keys: async () => [] },
    fetch: async (url) => {
      if (offline) throw new Error("offline");
      if (url === "/version.json") return Response.json({ id: "abc", files: ["/assets/app-456.js", "/assets/Stats-789.js"] });
      if (answer) await answer;
      return new Response('<link rel="stylesheet" href="/assets/app-123.css"><script src="/assets/app-456.js"></script>', { status: 200 });
    },
    location: { origin: "https://theshelf.test" }, Request, Response, URL, Promise, Error, Set, setTimeout: (fn, ms) => { timers.push({ fn, ms }); },
  };
  vm.runInNewContext(source, context);
  return { listeners, state: () => ({ added, stored, skipped }), offline: () => { offline = true; }, cached: (path) => cache.match(path), failAssets: () => { failAssets = true; },
    timers, stall: () => { let go; answer = new Promise((ok) => { go = ok; }); return go; } };
}

function fetchFrom(instance, path, mode = "cors") {
  let response;
  instance.listeners.fetch({
    request: { url: "https://theshelf.test" + path, method: "GET", mode },
    respondWith: (promise) => { response = promise; },
    waitUntil: () => {},
  });
  return response;
}

async function imageFetch(instance) {
  let response;
  instance.listeners.fetch({
    request: new Request("https://image.tmdb.org/t/p/w92/poster.jpg", { mode: "cors" }),
    respondWith: (promise) => { response = promise; },
  });
  return response;
}

test("a successful image response waits for its cache write", async () => {
  const instance = worker();
  const response = await imageFetch(instance);
  assert.equal(response.status, 200);
  assert.deepEqual(instance.state(), { puts: 1, putFinished: true });
});

test("saved pictures are counted only when the app leaves the screen, never while it's in use", async () => {
  const counted = [], instance = worker({ counted });
  for (let i = 0; i < 60; i++) await imageFetch(instance);
  assert.equal(counted.length, 0);
  const tidy = async () => { let work; instance.listeners.message({ data: "tidy", waitUntil: (w) => { work = w; } }); await work; };
  await tidy();
  assert.deepEqual(counted, ["images-v2", "api-v1"]);
  await tidy();
  assert.equal(counted.length, 2, "nothing new saved, nothing to count");
});

test("a cache quota failure does not hide a good network response", async () => {
  const instance = worker({ putFails: true });
  assert.equal((await imageFetch(instance)).status, 200);
  assert.equal(instance.state().puts, 1);
});

test("a failed image response is never cached", async () => {
  const instance = worker({ status: 503 });
  assert.equal((await imageFetch(instance)).status, 503);
  assert.equal(instance.state().puts, 0);
});

test("install caches the new HTML and its hashed assets before activating", async () => {
  const instance = installingWorker();
  let install;
  instance.listeners.install({ waitUntil: (promise) => { install = promise; } });
  await install;
  assert.deepEqual(instance.state(), {
    added: ["/manifest.json", "/icon-192.png", "/assets/app-123.css", "/assets/app-456.js", "/assets/Stats-789.js"],
    stored: ["/", "/saved-builds"], skipped: true,
  });
});

test("an interrupted shell download cannot activate and delete the working caches", async () => {
  const instance = installingWorker({ assetFailure: true });
  let install;
  instance.listeners.install({ waitUntil: (promise) => { install = promise; } });
  await assert.rejects(install, /interrupted/);
  assert.equal(instance.state().skipped, false);
  assert.equal(await (await instance.cached("/")).text(), "old shell");
});

test("installed entry assets and HTML can actually be served offline", async () => {
  const instance = installingWorker();
  let install;
  instance.listeners.install({ waitUntil: (promise) => { install = promise; } });
  await install;
  instance.offline();
  assert.match(await (await fetchFrom(instance, "/", "navigate")).text(), /app-456.js/);
  assert.equal(await (await fetchFrom(instance, "/assets/app-456.js")).text(), "/assets/app-456.js");
  assert.equal(await (await fetchFrom(instance, "/assets/app-123.css")).text(), "/assets/app-123.css");
  assert.equal(await (await fetchFrom(instance, "/assets/Stats-789.js")).text(), "/assets/Stats-789.js");   // a screen never opened yet
});

test("a failed online navigation's asset download keeps the previous offline shell", async () => {
  const instance = installingWorker({ assetFailure: true });
  assert.equal(await (await fetchFrom(instance, "/", "navigate")).text(), "old shell");
  await settle();
  instance.offline();
  assert.equal(await (await fetchFrom(instance, "/", "navigate")).text(), "old shell");
});

const settle = () => new Promise((ok) => setTimeout(ok, 5));

test("the saved copy opens without waiting for the server, and the new one is kept for the next open", async () => {
  const instance = installingWorker();
  const answer = instance.stall();
  const opening = fetchFrom(instance, "/", "navigate");
  assert.equal(await (await opening).text(), "old shell");
  answer();
  await settle();
  assert.match(await (await instance.cached("/")).text(), /app-456.js/);
  assert.ok(await instance.cached("/assets/Stats-789.js"));
});

test("Reload on the new-version bar waits for the new version, once", async () => {
  const instance = installingWorker();
  instance.listeners.message({ data: "update" });
  assert.match(await (await fetchFrom(instance, "/", "navigate")).text(), /app-456.js/);
  await fetchFrom(instance, "/", "navigate");
  assert.deepEqual(instance.timers.map((t) => t.ms), [15000]);
});

test("old builds go once a new one is saved: the last two stay, and so do fonts", async () => {
  const listeners = {}, stores = {};
  const open = async (name) => { const m = (stores[name] ||= new Map()); const at = (k) => (typeof k === "string" ? k : new URL(k.url).pathname);
    return { match: async (k) => m.get(at(k))?.clone(), put: async (k, res) => { m.set(at(k), res); }, delete: async (k) => m.delete(at(k)), keys: async () => [...m.keys()].map((p) => ({ url: "https://theshelf.test" + p })),
      add: async (p) => { m.set(p, new Response(p)); }, addAll: async (ps) => ps.forEach((p) => m.set(p, new Response(p))) }; };
  let build = 1;
  vm.runInNewContext(source, {
    self: { addEventListener: (name, listener) => { listeners[name] = listener; }, skipWaiting: async () => {} },
    caches: { open, match: async (k, { cacheName }) => (await open(cacheName)).match(k), keys: async () => [] },
    fetch: async (url) => (url === "/version.json" ? Response.json({ id: "b" + build, files: [`/assets/app-${build}.js`, `/assets/Stats-${build}.js`, "/assets/react.js"] })
      : new Response(`<link href="/assets/app-${build}.css"><script src="/assets/app-${build}.js"></script>`)),
    location: { origin: "https://theshelf.test" }, Request, Response, URL, Promise, Error, Set, setTimeout,
  });
  const visit = async () => { const waits = []; listeners.fetch({ request: { url: "https://theshelf.test/", method: "GET", mode: "navigate" }, respondWith: (p) => waits.push(p), waitUntil: (p) => waits.push(p) }); await Promise.all(waits); };
  const saved = () => Object.values(stores).flatMap((m) => [...m.keys()]).filter((p) => p.startsWith("/assets/")).sort();
  (await open("assets-v1")).put("/assets/inter.woff2", new Response("font"));
  for (build of [1, 2, 3, 3]) await visit();
  assert.deepEqual(saved(), ["/assets/Stats-2.js", "/assets/Stats-3.js", "/assets/app-2.css", "/assets/app-2.js", "/assets/app-3.css", "/assets/app-3.js", "/assets/inter.woff2", "/assets/react.js"]);
});

// Images: `saved` is what the worker has kept, `network` answers each request (or throws).
function imageWorker(saved, network) {
  const listeners = {}, asked = [];
  const at = (size) => `https://image.tmdb.org/t/p/${size}/art.jpg`;
  const store = new Map(saved.map((size) => [at(size), size]));
  const match = async (key) => (store.has(key) ? new Response(store.get(key)) : undefined);
  vm.runInNewContext(source, {
    self: { addEventListener: (name, listener) => { listeners[name] = listener; }, skipWaiting: async () => {} },
    caches: { open: async () => ({ match, put: async (key, res) => { store.set(key, await res.text()); }, keys: async () => [] }), match, keys: async () => [] },
    fetch: async (input, options = {}) => { const how = typeof input === "string" ? options.cache : "page"; asked.push(how); return network(how); },
    location: { origin: "https://theshelf.test" }, Request, Response, URL, Promise, Error, setTimeout,
  });
  return { asked, saved: () => [...store.values()], get: (size) => { let r; listeners.fetch({ request: new Request(at(size), { mode: "no-cors" }), respondWith: (p) => { r = p; } }); return r.then((x) => x.text()); } };
}
const offline = () => { throw new TypeError("Load failed"); };

test("a banner whose browser-cached copy fails CORS is fetched fresh, not swapped for the saved thumbnail", async () => {
  const w = imageWorker(["w92"], (how) => (how === "default" ? offline() : new Response("full banner")));
  assert.equal(await w.get("w1280"), "full banner");
  assert.deepEqual(w.asked, ["default", "reload"]);
  assert.ok(w.saved().includes("full banner"));
});

test("offline, a banner never settles for a thumbnail, but takes a near size", async () => {
  await assert.rejects(imageWorker(["w92", "w342"], offline).get("w1280"));
  assert.equal(await imageWorker(["w92", "w780"], offline).get("w1280"), "w780");
});

test("offline, a poster takes the nearest saved size, larger first", async () => {
  assert.equal(await imageWorker(["w92", "w185", "w500"], offline).get("w342"), "w500");
  assert.equal(await imageWorker(["w92", "w185"], offline).get("w342"), "w185");
});
