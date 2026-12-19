import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");

function worker({ status = 200, putFails = false } = {}) {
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
    caches: { open: async () => cache, match: async () => undefined, keys: async () => [] },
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
  let skipped = false, offline = false, failAssets = assetFailure;
  const keyOf = (key) => typeof key === "string" ? key : new URL(key.url).pathname;
  const cache = {
    put: async (key, response) => { stored.push(key); shell.set(keyOf(key), response); },
    addAll: async (paths) => {
      if (failAssets && paths.some((p) => p.startsWith("/assets/"))) throw new Error("interrupted");
      added.push(...paths);
      paths.forEach((path) => shell.set(path, new Response(path)));
    },
    match: async (key) => shell.get(keyOf(key))?.clone(), keys: async () => [], delete: async () => true,
  };
  const context = {
    self: { addEventListener: (name, listener) => { listeners[name] = listener; }, skipWaiting: async () => { skipped = true; } },
    caches: { open: async () => cache, match: async (key, options) => options.cacheName === "shell-v1" ? cache.match(key) : undefined, keys: async () => [] },
    fetch: async () => {
      if (offline) throw new Error("offline");
      return new Response('<link rel="stylesheet" href="/assets/app-123.css"><script src="/assets/app-456.js"></script>', { status: 200 });
    },
    location: { origin: "https://theshelf.test" }, Request, Response, URL, Promise, Error, Set, setTimeout: () => {},
  };
  vm.runInNewContext(source, context);
  return { listeners, state: () => ({ added, stored, skipped }), offline: () => { offline = true; }, cached: (path) => cache.match(path), failAssets: () => { failAssets = true; } };
}

function fetchFrom(instance, path, mode = "cors") {
  let response;
  instance.listeners.fetch({
    request: { url: "https://theshelf.test" + path, method: "GET", mode },
    respondWith: (promise) => { response = promise; },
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
    added: ["/manifest.json", "/icon-192.png", "/assets/app-123.css", "/assets/app-456.js"],
    stored: ["/"], skipped: true,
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
});

test("a failed online navigation's asset download keeps the previous offline shell", async () => {
  const instance = installingWorker({ assetFailure: true });
  assert.match(await (await fetchFrom(instance, "/", "navigate")).text(), /app-456.js/);
  instance.offline();
  assert.equal(await (await fetchFrom(instance, "/", "navigate")).text(), "old shell");
});
