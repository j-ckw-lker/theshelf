// Merging two copies of your personal data (this device's and the cloud's) when both changed since the last sync.
//
// The old merge was a plain union, so anything deleted on one side came back from the other. Now it's a three-way
// merge against the last copy both sides agreed on ("base", the last thing this device synced): something that was
// in base but is gone from either side was deleted there, and stays deleted. Without a base (first connect on a new
// device) it falls back to the union, since there's nothing to tell a deletion from a never-had.
// Where both sides still have the same thing, the side that changed it since base wins; if both changed it (or
// there's no base), this device wins. (Before Dec 2026 this device always won, which undid the other device's edits.)
import { fkey } from "../lib.js";

// A film's watches: [{ date, rating?, rewatch? }]. Older saves stored a single date string.
export const entriesOf = (v) => (Array.isArray(v) ? v : v ? [{ date: v }] : []);
export const byDate = (a, b) => a.date.localeCompare(b.date);

// Order-independent comparison, so {a,b} and {b,a} count as unchanged.
const stable = (v) => (Array.isArray(v) ? "[" + v.map(stable).join(",") + "]"
  : v && typeof v === "object" ? "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}"
  : JSON.stringify(v) ?? "undefined");
const same = (a, b) => stable(a) === stable(b);
// One value both sides have: keep the server's only if this device left it as it was in base.
const pick = (s, l, b, hasBase) => (hasBase && !same(s, l) && same(l, b) ? s : l);

// Keyed lists: result keeps every key either side has, minus keys base had that either side dropped.
// `inner` decides a key both sides still have (default: whichever side changed it).
// Order follows the server, unless this device reordered since base: then this device's order wins (On deck can be
// rearranged by hand, and a plain server-order merge would quietly undo that on the next sync).
function merge3(server = [], local = [], base, key, inner) {
  const S = new Map(server.map((x) => [key(x), x]));
  const L = new Map(local.map((x) => [key(x), x]));
  const B = base ? new Map(base.map((x) => [key(x), x])) : null;
  const out = new Map();
  for (const [k, v] of S) if (!(B && B.has(k) && !L.has(k))) out.set(k, v);
  for (const [k, v] of L) {
    if (B && B.has(k) && !S.has(k)) continue;
    if (!S.has(k)) { out.set(k, v); continue; }
    const b = B ? B.get(k) : undefined;
    out.set(k, inner ? inner(S.get(k), v, b, !!B && B.has(k)) : pick(S.get(k), v, b, !!B && B.has(k)));
  }
  const keys = [...out.keys()];
  if (B && reordered([...L.keys()], [...B.keys()])) {
    // Keys this device has take their slots in this device's order; server-only keys stay where they are.
    const mine = [...L.keys()].filter((k) => out.has(k));
    let i = 0;
    keys.forEach((k, j) => { if (L.has(k)) keys[j] = mine[i++]; });
  }
  return keys.map((k) => out.get(k));
}
// Did the keys both lists share change their relative order?
const reordered = (a, b) => {
  const inB = new Set(b), inA = new Set(a);
  const x = a.filter((k) => inB.has(k)), y = b.filter((k) => inA.has(k));
  return x.some((k, i) => k !== y[i]);
};
const id = (x) => x;
const objEntries = (o) => Object.entries(o || {}).map(([k, v]) => ({ k, v }));
const byK = (e) => e.k;

// Objects keyed by film: same rule per film, and per field inside a film (so clearing a note stays cleared).
function mergeObj3(server = {}, local = {}, base, inner) {
  const out = {};
  merge3(objEntries(server), objEntries(local), base ? objEntries(base) : null, byK, id).forEach(({ k }) => {
    const s = server[k], l = local[k], b = base ? base[k] : undefined;
    out[k] = s === undefined ? l : l === undefined ? s : inner(s, l, b, !!base && k in base);
  });
  return out;
}
const fields3 = (s, l, b, hasBase) => {
  if (typeof s !== "object" || typeof l !== "object" || !s || !l || Array.isArray(s) || Array.isArray(l)) return pick(s, l, b, hasBase);
  const B = hasBase && b && typeof b === "object" && !Array.isArray(b) ? b : null;
  const out = {};
  merge3(objEntries(s), objEntries(l), B ? objEntries(B) : null, byK, id).forEach(({ k }) => {
    if (!(k in l)) { out[k] = s[k]; return; }
    if (!(k in s)) { out[k] = l[k]; return; }
    const bv = B ? B[k] : undefined, fieldBase = !!B && k in B;
    if (k === "tags" && Array.isArray(s[k]) && Array.isArray(l[k])) {
      out[k] = merge3(s[k], l[k], fieldBase && Array.isArray(bv) ? bv : null, id);
      return;
    }
    if (k === "copies" && copyIds(s[k]) && copyIds(l[k]) && (!fieldBase || copyIds(bv))) {
      out[k] = merge3(s[k], l[k], fieldBase ? bv : null, (copy) => copy.id, fields3);
      return;
    }
    out[k] = pick(s[k], l[k], bv, fieldBase);
  });
  return out;
};
// Copy IDs are already persisted by the editor. If an old document lacks them, preserve the old whole-list rule;
// guessing identity from label/format could merge two genuinely separate editions.
const copyIds = (copies) => Array.isArray(copies) && copies.every((copy) => copy && typeof copy.id === "string" && copy.id)
  && new Set(copies.map((copy) => copy.id)).size === copies.length;
// Watches merge one viewing at a time (film + date), so unlogging one doesn't swallow a new one logged elsewhere.
const flatWatches = (log) => Object.entries(log || {}).flatMap(([film, v]) => entriesOf(v).map((e) => ({ film, e })));
// `handled`: watches both sides got from Letterboxd on their own. If only one still has it, the other unlogged it.
function watchLog3(server, local, base, handled) {
  const out = {};
  const wk = (x) => x.film + "@" + x.e.date;
  const S = flatWatches(server), L = flatWatches(local), inS = new Set(S.map(wk)), inL = new Set(L.map(wk));
  const unlogged = (x) => handled.has(wk(x)) && !(inS.has(wk(x)) && inL.has(wk(x)));
  merge3(S.filter((x) => !unlogged(x)), L.filter((x) => !unlogged(x)), base ? flatWatches(base) : null, wk,
    (s, l, b, hasBase) => ({ film: l.film, e: pick(s.e, l.e, b && b.e, hasBase) }))
    .forEach(({ film, e }) => { (out[film] = out[film] || []).push(e); });
  Object.values(out).forEach((list) => list.sort(byDate));
  return out;
}

const prefs3 = (s = {}, l = {}, b) => ({
  custom: merge3(s.custom, l.custom, b ? b.custom || [] : null, (c) => c.id),
  names: mergeObj3(s.names, l.names, b ? b.names || {} : null, pick),
  // Whole list: whichever side changed it (a restore on this device counts as a change, so it sticks).
  hidden: (b ? pick(s.hidden || [], l.hidden || [], b.hidden || [], true) : l.hidden || s.hidden) || [],
});

// Pinned chips, per screen. A side with no list for a screen is still on its defaults, so it never undoes the other side's pins.
const pins3 = (s = {}, l = {}, b) => Object.fromEntries([...new Set([...Object.keys(s), ...Object.keys(l)])]
  .map((k) => [k, merge3(s[k], l[k], b ? b[k] || [] : null, id)]));

// Letterboxd entries both sides handled since base: neither knew the other had, so base can't tell an unlogged one from a new one.
const handledApart = (s = {}, l = {}, b = {}) => new Set(Object.keys(l).filter((k) => s[k] === l[k] && !(k in b)).map((k) => l[k]));

export function mergeDocs(server = {}, local = {}, base = null) {
  const was = (field, empty) => (base ? base[field] || empty : null);   // null: no base at all, so nothing counts as deleted
  const merged = {
    userData: mergeObj3(server.userData, local.userData, was("userData", {}), fields3),
    watchLog: watchLog3(server.watchLog, local.watchLog, was("watchLog", {}), handledApart(server.lbSeen, local.lbSeen, base?.lbSeen)),
    added: merge3(server.added, local.added, was("added", []), fkey),
    customTags: merge3(server.customTags, local.customTags, was("customTags", []), id),
    programs: merge3(server.programs, local.programs, was("programs", []), (p) => p.id),
    labels: merge3(server.labels, local.labels, was("labels", []), id),
    deck: merge3(server.deck, local.deck, was("deck", []), (d) => d.key),
    reviews: merge3(server.reviews, local.reviews, was("reviews", []), (r) => r.id),
    feelPrefs: prefs3(server.feelPrefs, local.feelPrefs, was("feelPrefs", {})),
    seasonPrefs: prefs3(server.seasonPrefs, local.seasonPrefs, was("seasonPrefs", {})),
    pins: pins3(server.pins, local.pins, was("pins", {})),
    // Challenge slots: per slot, then per field (a tick on the phone and a note written elsewhere both stick).
    cop: mergeObj3(server.cop, local.cop, was("cop", {}), fields3),
    lbSeen: mergeObj3(server.lbSeen, local.lbSeen, was("lbSeen", {}), pick),
  };
  // A field the cloud's copy doesn't have at all was dropped by a device on an older build that doesn't know it, not
  // cleared by you (that leaves an empty list): keep what's here.
  Object.keys(merged).forEach((k) => { if (server[k] === undefined && local[k] !== undefined) merged[k] = local[k]; });
  return merged;
}
