// Merging two copies of your personal data (this device's and the cloud's) when both changed since the last sync.
//
// The old merge was a plain union, so anything deleted on one side came back from the other. Now it's a three-way
// merge against the last copy both sides agreed on ("base", the last thing this device synced): something that was
// in base but is gone from either side was deleted there, and stays deleted. Without a base (first connect on a new
// device) it falls back to the union, since there's nothing to tell a deletion from a never-had.
// Where both sides still have the same thing, this device's version wins.
import { fkey } from "./lib.js";

export const entriesOf = (v) => (Array.isArray(v) ? v : v ? [{ date: v }] : []);

// Keyed lists: result keeps every key either side has, minus keys base had that either side dropped.
function merge3(server = [], local = [], base, key) {
  const S = new Map(server.map((x) => [key(x), x]));
  const L = new Map(local.map((x) => [key(x), x]));
  const B = base ? new Set(base.map(key)) : null;
  const out = new Map();
  for (const [k, v] of S) if (!(B && B.has(k) && !L.has(k))) out.set(k, v);
  for (const [k, v] of L) if (!(B && B.has(k) && !S.has(k))) out.set(k, v);
  return [...out.values()];
}
const id = (x) => x;
const objEntries = (o) => Object.entries(o || {}).map(([k, v]) => ({ k, v }));
const byK = (e) => e.k;

// Objects keyed by film: same rule per film, and per field inside a film (so clearing a note stays cleared).
function mergeObj3(server = {}, local = {}, base, inner) {
  const out = {};
  merge3(objEntries(server), objEntries(local), base ? objEntries(base) : null, byK).forEach(({ k }) => {
    const s = server[k], l = local[k], b = base ? base[k] : undefined;
    out[k] = s === undefined ? l : l === undefined ? s : inner(s, l, b);
  });
  return out;
}
const fields3 = (s, l, b) => {
  if (typeof s !== "object" || typeof l !== "object" || !s || !l || Array.isArray(s) || Array.isArray(l)) return l;
  const out = {};
  merge3(objEntries(s), objEntries(l), b && typeof b === "object" ? objEntries(b) : null, byK).forEach(({ k }) => { out[k] = k in l ? l[k] : s[k]; });
  return out;
};
// Watches merge one viewing at a time (film + date), so unlogging one doesn't swallow a new one logged elsewhere.
const flatWatches = (log) => Object.entries(log || {}).flatMap(([film, v]) => entriesOf(v).map((e) => ({ film, e })));
function watchLog3(server, local, base) {
  const out = {};
  merge3(flatWatches(server), flatWatches(local), base ? flatWatches(base) : null, (x) => x.film + "@" + x.e.date)
    .forEach(({ film, e }) => { (out[film] = out[film] || []).push(e); });
  Object.values(out).forEach((list) => list.sort((x, y) => x.date.localeCompare(y.date)));
  return out;
}

const prefs3 = (s = {}, l = {}, b) => ({
  custom: merge3(s.custom, l.custom, b ? b.custom || [] : null, (c) => c.id),
  names: mergeObj3(s.names, l.names, b ? b.names || {} : null, (_, lv) => lv),
  hidden: l.hidden || s.hidden || [], // this device's choice wins, so restoring sticks
});

export function mergeDocs(server = {}, local = {}, base = null) {
  const B = base || {};
  const has = !!base;
  return {
    userData: mergeObj3(server.userData, local.userData, has ? B.userData || {} : null, fields3),
    watchLog: watchLog3(server.watchLog, local.watchLog, has ? B.watchLog || {} : null),
    added: merge3(server.added, local.added, has ? B.added || [] : null, fkey),
    customTags: merge3(server.customTags, local.customTags, has ? B.customTags || [] : null, id),
    programs: merge3(server.programs, local.programs, has ? B.programs || [] : null, (p) => p.id),
    want: merge3(server.want, local.want, has ? B.want || [] : null, (w) => w.film + "|" + w.year),
    labels: merge3(server.labels, local.labels, has ? B.labels || [] : null, id),
    deck: merge3(server.deck, local.deck, has ? B.deck || [] : null, (d) => d.key),
    feelPrefs: prefs3(server.feelPrefs, local.feelPrefs, has ? B.feelPrefs || {} : null),
    seasonPrefs: prefs3(server.seasonPrefs, local.seasonPrefs, has ? B.seasonPrefs || {} : null),
  };
}
