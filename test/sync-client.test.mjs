// The phone's side of sync (data/sync.js + useData, the real hooks) against a small stand-in cloud: no edit may be lost, on
// either side, when a copy arrives that changes nothing, when the phone can't save, or when the app is closed mid-sync.
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createElement } from "react";

// ── Just enough browser for React to run hooks in a component that draws nothing ──
const realTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms = 0, ...a) => realTimeout(fn, ms / 30, ...a);   // the app's 1.5 s waits, sped up
const wait = (ms = 250) => new Promise((r) => realTimeout(r, ms));
const target = () => { const on = new Set(); return { addEventListener: (t, f) => t === "visibilitychange" && on.add(f), removeEventListener: (t, f) => on.delete(f), fire: () => on.forEach((f) => f()) }; };
globalThis.window = Object.assign(globalThis, target());
globalThis.document = { ...target(), visibilityState: "visible", nodeType: 9 };
globalThis.HTMLIFrameElement = class {};
Object.defineProperty(globalThis, "navigator", { value: { onLine: true, userAgent: "" }, configurable: true });
const container = () => ({ ...target(), nodeType: 1, nodeName: "DIV", tagName: "DIV", namespaceURI: "http://www.w3.org/1999/xhtml", ownerDocument: document, textContent: "" });
const { createRoot } = await import("react-dom/client");

// ── The phone's storage. `refuse` = keys it won't save (full); `killOn` = the app dies right after this key is written ──
const disk = new Map();
let refuse = () => false, killOn = null, dead = false;
globalThis.localStorage = {
  getItem: (k) => disk.get(k) ?? null,
  removeItem: (k) => disk.delete(k),
  setItem: (k, v) => {
    if (dead) return;
    if (refuse(k)) throw new Error("QuotaExceededError");
    disk.set(k, v);
    if (k === killOn) dead = true;
  },
};

// ── The cloud: same version rule as api/sync.js ──
let cloud, puts, beforePut, hang = false, feed = [];
const clone = (x) => JSON.parse(JSON.stringify(x));
globalThis.fetch = async (url, { method, body, signal } = {}) => {
  if (hang) return new Promise((_, no) => signal?.addEventListener("abort", () => no(new Error("aborted"))));
  await wait(5);
  const reply = (status, j) => ({ headers: { get: () => "application/json" }, status, ok: status < 400, json: async () => clone(j) });
  if (dead) throw new Error("app closed");
  if (url.startsWith("/api/letterboxd")) return reply(200, { entries: feed });
  if (method === "GET") return reply(200, { doc: cloud });
  beforePut?.(); beforePut = null;
  const b = JSON.parse(body);
  if (cloud && b.base !== cloud.version) return reply(409, { doc: cloud });
  puts++;
  cloud = { data: b.data, version: (cloud?.version || 0) + 1, updatedAt: Date.now() };
  return reply(200, { version: cloud.version, updatedAt: cloud.updatedAt });
};
// Another device saving: `change` edits its copy (or nothing, e.g. something set and set back).
const otherDevice = (change = () => {}) => { const data = clone(cloud.data); change(data); cloud = { data, version: cloud.version + 1, updatedAt: Date.now() }; };

const v = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
let root, D, sync;
async function launch() {
  root?.unmount();
  dead = false; killOn = null; refuse = () => false;
  v.moduleGraph.invalidateAll();                     // a fresh start: nothing kept in memory
  const { useData } = await v.ssrLoadModule("/src/data/useData.js");
  const { useSync } = await v.ssrLoadModule("/src/data/sync.js");
  const { useLetterboxdFeed } = await v.ssrLoadModule("/src/services/letterboxd.js");
  const App = () => { D = useData(); sync = useSync(D); useLetterboxdFeed([], D); return null; };
  root = createRoot(container());
  root.render(createElement(App));
  await wait();
}
const reopen = async () => { document.fire(); await wait(); };
const A = "Alien|1979", H = "Heat|1995";
const notes = (d) => [d.userData[A]?.note, d.userData[H]?.note];
const bookmark = () => JSON.parse(disk.get("shelf-sync-meta")).version;
// A phone and a cloud that agree: Alien has a note.
async function start() {
  root?.unmount(); root = null;
  disk.clear(); cloud = null; puts = 0; beforePut = null; hang = false; feed = [];
  disk.set("shelf-sync-pass", "test-passphrase");
  disk.set("shelf-userdata", JSON.stringify({ [A]: { note: "one" } }));
  await launch();
  assert.equal(sync.status.state, "ok");
}

let failed = 0;
const test = async (name, fn) => { try { await start(); await fn(); console.log("  ok   " + name); } catch (e) { failed++; console.log("  FAIL " + name + "\n       " + e.message.split("\n").join("\n       ")); } };

await test("a newer cloud copy with nothing new in it doesn't swallow the next edit", async () => {
  otherDevice();
  await reopen();
  D.updateFilm(H, { note: "mine" }); await wait();
  assert.deepEqual(notes(cloud.data), ["one", "mine"], "the edit reached the cloud");
  otherDevice((d) => { d.userData[A].note = "theirs"; });
  await reopen();
  assert.deepEqual(notes(D), ["theirs", "mine"], "and survives the next copy from elsewhere");
});

await test("same, when the empty change is found while saving", async () => {
  beforePut = () => otherDevice((d) => { d.userData = { ...d.userData, [H]: { note: "same" } }; });
  D.updateFilm(H, { note: "same" }); await wait();
  D.updateFilm(A, { note: "two" }); await wait();
  assert.deepEqual(notes(cloud.data), ["two", "same"]);
});

await test("a copy that arrives is not sent back", async () => {
  otherDevice((d) => { d.userData[H] = { note: "theirs" }; });
  puts = 0;
  await reopen();
  assert.deepEqual([notes(D), puts, bookmark()], [["one", "theirs"], 0, cloud.version]);
});

await test("phone can't save what arrived, app closes: the cloud keeps the newer copy", async () => {
  otherDevice((d) => { d.userData[H] = { note: "theirs" }; });
  refuse = (k) => k === "shelf-userdata";
  await reopen();
  await launch();
  assert.deepEqual([notes(cloud.data), notes(D)], [["one", "theirs"], ["one", "theirs"]]);
});

await test("same, when both sides had changes to combine", async () => {
  otherDevice((d) => { d.userData[H] = { note: "theirs" }; });
  refuse = (k) => k === "shelf-userdata";
  D.updateFilm(A, { note: "two" }); await wait();
  await launch();
  assert.deepEqual([notes(cloud.data), notes(D)], [["two", "theirs"], ["two", "theirs"]]);
});

await test("phone can't save an edit but the cloud got it, app closes: the edit comes back", async () => {
  refuse = (k) => k === "shelf-userdata";
  D.updateFilm(H, { note: "mine" }); await wait();
  assert.deepEqual(notes(cloud.data), ["one", "mine"]);
  await launch();
  assert.deepEqual([notes(cloud.data), notes(D)], [["one", "mine"], ["one", "mine"]]);
});

await test("app closes the instant sync writes its bookmark: the arriving copy isn't skipped", async () => {
  otherDevice((d) => { d.userData[H] = { note: "theirs" }; });
  killOn = "shelf-sync-meta";
  await reopen();
  await launch();
  D.updateFilm(A, { note: "two" }); await wait();
  assert.deepEqual([notes(cloud.data), notes(D)], [["two", "theirs"], ["two", "theirs"]]);
});

await test("once the phone can save again, sync's bookmark catches up", async () => {
  refuse = (k) => k === "shelf-userdata";
  D.updateFilm(H, { note: "mine" }); await wait();
  refuse = () => false;
  (await v.ssrLoadModule("/src/data/saves.js")).retrySaves();
  assert.deepEqual([bookmark(), JSON.parse(disk.get("shelf-userdata"))[H].note], [cloud.version, "mine"]);
});

await test("another device on an older build saves without the newer fields: nothing here is lost, and they go back up", async () => {
  D.updateCop("kubrick", { note: "mine" }); D.togglePin("library", "format:bluray"); await wait();
  const pins = clone(D.pins);
  otherDevice((d) => { d.userData[H] = { note: "theirs" }; delete d.cop; delete d.pins; });
  await reopen();
  assert.deepEqual([notes(D), D.cop.kubrick, D.pins], [["one", "theirs"], { note: "mine" }, pins]);
  assert.deepEqual([cloud.data.cop?.kubrick, cloud.data.pins], [{ note: "mine" }, pins], "back in the cloud");
  otherDevice((d) => { delete d.cop; });
  D.updateFilm(A, { note: "two" }); await wait();
  assert.deepEqual([D.cop.kubrick, cloud.data.cop?.kubrick], [{ note: "mine" }, { note: "mine" }], "same when both sides changed");
});

await test("a request that never answers doesn't block later syncs", async () => {
  hang = true;
  D.updateFilm(H, { note: "mine" }); await wait(1000);
  assert.equal(sync.status.state, "error");
  hang = false;
  await reopen(); await wait();
  assert.deepEqual(notes(cloud.data), ["one", "mine"]);
});

await test("logging a day twice updates it: rating and rewatch stay unless changed", async () => {
  D.importDiary({ [A]: [{ date: "2026-12-20", rating: 4, rewatch: true }] }); await wait(20);
  D.logWatch(A, "2026-12-20"); await wait(20);
  assert.deepEqual(D.watchLog[A], [{ date: "2026-12-20", rewatch: true, rating: 4 }]);
  D.logWatch(A, "2026-12-20", 5); await wait(20);
  assert.deepEqual(D.watchLog[A], [{ date: "2026-12-20", rewatch: true, rating: 5 }]);
  D.logWatch(A, "2026-12-20", null); await wait(20);
  assert.deepEqual(D.watchLog[A], [{ date: "2026-12-20", rewatch: true }]);
});

// A watch the Letterboxd feed brings in, unlogged on one device, stays gone on all of them.
const entry = { id: "letterboxd-review-1", name: "Heat", year: "1995", date: "2026-12-20", rating: 4 };
const W = H + "@" + entry.date;
const checkFeed = async () => { disk.delete("shelf-lb-feed"); await reopen(); await wait(); };
await test("unlogged on another device before this one reads the feed: it isn't brought in", async () => {
  otherDevice((d) => { d.lbSeen = { [entry.id]: W }; });
  await reopen();
  feed = [entry]; await checkFeed();
  assert.deepEqual([D.watchLog, cloud.data.watchLog], [{}, {}]);
});
await test("unlogged there, but this one read the feed before it heard: the watch goes", async () => {
  feed = [entry];
  const before = clone(cloud);
  D.importDiary({ [H]: [{ date: entry.date, rating: 4 }] }); D.setLbSeen({ [entry.id]: W });
  cloud = { ...before, data: { ...before.data, lbSeen: { [entry.id]: W } }, version: before.version + 1 };
  await reopen(); await wait();
  assert.deepEqual([D.watchLog, cloud.data.watchLog], [{}, {}]);
});
await test("unlogged here, while another device had just brought it in: the watch goes", async () => {
  D.setLbSeen({ [entry.id]: W });
  otherDevice((d) => { d.watchLog = { [H]: [{ date: entry.date, rating: 4 }] }; d.lbSeen = { [entry.id]: W }; });
  await wait(600);
  assert.deepEqual([D.watchLog, cloud.data.watchLog], [{}, {}]);
});
await test("a watch both brought in, or logged again by hand, stays", async () => {
  feed = [entry]; await checkFeed();
  assert.equal(D.watchLog[H].length, 1);
  D.unlogWatch(H, entry.date); await wait(400);
  D.logWatch(H, entry.date, 5); await wait(400);
  await checkFeed(); otherDevice(); await reopen();
  assert.deepEqual([D.watchLog[H], cloud.data.watchLog[H]], [[{ date: entry.date, rating: 4 }], [{ date: entry.date, rating: 4 }]]);
});
await test("unlogged on a build before the list synced: still gone, and the other devices hear about it", async () => {
  disk.set("shelf-lb-feed", JSON.stringify({ v: 2, at: 0, ids: [entry.id] }));
  feed = [entry]; await reopen(); await wait(400);
  assert.deepEqual([D.watchLog, cloud.data.lbSeen], [{}, { [entry.id]: W }]);
});

// First connect, on a phone that isn't syncing yet.
const connect = async (own, extra = {}) => {
  disk.clear();
  Object.entries(extra).forEach(([k, x]) => disk.set(k, JSON.stringify(x)));
  if (own) disk.set("shelf-userdata", JSON.stringify(own));
  await launch();
  puts = 0;
  await sync.connect("test-passphrase"); await wait();
};
await test("connecting an empty phone brings everything down and sends nothing", async () => {
  await connect(null);
  assert.deepEqual([notes(D), puts, bookmark()], [["one", undefined], 0, cloud.version]);
});
await test("a new phone where only the Letterboxd feed has run: restores without asking, and keeps the new watch", async () => {
  otherDevice((d) => { d.watchLog = { [A]: [{ date: "2026-12-01" }] }; d.pins = { library: ["format:dvd"] }; });
  await connect(null, { "shelf-watchlog": { [H]: [{ date: "2026-12-20", rating: 4 }] }, "shelf-lb-seen": { r1: H + "@2026-12-20" } });
  assert.equal(sync.status.state, "ok");
  assert.deepEqual([notes(D), D.pins.library, Object.keys(D.watchLog).sort(), Object.keys(cloud.data.watchLog).sort()], [["one", undefined], ["format:dvd"], [A, H], [A, H]]);
});
await test("but a watch you logged yourself still gets the question", async () => {
  await connect(null, { "shelf-watchlog": { [H]: [{ date: "2026-12-20" }, { date: "2026-12-21" }] }, "shelf-lb-seen": { r1: H + "@2026-12-20" } });
  assert.equal(sync.status.state, "choose");
});
await test("connecting with data on both: combine keeps both", async () => {
  await connect({ [H]: { note: "mine" } });
  assert.equal(sync.status.state, "choose");
  sync.choose("merge"); await wait();
  assert.deepEqual([notes(D), notes(cloud.data)], [["one", "mine"], ["one", "mine"]]);
});
await test("connecting with data on both: the cloud's copy replaces the phone's", async () => {
  await connect({ [H]: { note: "mine" } });
  sync.choose("cloud"); await wait();
  assert.deepEqual([notes(D), notes(cloud.data), puts], [["one", undefined], ["one", undefined], 0]);
});

root.unmount();
await v.close();
if (failed) { console.log(failed + " failed"); process.exit(1); }
console.log("sync client ok");
process.exit(0);
