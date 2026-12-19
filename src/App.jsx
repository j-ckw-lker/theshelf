import { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback, memo } from "react";
import SEED_COLLECTION from "./collection.json";
import COLLECTIONS from "./collections.json";
import META from "./meta.json";
import {
  store, readJSON, fkey, img, tmdb, shapeTmdbMovie, todayISO, thisYear, fmtDate, runtimeLabel, stars,
  sortKey, letterOf, peopleLabel, hashStr, rng, shuffled, yearsSince, parseEdition, copyBadges, copyLine, money,
  FORMATS, PACKAGES, pkgsOf, REGIONS, KNOWN_LABELS, canonicalLabel, newId, isDigital, CODE_QUALITIES,
} from "./lib.js";
import { SEASONS, NO_SEASON_CFG, seasonList, seasonOptions, filmSeasons } from "./seasons.js";
import { TAGS, THEMES, ALL_THEMES, FEELS, feelList, feelOptions, NO_FEEL_CFG, makeFilters, filterTest, activeFilterLabels, buildRecipes, dealShelves } from "./shelves.js";
import { pairIndex, bestPairs, partnersFor, scorePair, nightPlan, reasonLine } from "./pairs.js";
import { streamingPartners, peekStreaming, streamLine, loadProviders, streamingLike, peekLike, pool } from "./streaming.js";
import { flushSync, createPortal } from "react-dom";
import "./styles.css";
import "./themes.css";
import "./looks.css";
import "./accents.css";
import { LOOK_ACCENTS } from "./accents.js";
import { mergeDocs, entriesOf } from "./merge.js";
import { hasPersonalDeviceData, mergeWishlist, seedWishlist } from "./sync-data.js";
import { BACKUP_FIELDS, backupSummary, validateBackup } from "./backup-data.js";
import { reconcileDiaryLog } from "./diary.js";
import { loadBundledReviews, combineReviews, reviewOrder, unent, lbFilmUrl, lbReviewUrl } from "./reviews.js";
import { warmPosterCache } from "./offline.js";

// ════════════════════════════════════════════════════════════════════════
//  THE SHELF — j_ck's physical collection. "Archive" design.
//  Film data and images from TMDB (proxied through /api/tmdb).
// ════════════════════════════════════════════════════════════════════════

// ─── STORED DATA ────────────────────────────────────────────────────────
// A callback whose identity never changes but always runs the latest code, so memoized tabs
// don't re-render just because the parent made a new function.
function useEvent(fn) {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback((...args) => ref.current(...args), []);
}

// Preferences: one value per key in localStorage, shared live between every component that reads it.
const PREF_EVENT = "shelf-pref";
const getPref = (key, def) => { const v = store.get(key); return v == null || v === "" ? def : typeof def === "number" ? (Number.isFinite(+v) ? +v : def) : typeof def === "boolean" ? v === "1" : v; };
const setPrefValue = (key, v) => { store.set(key, typeof v === "boolean" ? (v ? "1" : "0") : String(v)); window.dispatchEvent(new CustomEvent(PREF_EVENT, { detail: key })); };
function usePref(key, def) {
  const [state, setState] = useState(() => ({ key, v: getPref(key, def) }));
  const v = state.key === key ? state.v : getPref(key, def);   // the key can change (per-look settings): read the new one at once
  useEffect(() => {
    const on = (e) => { if (e.detail === key) setState({ key, v: getPref(key, def) }); };
    window.addEventListener(PREF_EVENT, on);
    return () => window.removeEventListener(PREF_EVENT, on);
  }, [key]);
  return [v, useCallback((n) => setPrefValue(key, n), [key])];
}

// Looks: whole visual identities (color, type, shape, a little copy). "archive" is the original and keeps its Colors setting;
// every other look lives in themes.css under html[data-look] (fonts bundled there, fetched only when a look uses them).
const LOOKS = {
  archive:     { name: "Archive (original)", brand: ["The", "Shelf"], another: "Pick another", bar: "#0a0a0b" },
  videostore:  { name: "Video store", brand: ["The", "Shelf"], another: "Roll again", bar: "#141210" },
  terminal:    { name: "Terminal", brand: ["THE_SHELF", "▮"], another: "Run query", bar: "#050403" },
  grindhouse:  { name: "Grindhouse", brand: ["The", "Shelf"], another: "Next feature", bar: "#15100b" },
  nowplaying:  { name: "Now Playing", brand: ["The", "Shelf"], another: "Shuffle", bar: "#121212" },
  editorial:   { name: "Editorial", brand: ["The", "Shelf"], another: "Pick another", bar: "#1a1c22", darkBar: "#15171a" },
  videoclub:   { name: "Video Club", brand: ["the", "shelf"], another: "Pick another", bar: "#22382b", darkBar: "#000000" },
  gallery:     { name: "Gallery", brand: ["The", "Shelf"], another: "Pick another", bar: "#111111", darkBar: "#121312" },
  softfocus:   { name: "Soft Focus", brand: ["The", "Shelf"], another: "Pick another", bar: "#14141f" },
  colorfield:  { name: "Colorfield", brand: ["The", "Shelf"], another: "Pick another", bar: "#174a3e", darkBar: "#000000" },
};
const lookOf = (id) => LOOKS[id] || LOOKS.archive;

// Accent choices per look (Theme > Adjust): one scalar pref "look:option,look:option". Now Playing keeps its own pref.
const accentMapOf = (raw) => Object.fromEntries(String(raw || "").split(",").map((s) => s.split(":")).filter((p) => p[0] && p[1]));
function accentOf(look, raw = getPref("shelf-accents", "")) {
  if (look === "nowplaying") return getPref("shelf-np-accent", "green");
  const opts = LOOK_ACCENTS[look];
  const v = accentMapOf(raw)[look];
  return opts && opts.some((o) => o[0] === v) ? v : "";
}
const withAccent = (raw, look, v) => Object.entries({ ...accentMapOf(raw), [look]: v }).map(([k, x]) => k + ":" + x).join(",");
// Catalog comes light or dark: "light", "dark", or "auto" (follows the phone's appearance).
const TONES = [["light", "Light"], ["dark", "Dark"], ["auto", "Match phone"]];
// Looks that come in light and dark (one shared Appearance setting). Their dark tokens live under html[data-tone="dark"].
const TONED = new Set(["editorial", "videoclub", "gallery", "colorfield"]);
const darkMQ = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
function applyLook(id, tone = "light") {
  const root = document.documentElement;
  if (id && id !== "archive" && LOOKS[id]) root.dataset.look = id; else delete root.dataset.look;
  const dark = TONED.has(id) && (tone === "dark" || (tone === "auto" && !!darkMQ?.matches));
  if (dark) root.dataset.tone = "dark"; else delete root.dataset.tone;
  root.dataset.page = TONED.has(id) && !dark ? "light" : "dark";   // what the film page is painted on: drives how title logos are drawn
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? lookOf(id).darkBar || "#1b1915" : lookOf(id).bar);
}

// The streaming services you subscribe to, as TMDB provider ids in one preference ("8,9,258"). Empty means "anything that streams".
const parseServices = (raw) => [...new Set(String(raw || "").split(",").map(Number).filter(Boolean))];
function useServices() {
  const [raw, setRaw] = usePref("shelf-services", "");
  const list = useMemo(() => parseServices(raw), [raw]);
  return [list, useCallback((ids) => setRaw(ids.join(",")), [setRaw])];
}

function useStored(key, initial) {
  const [value, setValue] = useState(() => readJSON(key, typeof initial === "function" ? initial() : initial));
  const save = useCallback((next) => {
    setValue((prev) => {
      const v = typeof next === "function" ? next(prev) : next;
      store.set(key, JSON.stringify(v));
      return v;
    });
  }, [key]);
  return [value, save];
}

// RFC 4180-ish CSV: quoted fields, doubled quotes, commas and newlines inside quotes.
function parseCSV(text) {
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
const wantId = (w) => w.film + "|" + (w.year || "");

// Watch log: per film, a list of { date, rating? }. Older saves stored a single date string.

function useData() {
  const [userData, setUserData] = useStored("shelf-userdata", {});
  const [added, setAdded] = useStored("shelf-added", []);
  const [want, setWant] = useStored("shelf-want", seedWishlist);
  const [watchLog, setWatchLog] = useStored("shelf-watchlog", {});
  const [customTags, setCustomTags] = useStored("shelf-customtags", []);
  const [programs, setPrograms] = useStored("shelf-programs", []);
  const [seasonPrefs, setSeasonPrefs] = useStored("shelf-seasons", NO_SEASON_CFG); // same shape as feelPrefs
  const [feelPrefs, setFeelPrefs] = useStored("shelf-feels", NO_FEEL_CFG); // { custom: [{id, name}], names: {id: name}, hidden: [id] }
  const [labels, setLabels] = useStored("shelf-labels", []); // labels you've typed, offered as chips from then on
  // On deck: a short running pool of films you might watch this week. { key, added, tonight? }
  const [deck, setDeck] = useStored("shelf-deck", []);
  // Reviews written here, plus ones the Letterboxd feed brought in (shape in reviews.js).
  const [reviews, setReviews] = useStored("shelf-reviews", []);
  const retag = (fn) => setUserData((d) => Object.fromEntries(Object.entries(d).map(([k, u]) => [k, u.tags ? { ...u, tags: fn(u.tags) } : u])));
  return {
    userData, added, want, watchLog, customTags, programs, labels, deck, feelPrefs, seasonPrefs, reviews,
    setDeck,
    saveReview: (r) => setReviews((rs) => {
      const next = { ...r, updated: new Date().toISOString() };
      return rs.some((x) => x.id === r.id) ? rs.map((x) => (x.id === r.id ? next : x)) : [next, ...rs];
    }),
    removeReview: (id) => setReviews((rs) => rs.filter((x) => x.id !== id)),
    // From the Letterboxd feed: add the ones not here yet, and pick up edits made there.
    importReviews: (list) => setReviews((rs) => {
      const at = new Map(rs.map((x, i) => [x.id, i]));
      const next = [...rs];
      let changed = false;
      list.forEach((r) => {
        const i = at.get(r.id);
        if (i === undefined) { next.push(r); changed = true; }
        else if (next[i].text !== r.text || next[i].rating !== r.rating || !!next[i].spoiler !== !!r.spoiler) { next[i] = { ...next[i], ...r }; changed = true; }
      });
      return changed ? next : rs;
    }),
    // Feel: built-ins can be renamed or removed (films keep them quietly); your own live under "c:" ids on films' themesAdd.
    addFeel: (name) => {
      const lower = name.toLowerCase();
      const have = [...feelList(feelPrefs), ...FEELS.map((f) => [f[0], f[1]])].find((x) => x[1].toLowerCase() === lower);
      if (have) return have[0];
      const id = "c:" + newId();
      setFeelPrefs((p) => ({ ...NO_FEEL_CFG, ...p, custom: [...(p.custom || []), { id, name }] }));
      return id;
    },
    renameFeel: (id, name) => setFeelPrefs((p) => {
      const base = FEELS.find((f) => f[0] === id);
      if (!base) return { ...NO_FEEL_CFG, ...p, custom: (p.custom || []).map((c) => (c.id === id ? { ...c, name } : c)) };
      const names = { ...(p.names || {}) };
      if (name === base[1]) delete names[id]; else names[id] = name;
      return { ...NO_FEEL_CFG, ...p, names };
    }),
    hideFeel: (id) => setFeelPrefs((p) => ({ ...NO_FEEL_CFG, ...p, hidden: [...new Set([...(p.hidden || []), id])] })),
    restoreFeel: (id) => setFeelPrefs((p) => ({ ...NO_FEEL_CFG, ...p, hidden: (p.hidden || []).filter((x) => x !== id) })),
    removeFeel: (id) => {
      setFeelPrefs((p) => ({ ...NO_FEEL_CFG, ...p, custom: (p.custom || []).filter((c) => c.id !== id) }));
      setUserData((d) => Object.fromEntries(Object.entries(d).map(([k, u]) => [k, (u.themesAdd || u.themesOff) ? { ...u, themesAdd: (u.themesAdd || []).filter((x) => x !== id), themesOff: (u.themesOff || []).filter((x) => x !== id) } : u])));
    },
    // Season: same model as Feel. Built-ins rename or hide (films keep them quietly); your own have "s:" ids.
    addSeason: (name) => {
      const lower = name.toLowerCase();
      const have = seasonList(seasonPrefs).concat(SEASONS.map((x) => [x[0], x[1]])).find((x) => x[1].toLowerCase() === lower);
      if (have) return have[0];
      const id = "s:" + newId();
      setSeasonPrefs((p) => ({ ...NO_SEASON_CFG, ...p, custom: [...(p.custom || []), { id, name }] }));
      return id;
    },
    renameSeason: (id, name) => setSeasonPrefs((p) => {
      const base = SEASONS.find((x) => x[0] === id);
      if (!base) return { ...NO_SEASON_CFG, ...p, custom: (p.custom || []).map((c) => (c.id === id ? { ...c, name } : c)) };
      const names = { ...(p.names || {}) };
      if (name === base[1]) delete names[id]; else names[id] = name;
      return { ...NO_SEASON_CFG, ...p, names };
    }),
    hideSeason: (id) => setSeasonPrefs((p) => ({ ...NO_SEASON_CFG, ...p, hidden: [...new Set([...(p.hidden || []), id])] })),
    restoreSeason: (id) => setSeasonPrefs((p) => ({ ...NO_SEASON_CFG, ...p, hidden: (p.hidden || []).filter((x) => x !== id) })),
    removeSeason: (id) => {
      setSeasonPrefs((p) => ({ ...NO_SEASON_CFG, ...p, custom: (p.custom || []).filter((c) => c.id !== id) }));
      setUserData((d) => Object.fromEntries(Object.entries(d).map(([k, u]) => [k, Array.isArray(u.seasons) ? { ...u, seasons: u.seasons.filter((x) => x !== id) } : u])));
    },
    toggleDeck: (k) => setDeck((d) => (d.some((x) => x.key === k) ? d.filter((x) => x.key !== k) : [...d, { key: k, added: todayISO() }])),
    removeDeck: (k) => setDeck((d) => d.filter((x) => x.key !== k)),
    // Hand-arranged order: `keys` is the visible deck, front to back; anything not in it keeps its place at the end.
    orderDeck: (keys) => setDeck((d) => {
      const at = new Map(keys.map((k, i) => [k, i]));
      return [...d].sort((a, b) => (at.get(a.key) ?? keys.length) - (at.get(b.key) ?? keys.length));
    }),
    keepDeck: (k) => setDeck((d) => d.map((x) => (x.key === k ? { ...x, added: todayISO() } : x))),
    // Only one film is "tonight" at a time; pinning another unpins the first.
    pinTonight: (k) => setDeck((d) => d.map((x) => {
      const { tonight, ...rest } = x;
      return x.key === k ? { ...rest, tonight: todayISO() } : rest;
    })),
    addLabel: (name) => setLabels((l) => (l.includes(name) ? l : [...l, name])),
    removeLabel: (name) => setLabels((l) => l.filter((x) => x !== name)),
    // Letterboxd can correct rating/rewatch metadata for an exact dated watch. Adjacent dates are kept: without a
    // source ID they may be genuine consecutive-day watches, and silently deleting one is worse than a visible duplicate.
    reconcileDiary: (byKey) => setWatchLog((w) => reconcileDiaryLog(w, byKey)),
    importDiary: (byKey) => setWatchLog((w) => {
      const next = { ...w };
      Object.entries(byKey).forEach(([k, list]) => {
        next[k] = unionBy(list, entriesOf(next[k]), (e) => e.date).sort((a, b) => a.date.localeCompare(b.date));
      });
      return next;
    }),
    saveProgram: (p) => setPrograms((ps) => (ps.some((x) => x.id === p.id) ? ps.map((x) => (x.id === p.id ? { ...x, ...p } : x)) : [{ ...p, created: todayISO() }, ...ps])),
    removeProgram: (id) => setPrograms((ps) => ps.filter((x) => x.id !== id)),
    addTag: (name) => setCustomTags((t) => (t.includes(name) || TAGS[name] ? t : [...t, name])),
    renameTag: (from, to) => {
      setCustomTags((t) => t.map((x) => (x === from ? to : x)).filter((x, i, a) => a.indexOf(x) === i));
      retag((tags) => [...new Set(tags.map((x) => (x === from ? to : x)))]);
    },
    removeTag: (name) => { setCustomTags((t) => t.filter((x) => x !== name)); retag((tags) => tags.filter((x) => x !== name)); },
    updateFilm: (k, u) => setUserData((d) => ({ ...d, [k]: { ...(d[k] || {}), ...u } })),
    addFilm: (f) => setAdded((a) => [...a, { addedAt: todayISO(), ...f, userAdded: true }]),
    patchAdded: (k, patch) => setAdded((a) => a.map((f) => (fkey(f) === k ? { ...f, ...patch } : f))),
    // Watches logged before you owned a film can sit under a slightly different title or year (Letterboxd's
    // "Se7en" vs TMDB's "Seven", a year off by one). Fold those into the film you just added.
    adoptLog: (to, name, year) => setWatchLog((w) => {
      const want = normTitle(name), y = +year;
      const from = Object.keys(w).filter((k) => {
        if (k === to) return false;
        const i = k.lastIndexOf("|");
        return normTitle(k.slice(0, i)) === want && Math.abs(+k.slice(i + 1) - y) <= 1;
      });
      if (!from.length) return w;
      const next = { ...w }, all = [...entriesOf(w[to])];
      from.forEach((k) => { entriesOf(w[k]).forEach((e) => { if (!all.some((x) => x.date === e.date)) all.push(e); }); delete next[k]; });
      next[to] = all.sort((a, b) => a.date.localeCompare(b.date));
      return next;
    }),
    removeFilm: (k) => setAdded((a) => a.filter((f) => fkey(f) !== k)),
    logWatch: (k, date = todayISO(), rating) => {
      setWatchLog((w) => ({
        ...w,
        [k]: [...entriesOf(w[k]).filter((e) => e.date !== date), { date, ...(rating != null ? { rating } : {}) }].sort((a, b) => a.date.localeCompare(b.date)),
      }));
      // Watched it: it comes off deck (unless the watch you logged predates putting it there).
      setDeck((d) => (d.some((x) => x.key === k && date >= x.added) ? d.filter((x) => !(x.key === k && date >= x.added)) : d));
    },
    unlogWatch: (k, date) => setWatchLog((w) => {
      const left = date ? entriesOf(w[k]).filter((e) => e.date !== date) : [];
      const { [k]: _, ...rest } = w;
      return left.length ? { ...rest, [k]: left } : rest;
    }),
    setWant,
    addWant: (w) => setWant((ws) => (ws.some((x) => wantId(x) === wantId(w)) ? ws : [{ added: todayISO(), bought: false, kind: "new", ...w }, ...ws])),
    updateWant: (id, patch) => setWant((ws) => ws.map((x) => (wantId(x) === id ? { ...x, ...patch } : x))),
    removeWant: (id) => setWant((ws) => ws.filter((x) => wantId(x) !== id)),
    // Merge an outside list (Orbit, Amazon): new titles go on top, existing ones only gain the fields they lack.
    importWants: (list, options) => setWant((ws) => mergeWishlist(ws, list, options)),
    importAll: (p) => {
      p = validateBackup(p);
      if (p.userData) setUserData(p.userData);
      if (p.added) setAdded(p.added);
      if (p.want) setWant(p.want);
      if (p.watchLog) setWatchLog(p.watchLog);
      if (p.customTags) setCustomTags(p.customTags);
      if (p.programs) setPrograms(p.programs);
      if (p.labels) setLabels(p.labels);
      if (p.deck) setDeck(p.deck);
      if (p.feelPrefs) setFeelPrefs({ ...NO_FEEL_CFG, ...p.feelPrefs });
      if (p.seasonPrefs) setSeasonPrefs({ ...NO_SEASON_CFG, ...p.seasonPrefs });
      if (p.reviews) setReviews(p.reviews);
    },
    exportPayload: () => ({ userData, added, want, watchLog, customTags, programs, labels, deck, feelPrefs, seasonPrefs, reviews }),
  };
}

// ─── SYNC ───────────────────────────────────────────────────────────────
// Keeps a copy of everything personal on the server (api/sync.js), locked with a passphrase:
// saves a moment after each change, checks for newer copies when the app opens or comes back,
// and merges when two devices both changed things. A new install just enters the passphrase.
const SYNC_FIELDS = BACKUP_FIELDS;
// Merging lives in merge.js (three-way, so deletions stick).
const unionBy = (a = [], b = [], key) => { const m = new Map(); a.forEach((x) => m.set(key(x), x)); b.forEach((x) => m.set(key(x), x)); return [...m.values()]; };

function useSync(D) {
  const payload = useMemo(() => Object.fromEntries(SYNC_FIELDS.map((k) => [k, D[k]])), SYNC_FIELDS.map((k) => D[k]));
  const json = useMemo(() => JSON.stringify(payload), [payload]);
  const payloadRef = useRef(payload); payloadRef.current = payload;
  const jsonRef = useRef(json); jsonRef.current = json;
  const [pass, setPass] = useState(() => store.get("shelf-sync-pass") || "");
  const [status, setStatus] = useState(() => ({ state: store.get("shelf-sync-pass") ? "idle" : "off", at: readJSON("shelf-sync-meta", {}).at || null }));
  const meta = useRef(readJSON("shelf-sync-meta", { version: null, at: null, synced: null }));
  const saveMeta = (m) => { meta.current = { ...meta.current, ...m }; store.set("shelf-sync-meta", JSON.stringify(meta.current)); };
  const adoptNext = useRef(false);   // the next local change came from the server: remember it as synced, don't send it back
  const choosing = useRef(null);     // first connect found data both here and in the cloud: wait for a decision
  const busy = useRef(false);
  const device = useMemo(() => { let d = store.get("shelf-device"); if (!d) { d = newId(); store.set("shelf-device", d); } return d; }, []);

  const api = async (method, body, p = pass, query = "") => {
    const r = await fetch("/api/sync" + query, { method, headers: { "x-shelf-pass": p, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => null);
    const checkedDoc = (doc) => {
      if (!doc || !Number.isInteger(doc.version) || !Number.isFinite(doc.updatedAt)) throw new Error("Sync returned an invalid cloud copy.");
      return { ...doc, data: validateBackup(doc.data) };
    };
    if (r.status === 409) return { conflict: checkedDoc(j?.doc) };
    if (!r.ok) throw new Error(j?.error || "Couldn't reach sync (" + r.status + ").");
    if (!j || typeof j !== "object") throw new Error("Sync returned an invalid response.");
    if (method === "GET" && query !== "?snapshots=1") {
      if (!Object.hasOwn(j, "doc")) throw new Error("Sync returned no cloud copy information.");
      if (j.doc !== null) return { ...j, doc: checkedDoc(j.doc) };
    }
    return j;
  };
  const adopt = (data, extra) => { D.importAll(data); adoptNext.current = true; saveMeta(extra); };
  // The last copy this device and the cloud agreed on: what a three-way merge compares against to spot deletions.
  const baseDoc = () => { try { return meta.current.synced ? JSON.parse(meta.current.synced) : null; } catch { return null; } };

  // A save asked for while another is in flight is skipped, so every save ends by checking for edits made meanwhile.
  const pushRef = useRef(null);
  const pushSoon = (ms = 300) => setTimeout(() => { if (pass && jsonRef.current !== meta.current.synced) pushRef.current?.(); }, ms);
  const push = async () => {
    if (!pass || busy.current || choosing.current) return;
    busy.current = true; setStatus((s) => ({ ...s, state: "syncing" }));
    const sentJson = jsonRef.current;
    let ok = false;
    try {
      let r = await api("PUT", { data: payloadRef.current, base: meta.current.version, device });
      if (r.conflict) {
        // Another device saved first: fold its changes in, then save the combined copy.
        const localAtMerge = payloadRef.current;
        const merged = mergeDocs(r.conflict.data, localAtMerge, baseDoc());
        r = await api("PUT", { data: merged, base: r.conflict.version, device });
        if (r.conflict) throw new Error("Changes are arriving from another device. Tap Sync now.");
        if (jsonRef.current === sentJson) adopt(merged, { version: r.version, at: r.updatedAt });
        else {
          // Edited during the round trip: keep those edits on top of the saved merge, and save again.
          D.importAll(mergeDocs(merged, payloadRef.current, localAtMerge));
          saveMeta({ version: r.version, at: r.updatedAt, synced: JSON.stringify(merged) });
        }
      } else saveMeta({ version: r.version, at: r.updatedAt, synced: sentJson });
      setStatus({ state: "ok", at: r.updatedAt, checked: Date.now() });
      ok = true;
    } catch (e) { setStatus((s) => ({ ...s, state: "error", error: e.message })); }
    busy.current = false;
    if (ok) pushSoon();
  };
  pushRef.current = push;

  const pull = async () => {
    if (!pass || busy.current || choosing.current) return;
    busy.current = true; setStatus((s) => ({ ...s, state: "syncing" }));
    try {
      const { doc } = await api("GET");
      busy.current = false;
      if (!doc) { if (await hasPersonalDeviceData(payloadRef.current)) { saveMeta({ version: null, synced: null }); return push(); } return setStatus({ state: "ok", at: Date.now(), checked: Date.now() }); }
      if (doc.version !== meta.current.version) {
        const dirty = jsonRef.current !== meta.current.synced;
        if (!dirty) adopt(doc.data, { version: doc.version, at: doc.updatedAt });
        else {
          // The cloud's copy is now the common ancestor; save the merge even if it changed nothing here.
          D.importAll(mergeDocs(doc.data, payloadRef.current, baseDoc()));
          saveMeta({ version: doc.version, synced: JSON.stringify(doc.data) });
          pushSoon(1500);
        }
      } else if (jsonRef.current !== meta.current.synced) pushSoon(); // an earlier save failed or was skipped: retry it
      setStatus({ state: "ok", at: doc.updatedAt, checked: Date.now() });
    } catch (e) { busy.current = false; setStatus((s) => ({ ...s, state: "error", error: e.message })); }
  };

  // Save a moment after each change.
  useEffect(() => {
    if (!pass) return;
    if (adoptNext.current) { adoptNext.current = false; saveMeta({ synced: json }); return; }
    if (json === meta.current.synced || choosing.current) return;
    const t = setTimeout(push, 1500);
    return () => clearTimeout(t);
  }, [json, pass]);

  // Check for a newer copy on launch and whenever the app comes back to the foreground.
  useEffect(() => {
    if (!pass) return;
    pull();
    const onVis = () => document.visibilityState === "visible" && pull();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [pass]);

  const connect = async (p) => {
    setStatus({ state: "syncing" });
    try {
      const { doc } = await api("GET", null, p);
      store.set("shelf-sync-pass", p);
      if (!doc) { saveMeta({ version: null, synced: null }); setPass(p); return; }               // empty cloud: this phone uploads
      const local = payloadRef.current;
      if (!await hasPersonalDeviceData(local) && local === payloadRef.current) { adopt(doc.data, { version: doc.version, at: doc.updatedAt }); setPass(p); setStatus({ state: "ok", at: doc.updatedAt, restored: true }); return; }
      choosing.current = doc; setPass(p); setStatus({ state: "choose", doc });                  // both have data: ask
    } catch (e) { setStatus({ state: "off", error: e.message }); }
  };
  const choose = (mode) => {
    const doc = choosing.current; choosing.current = null;
    if (!doc) return;
    if (mode === "cloud") { adopt(doc.data, { version: doc.version, at: doc.updatedAt }); setStatus({ state: "ok", at: doc.updatedAt }); return; }
    if (mode === "merge") D.importAll(mergeDocs(doc.data, payloadRef.current));
    saveMeta({ version: doc.version, synced: null });
    setStatus({ state: "syncing" });
    setTimeout(push, 50);
  };
  const disconnect = () => {
    store.set("shelf-sync-pass", ""); store.set("shelf-sync-meta", "");
    meta.current = { version: null, at: null, synced: null }; choosing.current = null;
    setPass(""); setStatus({ state: "off" });
  };
  // The cloud keeps one copy per day for a week (api/sync.js). Restoring one replaces everything here, then saves.
  const snapshots = () => api("GET", null, pass, "?snapshots=1").then((j) => j.snapshots || []);
  const restoreDay = async (day) => {
    const { doc } = await api("GET", null, pass, "?snapshot=" + day);
    if (!doc?.data) throw new Error("That copy is empty.");
    D.importAll(doc.data);
  };
  return { on: !!pass, pass, status, connect, choose, disconnect, snapshots, restoreDay, syncNow: () => (jsonRef.current !== meta.current.synced ? push() : pull()) };
}

// Store links are typed or imported: only ever open them as web pages (never javascript: or data: links).
const webUrl = (u) => { const t = String(u || "").trim(); return /^https?:\/\/[^\s]+$/i.test(t) ? t : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t) ? "https://" + t : null; };

const DIGITAL_QUALITIES = ["4K", "HD", "SD"];
const bestDigital = (qs) => DIGITAL_QUALITIES.find((q) => qs.includes(q)) || (qs.length ? "HD" : null);
function deriveFilm(raw, userData, watchLog, hiddenTags = [], customFeels = []) {
  const key = fkey(raw);
  const u = userData[key] || {};
  const f = u.match ? { ...raw, ...u.match } : raw; // "Fix the match" swaps in another film's TMDB data
  const allCopies = (u.copies || parseEdition(f.edition || "").map((c, i) => ({ ...c, id: "s" + i })))
    .map((c) => (c.label ? { ...c, label: canonicalLabel(c.label) } : c));
  // Digital isn't a copy on the shelf, it's something the film has: the best quality you own it in, from an old
  // "Digital 4K" copy or a redeemed disc code, unless you've set it on the film page (u.digital, null = none).
  const copies = allCopies.filter((c) => !isDigital(c));
  const digital = u.digital !== undefined ? u.digital
    : bestDigital([...allCopies.filter(isDigital).map((c) => c.format.replace(/^Digital\s*/, "")), ...copies.filter((c) => c.code && c.codeRedeemed).map((c) => c.code)]);
  const diary = entriesOf(watchLog[key]);
  const logged = diary.length ? diary[diary.length - 1].date : null;
  const views = f.views ? f.views.slice() : [];
  diary.forEach((e) => { if (!views.includes(e.date)) views.push(e.date); });
  views.sort();
  const lastWatched = [logged, f.lastWatched, views[views.length - 1]].filter(Boolean).sort().pop() || null;
  const sk = sortKey(f.name);
  const out = {
    ...f,
    key,
    // Built-in tags you've removed are invisible everywhere (shelves, filters, Sell hiding), but stay
    // stored so restoring the tag brings them back. Writes always go through rawTags.
    tags: (u.tags || []).filter((t) => !hiddenTags.includes(t)),
    rawTags: u.tags || [],
    note: u.note || "",
    customPoster: u.poster || null,
    // Title logo: your pick from the artwork sheet ("none" = always show the name as text), else TMDB's default
    logo: u.logo === "none" ? null : u.logo || f.logo || null,
    customLogo: u.logo || null,
    backdrop: u.backdrop || f.backdrop || null,
    customBackdrop: u.backdrop || null,
    backdropPos: u.backdropPos || "center",
    posterPath: u.poster || f.poster || null,
    genres: f.genres || [], directors: f.directors || [], dop: f.dop || [], music: f.music || [],
    cast: f.cast || [], countries: f.countries || [], keywords: f.keywords || [],
    edition: f.edition || "",
    rating: u.rating !== undefined ? u.rating : f.rating,
    lbRating: f.rating,
    ratingSet: u.rating !== undefined,
    matched: !!u.match,
    copies,
    copiesSuggested: !u.copies && copies.length > 0,
    badges: [...copyBadges(copies), ...(!copies.length && digital ? ["Digital only"] : [])],
    digital,
    digitalOnly: !copies.length && !!digital,
    hasDigital: !!digital,
    unredeemed: copies.some((c) => c.code && !c.codeRedeemed),
    // When it joined the shelf: earliest copy purchase date, else the day it was added here, else reconstructed history.
    addedOn: copies.map((c) => c.purchased).filter(Boolean).sort()[0] || f.addedAt || f.added || null,
    addedSince: f.addedSince || null,
    special: copies.some((c) => pkgsOf(c).length > 0 || c.label),
    views, lastWatched, diary,
    yearNum: parseInt(f.year) || 0,
    recency: f.userAdded ? 1e6 + (Date.parse(f.addedAt || "2026-10-11") / 864e5) : (f.added || 0),
    get addedKey() { return this.addedOn || this.addedSince || ""; },
    sortKey: sk, letter: letterOf(sk),
  };
  // Themes come from TMDB keywords, corrected by hand per film (themesAdd / themesOff).
  const plus = u.themesAdd || [], minus = u.themesOff || [];
  out.themesAdd = plus; out.themesOff = minus;
  out.themes = [...ALL_THEMES, ...customFeels.map((c) => [c.id, c.name, () => false])].filter(([id, , t]) => plus.includes(id) || (!minus.includes(id) && t(out))).map((x) => x[0]);
  out.seasons = filmSeasons(u, key);
  return out;
}

// ─── ICONS ──────────────────────────────────────────────────────────────
const Icon = ({ d, size = 24, sw = 1.8, fill = "none" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth={sw}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const I = {
  play: <path d="M8 5.5v13l10.5-6.5Z" />,
  home: <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1Z" />,
  library: <path d="M5 3.5h4.5a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1Zm9 2 4.3-1.2a1 1 0 0 1 1.2.7l3.7 13.6a1 1 0 0 1-.7 1.2l-4.3 1.2a1 1 0 0 1-1.2-.7L13.3 6.7a1 1 0 0 1 .7-1.2Z" />,
  stats: <path d="M4 20h16M6.5 20v-6M11 20V8M15.5 20v-9M20 20V5" />,
  backup: <path d="M4 13.5 6.2 5.6A1.5 1.5 0 0 1 7.6 4.5h8.8a1.5 1.5 0 0 1 1.4 1.1L20 13.5M4 13.5h4.5l1.2 2.5h4.6l1.2-2.5H20v5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5Z" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.4-4.4" /></>,
  scan: <><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" /><path d="M7.5 8.5v7M10 8.5v7M13 8.5v7M16.5 8.5v7" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  pin: <path d="M9 4h6l-1 6 3.5 3.5v1.5h-11v-1.5L10 10Zm3 11v5" />,
  back: <path d="m15 5-7 7 7 7" />,
  chev: <path d="m9 5 7 7-7 7" />,
  down: <path d="m6 9 6 6 6-6" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  close: <path d="M7 7l10 10M17 7 7 17" />,
  shuffle: <path d="M3 7h3.5c2.5 0 4 1.3 5.5 5s3 5 5.5 5H21M3 17h3.5c1.6 0 2.8-.6 3.8-1.8M13.7 8.8C14.7 7.6 15.9 7 17.5 7H21m-2.5-2.5L21 7l-2.5 2.5m0 5L21 17l-2.5 2.5" />,
  arrow: <path d="M12 5v14M6 13l6 6 6-6" />,
  up: <path d="M12 19V5M6 11l6-6 6 6" />,
  star: <path d="m12 4.2 2.3 4.9 5.3.6-3.9 3.6 1.1 5.3L12 15.9l-4.8 2.7 1.1-5.3-3.9-3.6 5.3-.6Z" />,
  heart: <path d="M12 20.3s-7.6-4.5-7.6-10.3A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.6 10c0 5.8-7.6 10.3-7.6 10.3Z" />,
  doubles: <><rect x="2.75" y="5" width="8.5" height="14" rx="1.5" /><rect x="12.75" y="5" width="8.5" height="14" rx="1.5" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" /></>,
  image: <><rect x="3.5" y="5" width="17" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m4 17 5-4.5 3.5 3 3-2.5 4.5 4" /></>,
  swap: <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />,
  wall: <><rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1" /><rect x="13" y="3.5" width="7.5" height="7.5" rx="1" /><rect x="3.5" y="13" width="7.5" height="7.5" rx="1" /><rect x="13" y="13" width="7.5" height="7.5" rx="1" /></>,
  sliders: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  palette: <><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.9 1.4-1.9-.4-1 .2-2.1 1.4-2.1h1.9a3.8 3.8 0 0 0 3.8-3.8C20.5 7.6 16.7 3.5 12 3.5Z" /><circle cx="7.8" cy="11.5" r="1.2" /><circle cx="10.5" cy="7.6" r="1.2" /><circle cx="15" cy="8" r="1.2" /></>,
  you: <><circle cx="12" cy="8.5" r="4" /><path d="M4.5 20.5c1.2-3.8 4-5.8 7.5-5.8s6.3 2 7.5 5.8" /></>,
  pen: <path d="M4 20h4L19.3 8.7a2 2 0 0 0 0-2.8l-1.2-1.2a2 2 0 0 0-2.8 0L4 16Zm9.5-13.5 4 4" />,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
  tag: <><path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1 1 0 0 1 0 1.4l-7.1 7.1a1 1 0 0 1-1.4 0Z" /><circle cx="8" cy="8" r="1.4" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>,
  moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />,
  cloud: <path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 8.5a4 4 0 0 1-.5 9.5Z" />,
  list: <><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" fill="currentColor" /><circle cx="4.5" cy="12" r="1" fill="currentColor" /><circle cx="4.5" cy="18" r="1" fill="currentColor" /></>,
};

// ─── SHARED BITS ────────────────────────────────────────────────────────
function Poster({ path, title, size = "w342", className = "", eager = false, low }) {
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { setFailed(false); setReady(false); }, [path]);
  const src = img(path, size);
  return (
    <div className={"poster " + className}>
      {/* The smaller copy the grid already downloaded shows instantly; the sharp one fades in over it. */}
      {low && src && !failed && !ready && [].concat(low).map((sz) => <img key={sz} className="poster-low" src={img(path, sz)} alt="" decoding="sync" />)}
      {src && !failed
        ? <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" onLoad={() => setReady(true)} onError={() => { logImgProblem(src, "poster"); setFailed(true); }} className={low ? "poster-hi" + (ready ? " on" : "") : undefined} />
        : <div className="poster-empty">{title}</div>}
    </div>
  );
}

// Remember the last few images that failed to load (Preferences > About), so a broken banner says what actually broke.
const IMG_PROBLEMS_KEY = "shelf-img-problems";
const readImgProblems = () => readJSON(IMG_PROBLEMS_KEY, []);
const logImgProblem = (url, note = "") => {
  const entry = { t: Date.now(), url: String(url || "").replace(/^https:\/\/image\.tmdb\.org\/t\/p\//, ""), sw: !!(navigator.serviceWorker && navigator.serviceWorker.controller), online: navigator.onLine, note };
  store.set(IMG_PROBLEMS_KEY, JSON.stringify([...readImgProblems(), entry].slice(-20)));
};

// ─── IMAGE WARMING ──────────────────────────────────────────────────────
// Start downloading art before it's asked for. The service worker keeps what arrives, so later views come from the device.
const warmed = new Set();
const warmOnce = (id, load) => { if (!warmed.has(id)) { warmed.add(id); load(); } };
const fetchImg = (src, { srcset, sizes, cors } = {}) => {
  const i = new Image();
  i.decoding = "async";
  if (cors) i.crossOrigin = "anonymous";
  if (srcset) { i.srcset = srcset; i.sizes = sizes; }
  i.src = src;
};
// A film page's poster and banner, the moment a finger lands on it, before the tap even finishes.
const preloadFilm = (f) => f && warmOnce("film:" + f.key, () => {
  if (f.posterPath) fetchImg(img(f.posterPath, "w342"));
  if (f.backdrop) fetchImg(img(f.backdrop, "w780"));
});
// Home hero art, requested exactly the way the hero asks for it (same srcset, same CORS mode) so the browser reuses the download.
const HERO_SIZES = "(max-width: 560px) 100vw, 560px";
const heroSrcSet = (path) => `${img(path, "w780")} 780w, ${img(path, "w1280")} 1280w`;
const warmHero = (f) => f && warmOnce("hero:" + f.key, () => {
  if (f.backdrop) fetchImg(img(f.backdrop, "w780"), { srcset: heroSrcSet(f.backdrop), sizes: HERO_SIZES });
  if (f.logo) fetchImg(img(logoPng(f.logo), "w500"), { cors: tmdbCors !== false });
});
// Run fn when the phone is idle (or soon after, where there's no idle callback). Returns a cancel function.
const whenIdle = (fn, timeout = 4000) => {
  if (!window.requestIdleCallback) { const t = setTimeout(fn, 1500); return () => clearTimeout(t); }
  const id = window.requestIdleCallback(fn, { timeout });
  return () => window.cancelIdleCallback(id);
};

// A banner that fades in when it arrives instead of popping.
function Banner({ path, pos }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(false), [path]);
  // The picture starts below the status bar so none of it hides behind the clock; a soft blur of the same picture fills the bar zone.
  const src = img(path, "w780");
  return (
    <>
      <div className={"banner-fill" + (ready ? " on" : "")} aria-hidden="true"><img src={src} alt="" /></div>
      <img src={src} alt="" className={"banner-img" + (ready ? " on" : "")} onLoad={() => setReady(true)} style={{ objectPosition: "center " + pos }} />
    </>
  );
}

// ─── MOTION ─────────────────────────────────────────────────────────────
// Screen changes run through the View Transitions API where the browser has it (iOS 18+):
// the poster you tapped flies into the film page and back, tabs crossfade, the tab bar stays put.
// Older browsers and Reduce Motion just get the instant change (plus the CSS push on film pages).
const reduceMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
// Where view transitions run, they own the film-page entrance; the CSS slide-in is only a fallback.
// (Toggling it per transition replayed the slide-in the moment a transition ended: a visible jitter.)
if (typeof document !== "undefined" && document.startViewTransition && !reduceMotion()) document.documentElement.dataset.vtOn = "";
// Native-feeling navigation: tab switches, See all and filter changes are instant, the way iOS
// apps behave. Film pages animate with the push below instead. Add a kind here to animate it again.
const ANIMATED_KINDS = new Set();
function transition(kind, update, after) {
  if (!ANIMATED_KINDS.has(kind) || !document.startViewTransition || reduceMotion()) { update(); after?.(); return; }
  const root = document.documentElement;
  root.dataset.vt = kind;
  let t;
  try {
    t = document.startViewTransition(() => { flushSync(update); after?.(); });
  } catch { delete root.dataset.vt; update(); return; }
  t.finished.finally(() => { if (root.dataset.vt === kind) delete root.dataset.vt; });
  return t;
}
const posterFor = (key) => {
  const el = document.querySelector(`main:not([hidden]) [data-key="${CSS.escape(key)}"] .poster`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < window.innerHeight && r.width > 0 ? el : null;
};

// Change the Library's contents while keeping track of the posters on screen: each one glides to
// its new spot (or fades if it's no longer in view), and newly revealed posters fade in.
const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.right > 0 && r.left < window.innerWidth && r.bottom > 0 && r.top < window.innerHeight; };
function reflow(update) {
  const named = [];
  const name = (el, n) => { if (el) { el.style.viewTransitionName = n; named.push(el); } };
  const clear = () => named.splice(0).forEach((el) => { el.style.viewTransitionName = ""; });
  const find = (k) => document.querySelector(`main:not([hidden]) [data-key="${CSS.escape(k)}"] .poster`);
  const keys = [...document.querySelectorAll("main:not([hidden]) [data-key]")].filter(onScreen).slice(0, 60).map((b) => b.dataset.key);
  // Anchor on the top-most film you could see: after the change, scroll so it sits exactly where it was.
  const anchorKey = keys.find((k) => find(k)?.getBoundingClientRect().top >= 0) || keys[0];
  const anchorTop = anchorKey ? find(anchorKey).getBoundingClientRect().top : 0;
  keys.forEach((k) => name(find(k), "r" + hashStr(k)));
  const t = transition("reflow", () => { clear(); update(); }, () => {
    const el = anchorKey && find(anchorKey);
    if (el) window.scrollBy(0, el.getBoundingClientRect().top - anchorTop);
    keys.forEach((k) => name(posterFor(k), "r" + hashStr(k)));
  });
  if (t) t.finished.finally(clear); else clear();
}

function Sheet({ title, onClose, left, right, tall, children, foot, sub }) {
  const sheetRef = useRef(null);
  const [leaving, setLeaving] = useState(false);
  // Close with a slide down instead of vanishing.
  const close = useCallback(() => {
    if (reduceMotion()) return onClose();
    setLeaving(true);
    setTimeout(onClose, 270);
  }, [onClose]);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);
  const onCloseRef = useRef(onClose); onCloseRef.current = onClose;
  // Drag down to dismiss, from the header only (grabber and title bar). The body just scrolls,
  // so scrolling back up through a form can never close the sheet by accident. The sheet trails
  // your finger with some resistance and needs a real pull (or a hard flick) to let go.
  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    let y0 = 0, t0 = 0, dy = 0, raw = 0, mode = null;
    const start = (e) => {
      if (e.touches.length !== 1 || !e.target.closest(".sheet-head") || e.target.closest("button, input, .fjump")) { mode = "off"; return; }
      y0 = e.touches[0].clientY; t0 = Date.now(); dy = 0; raw = 0; mode = null;
    };
    const move = (e) => {
      if (mode === "off") return;
      const d = e.touches[0].clientY - y0;
      if (mode == null) { if (Math.abs(d) < 8) return; mode = d > 0 ? "drag" : "off"; if (mode === "off") return; }
      raw = Math.max(0, d);
      dy = raw * 0.75; // a little weight
      if (e.cancelable) e.preventDefault();
      el.style.transition = "none";
      el.style.transform = `translateY(${dy}px)`;
    };
    const end = () => {
      if (mode !== "drag") { mode = null; if (el.style.transform && !el.parentElement.classList.contains("leaving")) { el.style.transition = "transform 0.3s cubic-bezier(.2,.9,.3,1)"; el.style.transform = ""; } return; }
      mode = null;
      const fast = raw / Math.max(1, Date.now() - t0) > 1 && raw > 90;
      el.style.transition = "transform 0.3s cubic-bezier(.2,.9,.3,1)";
      if (raw > Math.max(170, el.offsetHeight * 0.33) || fast) {
        el.style.transform = "translateY(100%)";
        el.parentElement.classList.add("leaving");
        setTimeout(() => onCloseRef.current(), 260);
      } else el.style.transform = "";
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
    };
  }, []);
  // iOS hands a scroll to the whole screen whenever the sheet's list can't scroll any further that way
  // (already at the top, or too short to scroll at all), and the whole sheet slides down with your finger,
  // worst with the keyboard up. So inside a sheet, a vertical drag only ever scrolls the sheet's list: at
  // its ends, or anywhere outside it, the drag is swallowed. Sideways drags (chip rows) pass through.
  const scrimRef = useRef(null);
  useEffect(() => {
    const scrim = scrimRef.current;
    if (!scrim) return;
    let x = 0, y = 0, body = null, axis = null;
    const ts = (e) => {
      if (e.touches.length !== 1) return;
      x = e.touches[0].clientX; y = e.touches[0].clientY; axis = null;
      body = e.target.closest(".sheet-body");
    };
    const tm = (e) => {
      if (!e.cancelable || e.touches.length !== 1) return;
      const nx = e.touches[0].clientX, ny = e.touches[0].clientY;
      const dx = nx - x, dy = ny - y;
      if (axis == null && Math.abs(dx) + Math.abs(dy) > 4) axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      x = nx; y = ny;
      if (axis !== "y") return;
      if (e.target.closest(".sheet-head")) return; // the header's own drag-to-dismiss handles itself
      const ta = e.target.closest("textarea");
      if (ta && ta.scrollHeight > ta.clientHeight) return;
      if (!body) { e.preventDefault(); return; }
      const atTop = body.scrollTop <= 0;
      const atEnd = body.scrollTop + body.clientHeight >= body.scrollHeight - 1;
      if ((dy > 0 && atTop) || (dy < 0 && atEnd)) e.preventDefault();
    };
    scrim.addEventListener("touchstart", ts, { passive: true });
    scrim.addEventListener("touchmove", tm, { passive: false });
    return () => { scrim.removeEventListener("touchstart", ts); scrim.removeEventListener("touchmove", tm); };
  }, []);
  // When the keyboard is up, iOS shrinks only the *visible* part of the screen and shoves the page up to
  // make room, which pushed the sheet's header off the top. Pin the sheet's backdrop to exactly the
  // visible area above the keyboard instead, so the whole sheet fits and nothing needs to move.
  useEffect(() => {
    const vv = window.visualViewport, scrim = scrimRef.current;
    if (!vv || !scrim) return;
    const fit = () => {
      const full = document.documentElement.clientHeight || window.innerHeight;
      const kb = full - vv.height > 80;
      scrim.classList.toggle("kb", kb);
      if (kb) {
        scrim.style.top = vv.offsetTop + "px";
        scrim.style.height = vv.height + "px";
        scrim.style.bottom = "auto";
        scrim.style.setProperty("--vvh", vv.height + "px");
      } else {
        scrim.style.top = scrim.style.height = scrim.style.bottom = "";
        scrim.style.removeProperty("--vvh");
      }
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); };
  }, []);
  // Rendered at the top of the page, so a sheet opened from inside a film page still covers the tab bar.
  return createPortal(
    <div ref={scrimRef} className={"scrim" + (leaving ? " leaving" : "")} onClick={close}>
      <div ref={sheetRef} className={"sheet" + (tall ? " tall" : "") + (leaving ? " leaving" : "")} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div className="grabber" />
          <div className="sheet-bar">
            <span>{left}</span>
            <h2>{title}</h2>
            <span style={{ justifySelf: "end" }}>{right || <button className="right" onClick={close}>Done</button>}</span>
          </div>
          {sub}
        </div>
        <div className="sheet-body">{children}</div>
        {foot && <div className="sheet-foot">{foot}</div>}
      </div>
    </div>,
    document.body
  );
}

// Freeze the page behind overlays, and remember exactly where you were so closing the overlay
// puts you back (iOS can lose the position on its own). Counted, so a sheet over a film page
// doesn't unlock the page underneath. No position:fixed on body: in the home-screen app that
// shifts fixed elements and leaves a gap under the tab bar.
let locks = 0, lockedY = 0;
// Leaving for somewhere else (another tab) — land at the top instead of the old spot.
const forgetScroll = () => { lockedY = 0; };
// True while a tab is restoring its remembered pages: they appear in place instead of sliding in.
let stillMount = false;
const setLockedY = (y) => { if (locks > 0) lockedY = y; };
// Each bottom tab remembers where you were (open pages, scroll, the Library's search and filters) for this long.
const TAB_MEMORY_MS = 20 * 60 * 1000;
const useBodyLock = (on) => useLayoutEffect(() => {
  if (!on) return;
  // The iOS keyboard can nudge the page while a field is focused; put it back when the field closes.
  const settle = () => setTimeout(() => { if (locks > 0 && Math.abs(window.scrollY - lockedY) > 1) window.scrollTo(0, lockedY); }, 60);
  document.addEventListener("focusout", settle);
  if (locks++ === 0) {
    lockedY = window.scrollY;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
  }
  return () => {
    document.removeEventListener("focusout", settle);
    if (--locks === 0) {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      window.scrollTo(0, lockedY);
    }
  };
}, [on]);

// iOS (notably iOS 26) sometimes leaves everything pinned to the bottom of the screen (tab bar, toasts,
// pages) stranded partway up after the keyboard closes, until something forces a re-layout. Self-heal:
// an invisible marker pinned to the bottom tells us where iOS thinks the bottom is; when that's above the
// real visible bottom, --drift pushes the pinned layer back down, and a 1px scroll nudge after typing
// asks iOS to fix its own layout.
function useViewportDrift() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const probe = document.createElement("div");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:fixed;left:0;bottom:0;width:1px;height:0;pointer-events:none;visibility:hidden";
    document.body.appendChild(probe);
    const root = document.documentElement;
    let raf = 0, cur = 0;
    const typing = () => { const a = document.activeElement; return !!a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.isContentEditable); };
    const measure = () => {
      raf = 0;
      let d = 0;
      if (!typing() && Math.abs((vv.scale || 1) - 1) < 0.01) {
        d = Math.round(vv.offsetTop + vv.height - probe.getBoundingClientRect().bottom);
        if (d < 3 || d > window.innerHeight) d = 0;
      }
      if (d !== cur) { cur = d; root.style.setProperty("--drift", d + "px"); }
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(measure); };
    const timers = [];
    const afterKeyboard = () => {
      setTimeout(() => {
        if (typing() || document.documentElement.style.overflow === "hidden") return kick();
        const y = window.scrollY;
        window.scrollTo(0, y + 1); window.scrollTo(0, y);
        kick();
      }, 120);
      timers.push(setTimeout(kick, 400), setTimeout(kick, 1000));
    };
    vv.addEventListener("resize", kick);
    vv.addEventListener("scroll", kick);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    document.addEventListener("focusout", afterKeyboard);
    document.addEventListener("visibilitychange", afterKeyboard);
    window.addEventListener("pageshow", afterKeyboard);
    window.addEventListener("orientationchange", afterKeyboard);
    measure();
    return () => {
      cancelAnimationFrame(raf); timers.forEach(clearTimeout); probe.remove();
      vv.removeEventListener("resize", kick); vv.removeEventListener("scroll", kick);
      window.removeEventListener("scroll", kick); window.removeEventListener("resize", kick);
      document.removeEventListener("focusout", afterKeyboard); document.removeEventListener("visibilitychange", afterKeyboard);
      window.removeEventListener("pageshow", afterKeyboard); window.removeEventListener("orientationchange", afterKeyboard);
    };
  }, []);
}

// Floating "back to top" once you're a couple of screens down.
function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > window.innerHeight * 1.5);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <button className={"to-top" + (show ? " on" : "")} aria-label="Back to top" aria-hidden={!show} tabIndex={show ? 0 : -1}
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
      <Icon d={I.up} size={15} sw={2.6} />Top
    </button>
  );
}

// ─── HOME ───────────────────────────────────────────────────────────────
function useHomeState() {
  const [home, setHome] = useStored("shelf-home", { date: todayISO(), seed: 0, pick: 0 });
  useEffect(() => {
    const check = () => { if (home.date !== todayISO()) setHome({ date: todayISO(), seed: 0, pick: 0 }); };
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [home.date, setHome]);
  return [home, setHome];
}

// Shuffle bag: picks come from films not shown recently, so Pick another works through the whole eligible pool
// before anything repeats (across days too). Seeded by date + n, so the day's pick stays put until you reroll.
function pickFrom(list, date, n, recent) {
  if (!list.length) return null;
  const seen = new Set(recent || []);
  const fresh = list.filter((f) => !seen.has(f.key));
  const last = recent && recent[recent.length - 1];
  // Whole pool shown: start a new round, but never hand back the film that was just on screen.
  const pool = fresh.length ? fresh : list.length > 1 ? list.filter((f) => f.key !== last) : list;
  return pool[Math.floor(rng(hashStr(date + ":pick") + n * 7919)() * pool.length)];
}
const RECENT_PICKS_MAX = 2000;

function usePullToRefresh(onRefresh, enabled) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const pullRef = useRef(0);
  const busy = useRef(false);
  useEffect(() => {
    if (!enabled) return;
    let startY = null, startX = 0, axis = null, pulling = false;
    const set = (v) => { pullRef.current = v; setPull(v); };
    const onStart = (e) => {
      if (busy.current || window.scrollY > 0 || document.body.style.overflow === "hidden") return;
      startY = e.touches[0].clientY; startX = e.touches[0].clientX; axis = null;
    };
    const onMove = (e) => {
      if (startY == null) return;
      // Lock the gesture's direction on its first few pixels: a sideways swipe through a shelf row
      // is never a pull, even if the finger drifts downward along the way.
      if (!axis) {
        const dx = Math.abs(e.touches[0].clientX - startX), dy = Math.abs(e.touches[0].clientY - startY);
        if (dx < 6 && dy < 6) return;
        axis = dx > dy ? "x" : "y";
        if (axis === "x") { startY = null; return; }
      }
      const d = e.touches[0].clientY - startY;
      if (d > 0 && window.scrollY <= 0) {
        pulling = true;
        set(Math.min(110, d * 0.5));
        if (e.cancelable) e.preventDefault();
      } else if (pulling) { pulling = false; set(0); }
    };
    const onEnd = () => {
      if (startY == null) return;
      startY = null;
      if (!pulling) return;
      pulling = false;
      if (pullRef.current >= 64) {
        busy.current = true; setRefreshing(true); set(56);
        setTimeout(() => { onRefresh(); busy.current = false; setRefreshing(false); set(0); }, 650);
      } else set(0);
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [onRefresh, enabled]);
  return { pull, refreshing, dragging: pull > 0 && !refreshing };
}

function Home({ films, defs, recipes, filters, home, setHome, onOpen, onSeeAll, onSearch, onScan, onFilters, active, deck = [], deckDays = 7, onDeckPin, onDeckRemove, onDeckPick, onDeckAll }) {
  const [lookId] = usePref("shelf-look", "archive");
  const look = lookOf(lookId);
  const eligible = useMemo(() => films.filter(filterTest(defs, filters)), [films, defs, filters]);
  // A film pinned for tonight from On deck takes the hero; otherwise it's the day's pick.
  const tonight = deck.find((x) => x.tonight);
  const [failedHero, setFailedHero] = useState(null);   // backdrop path that failed once; it gets one plain retry
  const [recent, setRecent] = useStored("shelf-pick-recent", []);   // film keys already shown as the pick, oldest first
  // The current pick is pinned by key so marking it seen doesn't reshuffle it; a new one is drawn when the day,
  // the reroll counter or the filters move it off the shelf.
  const held = home.key && eligible.find((f) => f.key === home.key);
  const daily = held || pickFrom(eligible, home.date, home.pick, recent);
  const pick = tonight ? tonight.f : daily;
  const heroRetry = pick && failedHero === pick.backdrop ? 1 : 0;
  const extra = home.more || 0;
  const [deal] = usePref("shelf-deal-count", 6);
  const [pins, setPins] = useStored("shelf-pinned-shelves", []);   // shelf ids that stay at the top of Today's shelves
  const shelves = useMemo(() => {
    const seed = hashStr(home.date) + home.seed * 104729;
    return dealShelves(recipes, seed, deal + extra * 3, pins);
  }, [recipes, home.date, home.seed, extra, deal, pins]);
  const dealt = shelves.filter((s) => !s.pinned).length;
  const canDealMore = dealt === deal + extra * 3 && recipes.length > shelves.length;
  // Pinning moves a shelf to the top of the list. Keep the page where it was instead of letting the view follow the shelf up.
  const pinY = useRef(null);
  const togglePin = (id) => { pinY.current = window.scrollY; setPins((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); };
  useLayoutEffect(() => { if (pinY.current != null) { window.scrollTo(0, pinY.current); pinY.current = null; } }, [pins]);
  const labels = activeFilterLabels(defs, filters);
  const filterLabel = labels.length === 0 ? "Filters" : labels.length === 1 ? labels[0] : labels[0] + " +" + (labels.length - 1);

  // Remember what's been shown. When every eligible film has had its turn, start a fresh round (minus the current one).
  useEffect(() => {
    if (!daily) return;
    if (home.key !== daily.key) setHome((h) => ({ ...h, key: daily.key }));
    setRecent((r) => {
      if (r[r.length - 1] === daily.key) return r;
      const had = new Set(r);
      const done = eligible.every((f) => f.key === daily.key || had.has(f.key));
      // A finished round only forgets this pool's films, so a narrow filter doesn't wipe the rest of the history.
      const pool = done && new Set(eligible.map((f) => f.key));
      const next = [...r.filter((k) => k !== daily.key && !(pool && pool.has(k))), daily.key];
      return next.length > RECENT_PICKS_MAX ? next.slice(-RECENT_PICKS_MAX) : next;
    });
  }, [daily && daily.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Quietly fetch the hero art for the next few "Pick another" films, one at a time while the phone is idle,
  // so the banner and title are already there when you tap.
  const nextKey = !tonight && daily && eligible.length > 1 ? pickFrom(eligible, home.date, home.pick + 1, recent)?.key : null;
  useEffect(() => {
    if (!nextKey || !active) return;
    let stop = false, n = 1;
    const step = () => {
      if (stop || n > 5) return;
      const f = pickFrom(eligible, home.date, home.pick + n++, recent);
      if (f && f.key !== daily.key) warmHero(f);
      setTimeout(step, 700);
    };
    const cancel = whenIdle(step);
    return () => { stop = true; cancel(); };
  }, [nextKey, active]); // eslint-disable-line react-hooks/exhaustive-deps
  // Remember this hero so the next cold open can start downloading its art before the app has even booted (see index.html).
  useEffect(() => {
    if (!pick) return;
    try { localStorage.setItem("shelf-hero", JSON.stringify({ b: pick.backdrop || null, l: pick.logo ? logoPng(pick.logo) : null })); } catch {}
  }, [pick && pick.key, pick && pick.backdrop, pick && pick.logo]); // eslint-disable-line react-hooks/exhaustive-deps

  const another = () => {
    if (eligible.length < 2) return;
    setHome({ ...home, pick: home.pick + 1, key: null });
  };
  const refresh = useCallback(() => {
    setHome((h) => ({ ...h, seed: h.seed + 1, more: 0 }));
  }, [setHome]);
  const { pull, refreshing, dragging } = usePullToRefresh(refresh, active);

  return (
    <>
      <div className="ptr" aria-live="polite" style={{ opacity: refreshing ? 1 : Math.min(1, pull / 64) }}>
        <div className={"ptr-ring" + (refreshing ? " spinning" : "")}>
          <span style={{ display: "grid", transform: `rotate(${pull >= 64 && !refreshing ? 180 : 0}deg)` }}><Icon d={I.arrow} size={15} sw={2.6} /></span>
        </div>
        <span>{refreshing ? "Dealing a fresh shelf" : pull >= 64 ? "Release to refresh" : pull > 0 ? "Pull to refresh" : ""}</span>
      </div>

      <div style={{ transform: `translateY(${pull}px)`, transition: dragging ? "none" : "transform 0.3s cubic-bezier(.2,.9,.3,1)" }}>
        <div className="hero">
          <div className="hero-bg">
            {pick && pick.backdrop && (
              <img key={pick.backdrop + heroRetry} style={{ objectPosition: "center " + pick.backdropPos }}
                {...(heroRetry
                  ? { src: img(pick.backdrop, "w780") + "?r=" + heroRetry }   // after a failure: one plain request under a new address, so nothing stale can answer it
                  : { src: img(pick.backdrop, "w780"), srcSet: heroSrcSet(pick.backdrop), sizes: HERO_SIZES, fetchPriority: "high", decoding: "async" })}
                onError={(e) => { logImgProblem(e.currentTarget.currentSrc || e.currentTarget.src, heroRetry ? "hero retry failed" : "hero"); if (!heroRetry) setFailedHero(pick.backdrop); }} alt="" />
            )}
          </div>
          <div className="hero-top">
            <span className="brand">{look === LOOKS.archive ? "The Shelf" : <>{look.brand[0]} <em>{look.brand[1]}</em></>}</span>
            <span style={{ display: "flex", gap: 10 }}>
              <button className="icon-btn glass" onClick={onScan} aria-label="Store mode: scan a barcode"><Icon d={I.scan} size={18} sw={2} /></button>
              <button className="icon-btn glass" onClick={onSearch} aria-label="Search the library"><Icon d={I.search} size={17} sw={2.2} /></button>
            </span>
          </div>
          <div className="hero-bottom">
            {tonight && <span className="caps-badge solid">Tonight</span>}
            {pick ? (
              <button className="hero-title" onClick={() => onOpen(pick)} aria-label={"Open " + pick.name}>
                <LogoTitle key={pick.key} film={pick} />
              </button>
            ) : (
              <span style={{ fontSize: 22, fontWeight: 700 }}>Nothing on the shelf fits every filter.</span>
            )}
            {pick && pick.rating != null && <span className="hero-stars">{stars(pick.rating)}</span>}
          </div>
        </div>

        <div style={{ padding: "6px 20px 0", display: "flex", flexDirection: "column", gap: 14 }}>
          {pick ? (
            <>
              <div className="pick-meta tnum">
                <span>{pick.year}</span>
                {pick.runtime && <span>{runtimeLabel(pick.runtime)}</span>}
                {pick.directors.length > 0 && <span>{peopleLabel(pick.directors)}</span>}
                {pick.rating != null && <span className="accent rating">{stars(pick.rating)}</span>}
              </div>
              <div className="btn-row">
                <button className="btn btn-primary" onClick={() => onOpen(pick)}>Details</button>
                {tonight
                  ? <button className="btn btn-outline" onClick={() => onDeckPin(tonight)}>Not tonight</button>
                  : <button className="btn btn-outline btn-another" onClick={another} disabled={eligible.length < 2}><span className="btn-ico"><Icon d={I.shuffle} size={16} sw={2.2} /></span>{look.another}</button>}
              </div>
            </>
          ) : (
            <div className="btn-row">
              <button className="btn btn-primary" onClick={onFilters}>Loosen filters</button>
              <button className="btn btn-outline" onClick={() => onFilters("reset")}>Reset all</button>
            </div>
          )}
          <div className="tonight-line">
            <span className="tnum">{eligible.length === 1 ? "1 film fits" : eligible.length + " films fit"}{labels.length ? "" : " tonight"}</span>
            <button className="filter-btn" onClick={onFilters}>{filterLabel}<Icon d={I.down} size={11} sw={2.8} /></button>
          </div>
        </div>


        <div className="deal-head">
          <span>Today's shelves</span>
          <button className="filter-btn" style={{ fontSize: 14 }} onClick={refresh}><Icon d={I.shuffle} size={15} sw={2.2} />Shuffle shelves</button>
        </div>
        {shelves.map((s) => (
          <section className={"shelf" + (s.pinned ? " pinned" : "")} key={s.id} aria-label={s.title}>
            <div className="shelf-head">
              <div>
                <h2>{s.title}</h2>
                <p>{`${s.films.length} ${s.kind === "person" ? "on your shelf" : "films"}`}</p>
              </div>
              <span className="shelf-links">
                <button className={"shelf-pin" + (s.pinned ? " on" : "")} onClick={() => togglePin(s.id)} aria-pressed={!!s.pinned}
                  aria-label={(s.pinned ? "Unpin " : "Pin ") + s.title + (s.pinned ? "" : " to Home")}><Icon d={I.pin} size={16} sw={2} /></button>
                <button className="link" onClick={(e) => onSeeAll(s, e.currentTarget)}>See all</button>
              </span>
            </div>
              <div className="shelf-row">
                {s.deal.map((f) => (
                  <button key={f.key} data-key={f.key} className="shelf-item" onPointerDown={() => preloadFilm(f)} onClick={(e) => onOpen(f, e)}>
                    <Poster path={f.posterPath} title={f.name} size="w185" />
                    <span>{s.sub(f)}</span>
                  </button>
                ))}
              </div>
          </section>
        ))}
        {canDealMore && (
          <div className="deal-more">
            <button className="btn btn-outline" onClick={() => setHome((h) => ({ ...h, more: (h.more || 0) + 1 }))}>
              <Icon d={I.plus} size={16} sw={2.4} />Deal three more
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function FilterSheet({ films, defs, filters, setFilters, onClose }) {
  const matching = films.filter(filterTest(defs, filters)).length;
  const groups = useMemo(() => defs.map(([key, label, opts]) => {
    const base = films.filter(filterTest(defs, filters, key === "feel" ? null : key)); // feel counts keep the feels already picked, since each pick narrows
    return { key, label, opts: opts.map(([o, l, test]) => ({ o, l, n: base.filter(test).length })) };
  }), [films, defs, filters]);
  // Feel takes several picks (films must have all of them); every other group takes one.
  const picks = (key) => [].concat(filters[key] && filters[key] !== "any" ? filters[key] : []);
  const isOn = (key, o) => picks(key).includes(o);
  const set = (key, o) => setFilters({ ...filters, [key]: key === "feel" ? (isOn(key, o) ? picks(key).filter((x) => x !== o) : [...picks(key), o]) : (filters[key] === o ? "any" : o) });
  // Long groups (People, Shelf) show their first dozen plus whatever's picked, with the rest one tap away.
  const [open, setOpen] = useState({});
  const CAP = 12;
  const shownGroups = groups.filter((g) => g.opts.length);
  return (
    <Sheet title="Tonight's filters" onClose={onClose} tall
      left={<button className="left" onClick={() => setFilters({})}>Reset</button>}
      sub={<nav className="fjump" aria-label="Jump to a section">
        {shownGroups.map((g) => {
          const n = picks(g.key).length;
          return (
            <button key={g.key} className={n ? "on" : ""} onClick={() => document.getElementById("tf-" + g.key)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              {g.label.split(" ")[0]}{n > 0 && <span className="tnum"> {n}</span>}
            </button>
          );
        })}
      </nav>}
      foot={<button className="btn btn-primary" onClick={onClose} disabled={!matching}>{matching ? `Pick from ${matching} films` : "Nothing matches yet"}</button>}>
      {shownGroups.map((g) => (
        <div key={g.key} id={"tf-" + g.key} className="tf-group">
          <div className="section-label">{g.label}</div>
          <div className="tag-row">
            {g.opts.filter((x, i) => open[g.key] || i < CAP || isOn(g.key, x.o)).map(({ o, l, n }) => {
              const on = isOn(g.key, o);
              return (
                <button key={o} className={"chip tnum" + (on ? " on" : "") + (!on && n === 0 ? " dim" : "")} aria-pressed={on} onClick={() => set(g.key, o)}>
                  {l} · {n}
                </button>
              );
            })}
            {g.opts.length > CAP && (
              <button className="chip chip-more" onClick={() => setOpen({ ...open, [g.key]: !open[g.key] })} aria-expanded={!!open[g.key]}>
                {open[g.key] ? "Fewer" : `All ${g.opts.length}`}
              </button>
            )}
          </div>
        </div>
      ))}
    </Sheet>
  );
}

// ─── LIBRARY ────────────────────────────────────────────────────────────
// One filter model: OR within a group (except Feel, which is AND), AND across groups. The chip row only shows shortcuts into it.
const byCount = (lists) => {
  const m = new Map();
  lists.forEach((l) => [...new Set(l)].forEach((v) => m.set(v, (m.get(v) || 0) + 1)));
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((x) => x[0]);
};
const GENRE_NAMES = { "Science Fiction": "Sci-fi" };
// Groups that get long show their biggest few, with an "All N" to open the rest.
const GROUP_CAP = { label: 10, genre: 12, theme: 10, feel: 8, season: 8, country: 8, director: 10 };
let regionNames = null;
const countryName = (code) => {
  if (code === "US") return "US";
  if (code === "GB") return "UK";
  try { regionNames ||= new Intl.DisplayNames(["en"], { type: "region" }); return regionNames.of(code) || code; } catch { return code; }
};
const libGroups = (films, customTags, hiddenTags = [], feels = feelList(), seasons = seasonList()) => {
  const has = (fn) => (f) => f.copies.some(fn);
  const formats = FORMATS.filter((x) => films.some(has((c) => c.format === x)));
  const pkgs = PACKAGES.filter((x) => x !== "Standard" && films.some(has((c) => pkgsOf(c).includes(x))));
  const labels = byCount(films.map((f) => f.copies.map((c) => c.label).filter(Boolean)));
  const atLeast = (n, lists) => { const all = byCount(lists); return all.filter((v) => lists.filter((l) => l.includes(v)).length >= n); };
  const decades = [...new Set(films.map((f) => Math.floor(f.yearNum / 10) * 10).filter(Boolean))].sort((a, b) => b - a);
  const genres = atLeast(2, films.map((f) => f.genres));
  const countries = atLeast(2, films.map((f) => f.countries));
  const directors = atLeast(2, films.map((f) => f.directors));
  return [
    ["format", "Format", [
      ...formats.map((x) => [x, x, has((c) => c.format === x)]),
      ...(films.some((f) => f.digital) ? [["digital", "Digital", (f) => !!f.digital]] : []),
      ...(films.some((f) => f.unredeemed) ? [["unredeemed", "Unredeemed code", (f) => f.unredeemed]] : []),
      ["none", "Not filled in", (f) => !f.copies.some((c) => c.format) && !f.digital],
    ]],
    ["package", "Packaging", pkgs.map((x) => [x, x, has((c) => pkgsOf(c).includes(x))])],
    ["label", "Distributor", labels.map((x) => [x, x, has((c) => c.label === x)])],
    ["decade", "Decade", decades.map((d) => [String(d), d + "s", (f) => f.yearNum >= d && f.yearNum < d + 10])],
    ["genre", "Genre", genres.map((g) => [g, GENRE_NAMES[g] || g, (f) => f.genres.includes(g)])],
    ["theme", "Theme", THEMES.map(([k, l]) => [k, l, (f) => f.themes.includes(k), films.filter((f) => f.themes.includes(k)).length]).filter((o) => o[3] > 0).sort((a, b) => b[3] - a[3]).map(([k, l, t]) => [k, l, t])],
    ["feel", "Feel", feelOptions(feels, (t) => films.some(t))],
    ["season", "Season", seasonOptions(seasons, (t) => films.some(t))],
    ["country", "Country & language", [
      ...countries.map((c) => [c, countryName(c), (f) => f.countries.includes(c)]),
      ["foreign", "Not in English", (f) => f.lang && f.lang !== "en"],
    ]],
    ["director", "Director", directors.map((d) => [d, d, (f) => f.directors.includes(d)])],
    ["shelf", "Collection", [
      ["recent", "Recently added", (f) => f.recentRank <= 30],
      ["special", "Special editions", (f) => f.special],
      ["multi", "More than one copy", (f) => f.copies.length > 1],
      ["added", "Added in the app", (f) => !!f.userAdded],
      ...(hiddenTags.includes("sell") ? [] : [["sell", "Marked to sell", (f) => f.tags.includes("sell")]]),
    ]],
    ["watch", "Watching", [
      ["five", "5 stars", (f) => f.rating === 5],
      ["four", "4 stars and up", (f) => (f.rating ?? 0) >= 4],
      ["never", "Never logged", (f) => !f.lastWatched],
      ["dusty", "Not seen in 2+ years", (f) => f.lastWatched && yearsSince(f.lastWatched) > 2],
    ]],
    ["length", "Runtime", [
      ["u100", "Under 100 min", (f) => f.runtime && f.runtime < 100],
      ["u120", "Under 2 hours", (f) => f.runtime && f.runtime < 120],
      ["epic", "2½ hours+", (f) => f.runtime >= 150],
    ]],
  ].filter((g) => g[2].length);
};
// Selected options that still exist (a deleted tag or label quietly drops out).
const activeOpts = (groups, sel) => groups.map(([g, name, opts]) => [g, name, opts.filter((o) => (sel[g] || []).includes(o[0]))]).filter((x) => x[2].length);
// Feel is the one group that narrows: pick Dialogue and Dread and you get films with both. Every other group widens (any of).
const selTest = (active, skip) => (f) => active.every(([g, , opts]) => g === skip || (g === "feel" ? opts.every((o) => o[2](f)) : opts.some((o) => o[2](f))));

// ─── POSTER COLOR ───────────────────────────────────────────────────────
// Sorting by color needs each poster's dominant hue. Read once per poster from a 92px thumbnail and
// remembered per poster path (a new custom poster gets read again). Stored as [hue, colorfulness, lightness].
// Most posters are black with a splash of color, so the hue comes only from genuinely colored pixels, and
// mostly from how much of the poster a color covers: a red cape on a big blue poster is still a blue poster.
// Posters with too little color count as black-and-white. (v2: area-weighted; v1 let small vivid accents win.)
const COLOR_KEY = "shelf-colors-v2";
store.set("shelf-colors", ""); // the v1 readings, no longer used
const posterColors = readJSON(COLOR_KEY, {});
// Saved as it goes (every couple dozen posters), so leaving the app mid-read loses almost nothing.
const saveColors = () => store.set(COLOR_KEY, JSON.stringify(posterColors));
const loadImg = (src) => new Promise((ok, fail) => {
  const im = new Image();
  im.crossOrigin = "anonymous";
  im.onload = () => ok(im); im.onerror = fail;
  im.src = src;
});
let tmdbCors = null; // does TMDB let us read pixels directly? Learned on the first poster, then the proxy if not
function readColor(im) {
  const W = 24, H = 36;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  cx.drawImage(im, 0, 0, W, H);
  const d = cx.getImageData(0, 0, W, H).data; // throws if the image isn't readable
  const w = new Float64Array(36), cs = new Float64Array(36), sn = new Float64Array(36);
  let light = 0, vivid = 0;
  const n = W * H;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), ch = mx - mn;
    light += (mx + mn) / 2;
    if (ch < 0.12 || mx < 0.15) continue;
    let h = mx === r ? ((g - b) / ch) % 6 : mx === g ? (b - r) / ch + 2 : (r - g) / ch + 4;
    h = (h * 60 + 360) % 360;
    // Weight leans on area: sqrt keeps vivid pixels ahead of dull ones without letting a small accent win.
    const bin = Math.floor(h / 10) % 36, rad = (h * Math.PI) / 180, wt = Math.sqrt(ch);
    w[bin] += wt; cs[bin] += wt * Math.cos(rad); sn[bin] += wt * Math.sin(rad);
    vivid += ch;
  }
  let peak = 0, best = -1;
  for (let i = 0; i < 36; i++) { const s = w[(i + 35) % 36] + w[i] + w[(i + 1) % 36]; if (s > best) { best = s; peak = i; } }
  const near = [(peak + 35) % 36, peak, (peak + 1) % 36];
  const hue = (Math.atan2(near.reduce((a, i) => a + sn[i], 0), near.reduce((a, i) => a + cs[i], 0)) * 180) / Math.PI;
  return [Math.round((hue + 360) % 360), Math.round((vivid / n) * 100), Math.round((light / n) * 100)];
}
// Home and the Library can both be reading at once; share one read per poster.
const colorReads = new Map();
const posterColor = (path) => {
  if (!colorReads.has(path)) colorReads.set(path, readPosterColor(path).finally(() => colorReads.delete(path)));
  return colorReads.get(path);
};
async function readPosterColor(path) {
  if (!path) return null;
  const direct = img(path, "w92"), proxied = "/api/img?p=" + encodeURIComponent(path);
  const attempt = async (src) => readColor(await loadImg(src));
  if (tmdbCors !== false) {
    try { const c = await attempt(direct); tmdbCors = true; return c; } catch { if (tmdbCors === null) tmdbCors = false; }
  }
  try { return await attempt(proxied); } catch { return null; }
}
// Reads any posters that haven't been read yet while `on`, six at a time, and re-sorts as results arrive.
function usePosterColors(films, on) {
  const [, bump] = useState(0);
  const [progress, setProgress] = useState(null);
  useEffect(() => {
    if (!on) return;
    const todo = [...new Set(films.map((f) => f.posterPath).filter((p) => p && !(p in posterColors)))];
    if (!todo.length) return;
    let dead = false, done = 0;
    setProgress({ done: 0, of: todo.length });
    const worker = async () => {
      while (todo.length && !dead) {
        const p = todo.shift();
        const c = await posterColor(p);
        if (dead) return;
        posterColors[p] = c; // null = couldn't read; it sorts last and isn't retried every time
        done++;
        if (done % 24 === 0) { saveColors(); bump((x) => x + 1); setProgress({ done, of: done + todo.length }); }
      }
    };
    Promise.all(Array.from({ length: 6 }, worker)).then(() => { if (!dead) { saveColors(); bump((x) => x + 1); setProgress(null); } });
    return () => { dead = true; saveColors(); };
  }, [on, films]);
  return progress;
}
// Rainbow order, which is also warm to cool: reds (starting from the deep pinks) through orange, yellow,
// green, blue, violet, pink. The wheel is cut into 15 bands; inside a band posters run by brightness,
// alternating dark→light and light→dark, so each band hands off to the next at a similar brightness
// instead of strobing. The last band ends light, right where the black-and-white posters begin
// (light to dark). Anything without a readable poster goes last.
const HUE_START = 345, NEUTRAL = 5, BAND = 24;
const colorRank = (f) => {
  const c = posterColors[f.posterPath];
  if (!c) return 20000;
  if (c[1] < NEUTRAL) return 10000 + (100 - c[2]);
  const rot = (c[0] - HUE_START + 360) % 360, band = Math.floor(rot / BAND);
  return band * 200 + (band % 2 ? 100 - c[2] : c[2]) + (rot % BAND) / 100;
};
const byColor = (dir) => (a, b) => {
  const x = colorRank(a), y = colorRank(b);
  const xs = x >= 10000, ys = y >= 10000;
  if (xs !== ys) return xs ? 1 : -1; // colored posters first either way
  return (xs ? x - y : dir * (x - y)) || a.sortKey.localeCompare(b.sortKey);
};

// Fade watched: posters dim by how recently you've watched them, so what's due a watch stands out.
// "recent" (the default) is a gradient: last month nearly gone, two years+ or never at full strength.
// "ever" and "year" are the blunt Letterboxd-style versions. The eye button in the Library flips it on/off.
const FADE_MODES = [["off", "Off"], ["recent", "By how recently"], ["ever", "Watched ever"], ["year", "Watched this year"]];
const FADE_DUE = { recent: "due", ever: "unseen", year: "to go" };
function useFade() {
  const [fade, setFade] = usePref("shelf-fade", "off");
  const [lastMode, setLastMode] = usePref("shelf-fade-mode", "recent");
  const yr = String(thisYear());
  // Returns how visible a poster should be (null = full strength, not faded).
  const level = fade === "ever" ? (f) => (f.lastWatched ? 0.26 : null)
    : fade === "year" ? (f) => (f.views.some((v) => v.startsWith(yr)) || (f.lastWatched || "").startsWith(yr) ? 0.26 : null)
    : fade === "recent" ? (f) => {
      if (!f.lastWatched) return null;
      const d = dayDiff(f.lastWatched);
      return d <= 30 ? 0.18 : d <= 90 ? 0.3 : d <= 180 ? 0.45 : d <= 365 ? 0.65 : d <= 730 ? 0.85 : null;
    }
    : null;
  const toggle = () => (fade === "off" ? setFade(lastMode) : setFade("off"));
  const choose = (m) => { setFade(m); if (m !== "off") setLastMode(m); };
  return { fade, seen: level, due: FADE_DUE[fade], toggle, choose };
}
const fadeProps = (seen, f) => { const v = seen && seen(f); return v == null || v === false ? {} : { className: "seen", style: { "--fade": v } }; };

const SORTS = {
  az: ["Title A–Z", (a, b) => a.sortKey.localeCompare(b.sortKey)],
  newest: ["Newest", (a, b) => b.yearNum - a.yearNum || a.sortKey.localeCompare(b.sortKey)],
  oldest: ["Oldest", (a, b) => a.yearNum - b.yearNum || a.sortKey.localeCompare(b.sortKey)],
  rating: ["Top rated", (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || a.sortKey.localeCompare(b.sortKey)],
  recent: ["Recently added", (a, b) => b.recency - a.recency],
  long: ["Longest runtime", (a, b) => (b.runtime || 0) - (a.runtime || 0)],
  // Watch order: most recent first (never-watched last), or the reverse for what's gone longest without a watch.
  watched: ["Recently watched", (a, b) => (b.lastWatched || "").localeCompare(a.lastWatched || "") || a.sortKey.localeCompare(b.sortKey), "Recent watches"],
  overdue: ["Longest since watched", (a, b) => (a.lastWatched ? 1 : 0) - (b.lastWatched ? 1 : 0) || (a.lastWatched || "").localeCompare(b.lastWatched || "") || a.sortKey.localeCompare(b.sortKey), "Longest since"],
  color: ["Color: warm to cool", byColor(1), "Warm to cool"],
  colorcool: ["Color: cool to warm", byColor(-1), "Cool to warm"],
};
const isColorSort = (k) => k === "color" || k === "colorcool";

function Library({ films: allFilms, customTags, feels, seasons, extra, setExtra, onOpen, onAdd, searchFocus, onFocused, reset }) {
  // Preferences: digital-only films and films tagged Sell can stay out of the Library unless you go looking.
  const [countDigital] = usePref("shelf-count-digital", false);
  const [hideSell] = usePref("shelf-hide-sell", false);
  const [sel, setSel] = useState({});
  const wantsDigital = (sel.format || []).includes("digital");
  const wantsSell = (sel.shelf || []).includes("sell");
  const films = useMemo(() => allFilms.filter((f) => (countDigital || wantsDigital || !f.digitalOnly) && (!hideSell || wantsSell || !f.tags.includes("sell"))),
    [allFilms, countDigital, wantsDigital, hideSell, wantsSell]);
  const [hiddenTagsPref] = usePref("shelf-hidden-tags", "");
  const groups = useMemo(() => libGroups(allFilms, customTags, hiddenTagsPref.split(",").filter(Boolean), feels, seasons), [allFilms, customTags, hiddenTagsPref, feels, seasons]);
  const active = useMemo(() => activeOpts(groups, sel), [groups, sel]);
  const nActive = active.reduce((n, g) => n + g[2].length, 0);
  const toggle = (g, k) => setSel((s) => {
    const cur = s[g] || [];
    return { ...s, [g]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k] };
  });
  const isOn = (g, k) => (sel[g] || []).includes(k);
  const [filtering, setFiltering] = useState(false);
  useBodyLock(filtering);
  const [q, setQ] = useState("");
  const byRecent = isOn("shelf", "recent");
  const [sortPref, setSort] = usePref("shelf-sort", "az");
  const sort = SORTS[sortPref] ? sortPref : "az";
  const [view, changeView] = usePref("shelf-libview", "wall");
  const [cols, setCols] = usePref("shelf-wallcols", 4);
  const changeCols = (n) => setCols(Math.max(2, Math.min(6, n)));
  const pinch = useRef(null);
  const onTouchStart = (e) => {
    if (e.touches.length === 2) pinch.current = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  };
  const onTouchMove = (e) => {
    if (pinch.current == null || e.touches.length !== 2) return;
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    if (d / pinch.current > 1.25) { changeCols(cols - 1); pinch.current = d; }
    else if (d / pinch.current < 0.8) { changeCols(cols + 1); pinch.current = d; }
  };
  const onTouchEnd = (e) => { if (e.touches.length < 2) pinch.current = null; };
  // The letter rail only appears once the header has scrolled away, so it never sits on the controls.
  const listTop = useRef(null);
  const [railOn, setRailOn] = useState(false);
  useEffect(() => {
    const el = listTop.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setRailOn(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const inputRef = useRef(null);
  useEffect(() => { if (searchFocus) { inputRef.current?.focus(); onFocused(); } }, [searchFocus]);
  // Library tab tapped while open: back to the untouched Library.
  useEffect(() => { if (reset) { setQ(""); setSel({}); setFiltering(false); inputRef.current?.blur(); } }, [reset]);

  const colorProgress = usePosterColors(films, isColorSort(sort) && !byRecent);
  const { seen, due, toggle: toggleFade } = useFade();
  const query = q.trim().toLowerCase();
  const list = useMemo(() => {
    const test = selTest(active);
    return films
      .filter((f) => test(f) && (!extra || extra.test(f)))
      .filter((f) => !query || f.name.toLowerCase().includes(query) || f.year === query
        || [...f.directors, ...f.cast, ...f.dop, ...f.music].some((n) => n.toLowerCase().includes(query)))
      .sort(SORTS[byRecent ? "recent" : sort][1]);
  }, [films, active, extra, query, sort, byRecent, colorProgress]);
  const grouped = sort === "az" && !byRecent;
  const letters = useMemo(() => {
    if (!grouped) return [{ letter: null, films: list }];
    const out = [];
    list.forEach((f) => {
      const g = out[out.length - 1];
      if (g && g.letter === f.letter) g.films.push(f); else out.push({ letter: f.letter, films: [f] });
    });
    return out;
  }, [list, grouped]);

  const jump = (letter) => document.getElementById("L-" + letter)?.scrollIntoView({ block: "start" });

  return (
    <>
      <div className="page">
        <div className="page-head">
          <h1>Library</h1>
          <div style={{ display: "flex", gap: 4 }}>
            <button className={"icon-btn fade-btn" + (seen ? " on" : "")} onClick={toggleFade} aria-pressed={!!seen}
              aria-label={seen ? "Stop fading watched films" : "Fade watched films"}>
              <Icon d={I.eye} size={22} sw={1.9} />
            </button>
            <button className="icon-btn" onClick={() => changeView(view === "wall" ? "list" : "wall")} aria-label={view === "wall" ? "Show as list" : "Show as poster wall"}>
              <Icon d={view === "wall" ? I.list : I.wall} size={22} sw={1.9} />
            </button>
            <button className="icon-btn" onClick={onAdd} aria-label="Add a film"><Icon d={I.plus} size={24} sw={2.2} /></button>
          </div>
        </div>
        <label className="search">
          <Icon d={I.search} size={16} sw={2.2} />
          <input ref={inputRef} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, year or anyone in the credits" aria-label="Search the library" />
          {q && <button onClick={() => setQ("")} aria-label="Clear search" style={{ color: "var(--label-2)", display: "grid" }}><Icon d={I.close} size={14} sw={2.4} /></button>}
        </label>
        {extra && (
          <div className="lib-filter">
            <button className="chip on chip-x" onClick={() => reflow(() => setExtra(null))} aria-label={"Remove filter " + extra.label}>
              <span className="extra-label">{extra.label}</span><Icon d={I.close} size={12} sw={2.6} />
            </button>
          </div>
        )}
        <div className="lib-bar">
          <button className={"chip chip-x filter-btn" + (nActive ? " active" : "")} onClick={() => setFiltering(true)} aria-label={nActive ? `Filter, ${nActive} on` : "Filter"}>
            <Icon d={I.sliders} size={15} sw={2} />Filter{nActive > 0 && <span className="count tnum">{nActive}</span>}
          </button>
          <span className="lib-count tnum">
            {colorProgress ? `Colors ${colorProgress.done}/${colorProgress.of}` : seen ? `${list.filter((f) => seen(f) == null).length} ${due}` : list.length === films.length ? `${list.length} films` : `${list.length} of ${films.length}`}
            {(nActive > 0 || extra) && <button className="link" onClick={() => reflow(() => { setSel({}); setExtra(null); })}>Clear</button>}
          </span>
          {view === "wall" && !(nActive > 0 || extra) && (
            <span className="density" role="group" aria-label="Poster size">
              {[["Large", 3], ["Medium", 4], ["Small", 5]].map(([l, n]) => (
                <button key={n} className={cols === n ? "on" : ""} aria-pressed={cols === n} onClick={() => changeCols(n)} aria-label={l + " posters"}>
                  <i style={{ width: 4 + (6 - n) * 2, height: 6 + (6 - n) * 3 }} />
                </button>
              ))}
            </span>
          )}
          <label className="sort">
            {(([l, , short]) => short || l)(SORTS[byRecent ? "recent" : sort])}<Icon d={I.down} size={12} sw={2.6} />
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">
              {Object.entries(SORTS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div ref={listTop} aria-hidden="true" style={{ height: 1, marginTop: 7 }} />
      <div>
        {list.length === 0 && (
          <div className="empty">
            No films match{query ? ` "${q.trim()}"` : ""}.
            <div style={{ marginTop: 12, display: "flex", gap: 18, justifyContent: "center" }}>
              {(q || nActive > 0 || extra) && <button className="link" onClick={() => reflow(() => { setQ(""); setSel({}); setExtra(null); })}>Clear filters</button>}
              <button className="link" onClick={onAdd}>Add a film</button>
            </div>
          </div>
        )}
        {view === "wall" && list.length > 0 && (
          <div className="wall" style={{ "--cols": cols }} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}>
            {letters.flatMap((g) => g.films.map((f, i) => (
              <button key={f.key} data-key={f.key} {...fadeProps(seen, f)} id={grouped && i === 0 ? "L-" + g.letter : undefined} onPointerDown={() => preloadFilm(f)} onClick={(e) => onOpen(f, e)} aria-label={`${f.name} (${f.year})`}>
                <Poster path={f.posterPath} title={f.name} size={cols >= 5 ? "w185" : "w342"} />
              </button>
            )))}
          </div>
        )}
        {view === "list" && letters.map((g) => (
          <div key={g.letter || "all"}>
            {g.letter && <div className="letter" id={"L-" + g.letter}>{g.letter}</div>}
            {g.films.map((f) => (
              <button key={f.key} data-key={f.key} className={"film-row" + (seen && seen(f) != null ? " seen" : "")} style={seen && seen(f) != null ? { "--fade": Math.max(0.35, seen(f)) } : undefined} onPointerDown={() => preloadFilm(f)} onClick={(e) => onOpen(f, e)}>
                <Poster path={f.posterPath} title={f.name} size="w92" className="thumb" />
                <span className="body">
                  <span className="title">{f.name}</span>
                  <span className="meta tnum">
                    <span>{f.year}</span>
                    {f.directors[0] && <span className="who">{f.directors[0]}</span>}
                    {f.rating != null && <span className="accent rating">{stars(f.rating)}</span>}
                    {f.badges.slice(0, 1).map((b) => <span key={b} className="badge">{b}</span>)}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>

      {filtering && (
        <LibraryFilter films={extra ? allFilms.filter(extra.test) : allFilms} groups={groups} sel={sel} active={active}
          onToggle={toggle} onReset={() => setSel({})} onClose={() => setFiltering(false)} />
      )}

      {grouped && list.length > 40 && (
        <nav className={"rail" + (railOn ? " on" : "")} aria-label="Jump to letter" aria-hidden={!railOn}>
          {letters.map((g) => <button key={g.letter} onClick={() => jump(g.letter)} aria-label={"Jump to " + g.letter}>{g.letter}</button>)}
        </nav>
      )}
    </>
  );
}

// Everything you can narrow the Library by, in one sheet. Counts are live: each one says
// how many films you'd see if you tapped it, given everything else that's on.
function LibraryFilter({ films, groups, sel, active, onToggle, onReset, onClose }) {
  const [more, setMore] = useState({});
  const shown = films.filter(selTest(active)).length;
  const counts = useMemo(() => Object.fromEntries(groups.map(([g, , opts]) => {
    const base = films.filter(selTest(active, g === "feel" ? null : g)); // feel counts include the feels already picked, since each pick narrows
    return [g, Object.fromEntries(opts.map(([k, , t]) => [k, base.filter(t).length]))];
  })), [films, groups, active]);
  const on = (g, k) => (sel[g] || []).includes(k);
  const jumpNav = (
    <nav className="fjump" aria-label="Jump to a section">
        {groups.map(([g, name]) => {
          const n = (sel[g] || []).filter((k) => groups.find((x) => x[0] === g)[2].some((o) => o[0] === k)).length;
          return (
            <button key={g} className={n ? "on" : ""} onClick={() => document.getElementById("fg-" + g)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              {name.split(" ")[0]}{n > 0 && <span className="tnum"> {n}</span>}
            </button>
          );
        })}
    </nav>
  );
  return (
    <Sheet title="Filter" onClose={onClose} tall
      left={active.length ? <button className="left" onClick={onReset}>Reset</button> : null}
      sub={jumpNav}
      foot={<button className="btn btn-primary" onClick={onClose}>{shown ? `Show ${shown} film${shown === 1 ? "" : "s"}` : "No films match"}</button>}>
      {groups.map(([g, name, opts]) => {
        const cap = more[g] ? Infinity : GROUP_CAP[g] || Infinity;
        const visible = opts.filter((o, i) => i < cap || on(g, o[0]));
        const picked = (sel[g] || []).filter((k) => opts.some((o) => o[0] === k)).length;
        return (
          <section key={g} id={"fg-" + g} className="fgroup">
            <div className="fgroup-head">
              <h3>{name}</h3>
              {picked > 1 && <span className="muted">Any of {picked}</span>}
            </div>
            <div className="fchips">
              {visible.map(([k, l]) => {
                const n = counts[g][k];
                return (
                  <button key={k} className={"chip fchip" + (on(g, k) ? " on" : "")} aria-pressed={on(g, k)} disabled={!n && !on(g, k)} onClick={() => onToggle(g, k)}>
                    {l}<span className="n tnum">{n}</span>
                  </button>
                );
              })}
              {opts.length > visible.length && <button className="chip fchip more" onClick={() => setMore((m) => ({ ...m, [g]: true }))}>All {opts.length}</button>}
            </div>
          </section>
        );
      })}
    </Sheet>
  );
}

// ─── DIRECTOR ───────────────────────────────────────────────────────────
// Photo, dates and a short bio from TMDB (looked up once per person, then kept on the device),
// plus what your own shelf says about them.
const peopleCache = readJSON("shelf-people", {});
const PEOPLE_V = 2; // bump to refetch cached people (v2 added their filmography)
function useDirector(film) {
  const name = film.directors[0];
  const [info, setInfo] = useState(() => peopleCache[name] || null);
  useEffect(() => {
    setInfo(peopleCache[name] || null);
    if (peopleCache[name]?.v === PEOPLE_V || !film.tmdb || film.tmdbType === "tv") return;
    let dead = false;
    (async () => {
      try {
        const m = await tmdb(`/movie/${film.tmdb}`, { append_to_response: "credits" });
        const crew = (m.credits?.crew || []).find((c) => c.job === "Director" && c.name === name) || (m.credits?.crew || []).find((c) => c.job === "Director");
        if (!crew) return;
        const p = await tmdb(`/person/${crew.id}`, { append_to_response: "movie_credits" });
        // Everything they directed that's actually out, skipping the obscure shorts and student films.
        const today = todayISO(), ids = new Set();
        const films = (p.movie_credits?.crew || [])
          .filter((c) => c.job === "Director" && c.release_date && c.release_date <= today && (c.vote_count || 0) >= 20 && !ids.has(c.id) && ids.add(c.id))
          .map((c) => ({ id: c.id, title: c.title, year: c.release_date.slice(0, 4), poster: c.poster_path || null }));
        const out = { v: PEOPLE_V, id: crew.id, photo: p.profile_path || crew.profile_path || null, born: p.birthday || null, died: p.deathday || null, place: p.place_of_birth || null, bio: (p.biography || "").trim(), films };
        peopleCache[name] = out;
        store.set("shelf-people", JSON.stringify(peopleCache));
        if (!dead) setInfo(out);
      } catch {}
    })();
    return () => { dead = true; };
  }, [name, film.tmdb]);
  return info;
}

function DirectorCard({ film, films, onOpen, onPerson, onPeek, wanted }) {
  const name = film.directors[0];
  const info = useDirector(film);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [film.key]);
  const theirs = films.filter((f) => f.directors.includes(name));
  // Their whole filmography in order: what you own, plus everything else greyed out.
  const strip = useMemo(() => {
    const owned = new Set(theirs.map((f) => Number(f.tmdb)).filter(Boolean));
    const missing = (info?.films || []).filter((m) => !owned.has(m.id))
      .map((m) => ({ key: "tmdb:" + m.id, tmdb: m.id, missing: true, name: m.title, year: m.year, yearNum: +m.year, posterPath: m.poster, sortKey: m.title.toLowerCase() }));
    return [...theirs, ...missing].sort((a, b) => a.yearNum - b.yearNum || a.sortKey.localeCompare(b.sortKey));
  }, [films, name, info]);
  const year = (d) => (d ? d.slice(0, 4) : null);
  const dates = info?.born ? (info.died ? `${year(info.born)}–${year(info.died)}` : `Born ${year(info.born)}`) : null;
  const place = info?.place ? info.place.split(",").map((x) => x.trim()).slice(0, 2).join(", ") : null;
  const [photoFailed, setPhotoFailed] = useState(false);
  const bio = info?.bio || "";
  // The strip opens with this film in view, so you see where it sits in their career.
  const row = useRef(null);
  useLayoutEffect(() => {
    const r = row.current, cur = r?.querySelector(".here");
    if (r && cur) r.scrollLeft = Math.max(0, cur.offsetLeft - r.clientWidth / 2 + cur.clientWidth / 2);
  }, [film.key, strip.length]);
  return (
    <section className="director">
      <div className="section-label caps">{film.directors.length > 1 ? "Directors" : "Director"}</div>
      <button className="dir-head" onClick={() => onPerson(name)} aria-label={`${name}: everything on your shelf`}>
        <span className="director-photo">
          {info?.photo && !photoFailed ? <img src={img(info.photo, "w185")} alt="" onError={() => setPhotoFailed(true)} /> : <span>{name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}
        </span>
        <span className="dir-name">
          <strong>{peopleLabel(film.directors)}</strong>
          {(dates || place) && <span className="muted">{[dates, place].filter(Boolean).join(" · ")}</span>}
        </span>
        <Icon d={I.chev} size={16} sw={2.4} />
      </button>
      {bio && (
        <p className={"director-bio" + (open ? " open" : "")} onClick={() => setOpen(!open)}>{bio}</p>
      )}
      {strip.length > 1 && (
        <>
          <div className="dir-sub">
            <span className="section-label caps">Filmography</span>
            <span className="muted tnum">{theirs.length} of {strip.length} on your shelf</span>
          </div>
          <div className="shelf-row dir-films" ref={row}>
            {strip.map((f) => f.key === film.key ? (
              <div key={f.key} className="shelf-item here" aria-current="true">
                <Poster path={f.posterPath} title={f.name} size="w185" />
                <span>{f.year} · <em>This film</em></span>
              </div>
            ) : f.missing ? (
              <button key={f.key} className={"shelf-item missing" + (wanted.has((f.name + "|" + f.year).toLowerCase()) ? " wanted" : "")} onClick={() => onPeek(f)} aria-label={`${f.name} (${f.year}), not on your shelf`}>
                <Poster path={f.posterPath} title={f.name} size="w185" />
                {wanted.has((f.name + "|" + f.year).toLowerCase()) && <i className="want-dot" aria-label="On your wishlist"><Icon d={I.heart} size={12} sw={2.4} /></i>}
                <span>{f.year}</span>
              </button>
            ) : (
              <button key={f.key} data-key={f.key} className="shelf-item" onPointerDown={() => preloadFilm(f)} onClick={() => onOpen(f)}>
                <Poster path={f.posterPath} title={f.name} size="w185" />
                <span>{f.year}{f.rating != null ? " · " + stars(f.rating) : ""}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

// Swipe-back for anything pushed on the navigation stack (film pages, people, labels, shelves).
function useSwipeBack(ref, onBack) {
  // Swipe right anywhere on the page to go back, like iOS. The listeners are attached once and read
  // the latest onBack through a ref: re-attaching them on every render (a photo loading, a sync check)
  // could drop a swipe midway and leave the page stuck half off screen.
  const onBackRef = useRef(onBack); onBackRef.current = onBack;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let sx = 0, sy = 0, t0 = 0, mode = null, dx = 0, leaving = false, uEl = null;
    // The screen underneath (previous film page, or the tabs) slides back in step with your finger.
    const under = () => {
      const prev = el.previousElementSibling;
      return prev && prev.classList.contains("film-page") ? prev : document.querySelector(".under");
    };
    const set = (x, animate, done) => {
      const w = el.clientWidth || window.innerWidth;
      const t = animate ? "0.3s cubic-bezier(.2,.9,.3,1)" : "0s";
      el.style.transition = `transform ${t}`;
      el.style.transform = x ? `translateX(${x}px)` : "";
      // Remember what was underneath when the swipe began: once this page is gone it has no sibling to ask.
      const u = uEl || (uEl = under());
      if (!u) return;
      const dim = u.classList.contains("under") ? document.querySelector(".nav-dim") : null;
      const parts = [u, dim].filter(Boolean);
      if (done === "reset" || (x === 0 && !done)) {
        parts.forEach((p) => { p.style.transition = done === "reset" ? "" : `transform ${t}, filter ${t}, opacity ${t}`; p.style.transform = ""; p.style.filter = ""; p.style.opacity = ""; p.style.visibility = ""; });
        if (done === "reset") uEl = null;
        else setTimeout(() => parts.forEach((p) => { p.style.transition = ""; }), 320);
        return;
      }
      const k = Math.min(1, x / w);
      parts.forEach((p) => { p.style.transition = `transform ${t}, filter ${t}, opacity ${t}`; });
      u.style.transform = `translateX(${-28 * (1 - k)}%)`;
      u.style.visibility = "visible";
      if (dim) dim.style.opacity = String(1 - k);
      else u.style.filter = `brightness(${0.7 + 0.3 * k})`;
    };
    let tgt = null;
    const follow = (t) => {
      unfollow();
      tgt = t;
      tgt.addEventListener("touchmove", move, { passive: false });
      tgt.addEventListener("touchend", end);
      tgt.addEventListener("touchcancel", end);
    };
    const unfollow = () => {
      if (!tgt) return;
      tgt.removeEventListener("touchmove", move);
      tgt.removeEventListener("touchend", end);
      tgt.removeEventListener("touchcancel", end);
      tgt = null;
    };
    // Belt and braces: if a page is ever left parked to the side, the next touch anywhere puts it back.
    const rescue = (e) => {
      if (e.touches.length !== 1 || leaving || !el.style.transform) return;
      unfollow(); mode = null; set(0, true); // a new first finger means any earlier swipe is long over
    };
    const start = (e) => {
      if (e.touches.length !== 1 || e.target.closest(".shelf-row, input, textarea, select, .scrim")) { mode = "off"; return; }
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; t0 = Date.now(); mode = null; dx = 0;
      if (!leaving) uEl = null;
      // Follow the rest of this touch on the element it started on. iOS keeps sending a touch's events
      // to that element even if it's swapped out of the page mid-swipe (a poster or banner finishing
      // loading), and a removed element's events never reach the page, so the page used to get
      // stranded half off screen. Listening on the target itself always hears the end of the swipe.
      follow(e.target);
    };
    const move = (e) => {
      if (mode === "off" || mode === "v") return;
      const x = e.touches[0].clientX - sx, y = e.touches[0].clientY - sy;
      if (mode == null) {
        if (Math.abs(x) < 10 && Math.abs(y) < 10) return;
        mode = x > 0 && Math.abs(x) > Math.abs(y) * 1.4 ? "h" : "v";
        if (mode === "v") return;
      }
      dx = Math.max(0, x);
      if (e.cancelable) e.preventDefault();
      set(dx, false);
    };
    const end = () => {
      unfollow();
      if (mode !== "h") {
        mode = null;
        if (!leaving && el.style.transform) set(0, true); // never leave the page parked off to the side
        return;
      }
      mode = null;
      const w = el.clientWidth || window.innerWidth;
      const fast = dx / Math.max(1, Date.now() - t0) > 0.5 && dx > 40;
      if (dx > w * 0.33 || fast) {
        leaving = true;
        set(w, true, "finish");
        setTimeout(() => { el.style.transition = "none"; onBackRef.current({ swiped: true }); setTimeout(() => set(0, false, "reset"), 30); }, 260);
      } else set(0, true);
    };
    el.addEventListener("touchstart", start, { passive: true });
    document.addEventListener("touchstart", rescue, { passive: true, capture: true });
    return () => {
      unfollow();
      el.removeEventListener("touchstart", start);
      document.removeEventListener("touchstart", rescue, { capture: true });
    };
  }, []);
}

const stackClass = (nav, below, still, extra = "") =>
  "film-page" + extra + (nav === "leaving" ? " leaving" : "") + (below ? " below" : "") + (still ? " still" : "");

// A list pushed onto the stack: everything on the shelf by a person, on a label, or on a Home shelf.
// It slides in and swipes back exactly like a film page, so drilling Film → Director → Film → … always
// has a way back.
const ROLES = [["directors", "Directed"], ["dop", "Shot"], ["music", "Scored"], ["cast", "Acted in"]];
function ListPage({ nav = "in", below = false, entry, films, backLabel, onBack, onOpen }) {
  const ref = useRef(null);
  const [mountedBelow] = useState(below || stillMount);
  useSwipeBack(ref, onBack);
  const person = entry.kind === "person" ? entry.label : null;
  const [sort, setSort] = useState(entry.sort || (person ? "oldest" : "az"));
  const colorProgress = usePosterColors(films, isColorSort(sort));
  const { seen } = useFade();
  const list = useMemo(() => films.filter(entry.test).sort(SORTS[sort][1]), [films, entry, sort, colorProgress]);
  const roles = person ? ROLES.map(([k, l]) => [l, list.filter((f) => f[k].includes(person)).length]).filter(([, n]) => n) : [];
  const rated = list.filter((f) => f.rating != null);
  const avg = rated.length > 1 ? rated.reduce((n, f) => n + f.rating, 0) / rated.length : null;
  const photo = person ? peopleCache[person]?.photo : null;
  const [photoFailed, setPhotoFailed] = useState(false);
  const [cols] = useState(() => Math.max(3, Math.min(5, +store.get("shelf-wallcols") || 4)));
  return (
    <div className={stackClass(nav, below, mountedBelow, " list-page")} ref={ref} role="dialog" aria-label={entry.label} aria-hidden={below || undefined}>
      <div className="film-inner">
        <div className="list-bar">
          <button className="back" onClick={() => onBack()}><Icon d={I.back} size={20} sw={2.4} /><span>{backLabel}</span></button>
        </div>
        <div className="list-head">
          {person && (
            <span className="director-photo">
              {photo && !photoFailed ? <img src={img(photo, "w185")} alt="" onError={() => setPhotoFailed(true)} /> : <span>{person.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}
            </span>
          )}
          <div className="list-title">
            <h1>{entry.label}</h1>
            <span className="director-stats tnum">
              <span><b>{list.length}</b> on your shelf</span>
              {avg != null && <span><b>{avg.toFixed(1)}★</b> your average</span>}
            </span>
            {roles.length > 1 && <span className="muted tnum list-roles">{roles.map(([l, n]) => `${l} ${n}`).join(" · ")}</span>}
          </div>
        </div>
        <div className="lib-bar list-sort">
          <span className="lib-count tnum muted">{list.length === 1 ? "1 film" : list.length + " films"}</span>
          <label className="sort">
            {SORTS[sort][2] || SORTS[sort][0]}<Icon d={I.down} size={12} sw={2.6} />
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">
              {Object.entries(SORTS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        </div>
        {list.length === 0 ? <div className="empty">Nothing on the shelf here any more.</div> : (
          <div className="wall" style={{ "--cols": cols }}>
            {list.map((f) => (
              <button key={f.key} data-key={f.key} {...fadeProps(seen, f)} onPointerDown={() => preloadFilm(f)} onClick={() => onOpen(f)} aria-label={`${f.name} (${f.year})`}>
                <Poster path={f.posterPath} title={f.name} size={cols >= 5 ? "w185" : "w342"} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── YOU ────────────────────────────────────────────────────────────────
// A page pushed onto the stack with a back button and swipe-back: the You tab's rows open these.
function StackPage({ nav = "in", below = false, label, backLabel, onBack, children }) {
  const ref = useRef(null);
  const [mountedBelow] = useState(below || stillMount);
  useSwipeBack(ref, onBack);
  return (
    <div className={stackClass(nav, below, mountedBelow, " list-page")} ref={ref} role="dialog" aria-label={label} aria-hidden={below || undefined}>
      <div className="film-inner">
        <div className="list-bar">
          <button className="back" onClick={() => onBack()}><Icon d={I.back} size={20} sw={2.4} /><span>{backLabel}</span></button>
        </div>
        {children}
      </div>
    </div>
  );
}

const YouRow = ({ icon, label, value, dot, onClick, plain }) => (
  <button className="you-row" onClick={onClick}>
    <span className={"you-ic" + (plain ? " plain" : "")}><Icon d={icon} size={17} sw={2} /></span>
    <span className="you-rb">
      <span className="you-lbl">{label}</span>
      {value != null && <span className="you-val tnum">{dot && <i className={"you-dot " + dot} />}{value}</span>}
      <Icon d={I.chev} size={14} sw={2.6} />
    </span>
  </button>
);

function You({ films, watchLog = {}, want, programs, sync, onOpen, onPush, drafts = 0, reviewCount = 0, deck = [], deckDays = 7, onDeckPin, onDeckRemove, onDeckPick, onDeckAll, onDeckOrder }) {
  const yr = String(thisYear());
  // Same source as the Diary: your shelf's history plus every logged or Letterboxd-synced watch, owned or not.
  const watches = useMemo(() => allWatches(films, watchLog), [films, watchLog]);
  const watchedThisYear = useMemo(() => new Set(watches.filter((w) => w.date.startsWith(yr)).map((w) => w.title + "|" + w.year)).size, [watches, yr]);
  const rated = films.filter((f) => f.rating != null);
  const avg = rated.length ? rated.reduce((n, f) => n + f.rating, 0) / rated.length : null;
  const recent = useMemo(() => watches.slice(0, 4), [watches]);
  const art = useWatchArt(recent);   // posters for films that aren't on the shelf
  const open = want.filter((w) => !w.bought);
  const total = open.reduce((n, w) => n + (w.price || 0), 0);
  const st = sync.status;
  const syncVal = !sync.on ? "Off" : st.state === "error" ? "Not synced" : st.state === "syncing" ? "Syncing" : "Synced";
  const syncDot = !sync.on ? "off" : st.state === "error" ? "bad" : st.state === "syncing" ? "busy" : "ok";
  return (
    <div className="page you">
      <div className="page-head"><h1>You</h1></div>
      <div className="you-id">
        <span>
          <strong>Jack</strong>
          <a className="muted" href="https://letterboxd.com/j_ck/" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none" }}>@j_ck on Letterboxd</a>
        </span>
      </div>
      <div className="strip you-strip">
        <div><b>{films.length}</b><span>On the shelf</span></div>
        <div><b>{watchedThisYear}</b><span>Watched in {yr}</span></div>
        <div><b>{avg != null ? avg.toFixed(1) + "★" : "—"}</b><span>Your average</span></div>
      </div>
      <DeckShelf deck={deck} days={deckDays} onOpen={onOpen} onRemove={onDeckRemove} onPick={onDeckPick} onSeeAll={onDeckAll} onReorder={onDeckOrder} />
      {recent.length > 0 && (
        <section className="you-recent">
          <div className="dir-sub">
            <span className="section-label caps">Recently watched</span>
            <button className="link" style={{ fontSize: 15 }} onClick={() => onPush({ kind: "diary", label: "Diary" })}>Diary</button>
          </div>
          <div className="you-recent-row">
            {recent.map((w) => (
              <button key={w.id} className="you-recent-item" onPointerDown={() => w.film && preloadFilm(w.film)}
                onClick={() => (w.film ? onOpen(w.film) : onPush({ kind: "diary", label: "Diary" }))}
                aria-label={`${w.title}, watched ${fmtDate(w.date)}${w.film ? "" : ", not on your shelf"}`}>
                <Poster path={w.film ? w.film.posterPath : art[w.title + "|" + w.year]} title={w.title} size="w185" />
                <span className="tnum">{fmtDate(w.date).replace(/, \d{4}$/, "")}</span>
                {w.rating != null && <span className="accent stars-sm rating">{stars(w.rating)}</span>}
              </button>
            ))}
          </div>
        </section>
      )}
      <div className="you-group">
        <YouRow icon={I.heart} label="Wishlist" value={open.length ? `${open.length}${total ? " · " + usd(total) : ""}` : "Empty"} onClick={() => onPush({ kind: "wishlist", label: "Wishlist" })} />
        <YouRow icon={I.calendar} label="Diary" value={`${watchedThisYear} this year`} onClick={() => onPush({ kind: "diary", label: "Diary" })} />
        <YouRow icon={I.pen} label="Reviews" value={drafts ? `${drafts} draft${drafts === 1 ? "" : "s"}` : reviewCount ? `${reviewCount} posted` : "None yet"} onClick={() => onPush({ kind: "reviews", label: "Reviews" })} />
        <YouRow icon={I.doubles} label="Double features" value={programs.length ? `${programs.length} saved` : "None saved"} onClick={() => onPush({ kind: "doubles", label: "Double features", view: programs.length ? "saved" : "feed" })} />
        <YouRow icon={I.stats} label="Stats" onClick={() => onPush({ kind: "stats", label: "Stats" })} />
        <YouRow icon={I.star} label={thisYear() + " in review"} onClick={() => onPush({ kind: "wrapped", label: thisYear() + " in review" })} />
      </div>
      <div>
        <div className="section-label caps" style={{ padding: "0 4px 8px" }}>Settings</div>
        <div className="you-group">
          <YouRow plain icon={I.palette} label="Theme" value={lookOf(getPref("shelf-look", "archive")).name.replace(" (original)", "")} onClick={() => onPush({ kind: "themes", label: "Theme" })} />
          <YouRow plain icon={I.sliders} label="Preferences" onClick={() => onPush({ kind: "prefs", label: "Preferences" })} />
          <YouRow plain icon={I.sliders} label="Feels" onClick={() => onPush({ kind: "feels", label: "Feels" })} />
          <YouRow plain icon={I.sliders} label="Seasons" onClick={() => onPush({ kind: "seasons", label: "Seasons" })} />
          <YouRow plain icon={I.tag} label="Tags & labels" onClick={() => onPush({ kind: "tags", label: "Tags & labels" })} />
          <YouRow plain icon={I.cloud} label="Backup & sync" value={syncVal} dot={syncDot} onClick={() => onPush({ kind: "backup", label: "Backup & sync" })} />
        </div>
      </div>
      <p className="foot" style={{ textAlign: "center" }}>The Shelf · Film data and images from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </div>
  );
}

// Every watch: your shelf's history (with rewatches), what you log here, and an imported Letterboxd diary.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
function allWatches(films, watchLog) {
    const out = [];
    const owned = new Set(films.map((f) => f.key));
    films.forEach((f) => {
      const per = new Map(f.diary.map((e) => [e.date, e.rating])), re = new Set(f.diary.filter((e) => e.rewatch).map((e) => e.date));
      const last = f.views[f.views.length - 1];
      f.views.forEach((d) => out.push({ id: f.key + "@" + d, date: d, title: f.name, year: f.year, dir: f.directors[0] || "", rating: per.get(d) ?? (d === last ? f.rating : null), film: f, rewatch: re.has(d) }));
    });
    Object.entries(watchLog).forEach(([k, v]) => {
      if (owned.has(k)) return;
      const i = k.lastIndexOf("|");
      entriesOf(v).forEach((e) => out.push({ id: k + "@" + e.date, date: e.date, title: k.slice(0, i), year: k.slice(i + 1), dir: "", rating: e.rating ?? null, film: null, rewatch: !!e.rewatch }));
    });
    return out.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}
function Diary({ films, watchLog, onOpen }) {
  const entries = useMemo(() => allWatches(films, watchLog), [films, watchLog]);
  const years = useMemo(() => [...new Set(entries.map((e) => e.date.slice(0, 4)))], [entries]);
  const [year, setYear] = useState(() => years[0] || String(thisYear()));
  const [view, setView] = usePref("shelf-diaryview", "list");
  const shown = useMemo(() => entries.filter((e) => e.date.startsWith(year)), [entries, year]);
  const art = useWatchArt(shown);   // posters for films that aren't on the shelf
  const artFor = (e) => art[e.title + "|" + e.year];
  const r = shown.filter((e) => e.rating != null);
  const avg = r.length ? r.reduce((n, e) => n + e.rating, 0) / r.length : null;
  const months = [];
  shown.forEach((e) => { const m = e.date.slice(0, 7); const g = months[months.length - 1]; if (g && g.m === m) g.list.push(e); else months.push({ m, list: [e] }); });
  const day = (d) => new Date(d + "T12:00:00");
  return (
    <div className="page diary">
      <div className="page-head">
        <h1>Diary</h1>
        <label className="chip chip-x diary-year">
          {year}<Icon d={I.down} size={11} sw={2.8} />
          <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Year">
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>
      <div className="lib-bar">
        <span className="lib-count tnum muted">{shown.length} {shown.length === 1 ? "watch" : "watches"}{avg != null ? ` · ${avg.toFixed(1)}★ average` : ""}</span>
        <div className="seg diary-seg" role="group" aria-label="View">
          <button className={view === "list" ? "on" : ""} aria-pressed={view === "list"} onClick={() => setView("list")}>List</button>
          <button className={view === "grid" ? "on" : ""} aria-pressed={view === "grid"} onClick={() => setView("grid")}>Posters</button>
        </div>
      </div>
      {shown.length === 0 && <div className="empty">Nothing logged in {year}.</div>}
      <div className="diary-months">
        {months.map(({ m, list }) => (
          <section key={m}>
            <div className="letter diary-month">{MONTHS[+m.slice(5) - 1]} {m.slice(0, 4)}</div>
            {view === "list" ? list.map((e) => {
              const Tag = e.film ? "button" : "div";
              return (
                <Tag key={e.id} className={"diary-row" + (e.film ? "" : " unowned")} {...(e.film ? { "data-key": e.film.key, onClick: () => onOpen(e.film), onPointerDown: () => preloadFilm(e.film) } : {})}>
                  <span className="diary-day"><b className="tnum">{+e.date.slice(8)}</b><i>{DOW[day(e.date).getDay()]}</i></span>
                  {e.film ? <Poster path={e.film.posterPath} title={e.title} size="w92" className="thumb" /> : artFor(e) ? <Poster path={artFor(e)} title={e.title} size="w92" className="thumb" /> : <span className="thumb poster-empty" aria-hidden="true" />}
                  <span className="body">
                    <span className="title">{e.title} <span className="muted tnum">{e.year}</span>{e.rewatch && <span className="muted" aria-label="rewatch" title="Rewatch"> ↻</span>}</span>
                    <span className="meta"><span className="who">{e.film ? e.dir : "Not on your shelf"}</span>{e.rating != null && <span className="accent stars-sm rating" style={{ marginLeft: "auto" }}>{stars(e.rating)}</span>}</span>
                  </span>
                </Tag>
              );
            }) : (
              <div className="wall diary-wall" style={{ "--cols": 4 }}>
                {list.map((e) => e.film ? (
                  <button key={e.id} data-key={e.film.key} onClick={() => onOpen(e.film)} onPointerDown={() => preloadFilm(e.film)} aria-label={`${e.title}, ${e.date}`}>
                    <Poster path={e.film.posterPath} title={e.title} size="w185" />
                    <span className="diary-badge tnum">{+e.date.slice(8)}</span>
                  </button>
                ) : (
                  <div key={e.id} className={artFor(e) ? "diary-tile-art" : "diary-tile-unowned"} aria-label={`${e.title}, ${e.date}, not on your shelf`}>
                    {artFor(e) ? <Poster path={artFor(e)} title={e.title} size="w185" /> : <span>{e.title}</span>}
                    <span className="diary-badge tnum">{+e.date.slice(8)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

// iOS-style switch and value pickers for Preferences.
const Switch = ({ on, onChange, label }) => (
  <button className="pref-cell" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
    <span className="grow">{label}</span><span className={"switch" + (on ? " on" : "")}><i /></span>
  </button>
);
const PickRow = ({ label, value, options, onChange }) => (
  <label className="pref-cell">
    <span className="grow">{label}</span>
    <span className="pref-val">{options.find((o) => String(o[0]) === String(value))?.[1]}<Icon d={I.down} size={12} sw={2.6} /></span>
    <select value={value} onChange={(e) => onChange(typeof options[0][0] === "number" ? +e.target.value : e.target.value)} aria-label={label}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </label>
);
const SegRow = ({ label, value, options, onChange }) => (
  <div className="pref-cell">
    <span className="grow">{label}</span>
    <div className="seg pref-seg" role="group" aria-label={label}>
      {options.map(([v, l]) => <button key={v} className={value === v ? "on" : ""} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  </div>
);
// Pick the streaming services you have. The list is TMDB's own for your region, most prominent first.
function ServicesSheet({ onClose }) {
  const [picked, setPicked] = useServices();
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    let dead = false;
    loadProviders(tmdb).then((l) => !dead && setList(l)).catch((e) => !dead && setError(e.message || "Couldn't load the list."));
    return () => { dead = true; };
  }, []);
  const toggle = (id) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  const query = q.trim().toLowerCase();
  const shown = (list || []).filter((p) => !query || p.name.toLowerCase().includes(query));
  return (
    <Sheet title="Streaming services" tall onClose={onClose}>
      <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.4 }}>Double feature picks only suggest films playing on the services you choose. Choose none to see anything that streams. Streaming data from JustWatch.</p>
      <label className="search" style={{ margin: 0 }}>
        <Icon d={I.search} size={16} sw={2.2} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a service" aria-label="Find a streaming service" />
      </label>
      {!list && !error && <div className="empty">Loading services…</div>}
      {error && <div className="empty">{error}</div>}
      <div className="deck-add-list">
        {shown.map((p) => {
          const on = picked.includes(p.id);
          return (
            <button key={p.id} className="film-row" onClick={() => toggle(p.id)} aria-pressed={on}>
              <span className="svc-logo">{p.logo && <img src={img(p.logo, "w92")} alt="" loading="lazy" />}</span>
              <span className="body"><span className="title">{p.name}</span></span>
              <span className={"deck-check" + (on ? " on" : "")}><Icon d={on ? I.check : I.plus} size={16} sw={2.6} /></span>
            </button>
          );
        })}
        {list && shown.length === 0 && <div className="empty">No service matches "{q.trim()}".</div>}
      </div>
    </Sheet>
  );
}

// ─── THEME PAGE ─────────────────────────────────────────────────────────
// Every look, grouped, with a live swatch of each; plus whatever the current look lets you adjust.
const THEME_GROUPS = [
  ["Main features", "Clean, easy on the eyes, built for every night.", ["archive", "editorial", "gallery", "colorfield", "videoclub", "softfocus", "nowplaying"]],
  ["Midnight movies", "Loud, genre-soaked, a little unhinged.", ["videostore", "terminal", "grindhouse"]],
];
const THEME_BLURBS = {
  archive: "The original", editorial: "Ivory, ink and cobalt", gallery: "White walls, one red", colorfield: "Teal and coral",
  videoclub: "Parchment and bottle green", softfocus: "Indigo and lavender", nowplaying: "Streaming-app sleek",
  videostore: "Friday night rental", terminal: "Amber CRT", grindhouse: "Scratched double bill",
};
const NP_ACCENTS = [["green", "Green", "#2bd46a"], ["midnight", "Midnight", "#233f8f"], ["oxblood", "Oxblood", "#9b1c24"], ["creme", "Creme", "#e9dcc3"]];
function ThemeSwatch({ p, className = "" }) {
  return (
    <span className={"tt-prev " + className} style={{ background: p.bg, color: p.ink }} aria-hidden="true">
      <span className="tt-aa" style={{ fontFamily: p.disp }}>Aa</span>
      <span className="tt-pill" style={{ background: p.accBg }} />
      <span className="tt-line" style={{ background: p.acc }} />
      <span className="tt-line short" style={{ background: p.dim }} />
    </span>
  );
}
function ThemePage() {
  const [look, setLook] = usePref("shelf-look", "archive");
  const [tone, setTone] = usePref("shelf-catalog-tone", "light");
  const [colors, setColors] = usePref("shelf-theme", "mix");
  const [npAccent, setNpAccent] = usePref("shelf-np-accent", "green");
  const [accents, setAccents] = usePref("shelf-accents", "");
  const [titles, setTitles] = usePref("shelf-title-style", "logo");
  const current = LOOKS[look] ? look : "archive";
  // Each look's colors and type, read from its own CSS so the swatches can't drift from the real thing.
  const palettes = useMemo(() => {
    const out = {};
    Object.keys(LOOKS).forEach((k) => { out[k] = lookPalette(k); if (TONED.has(k)) out[k + "-dark"] = lookPalette(k + "-dark"); });
    return out;
  }, [npAccent, colors, accents]);
  const name = (k) => LOOKS[k].name.replace(" (original)", "");
  return (
    <div className="page theme-page">
      <div className="page-head"><h1>Theme</h1></div>
      {THEME_GROUPS.map(([title, blurb, keys]) => (
        <section key={title}>
          <div className="section-label caps pref-sec">{title}</div>
          <p className="muted theme-blurb">{blurb}</p>
          <div className="theme-grid">
            {keys.filter((k) => LOOKS[k]).map((k) => {
              const on = current === k;
              return (
                <button key={k} className={"theme-tile" + (on ? " on" : "")} aria-pressed={on} onClick={() => setLook(k)}>
                  <span className="tt-frame">
                    <ThemeSwatch p={palettes[k]} />
                    {TONED.has(k) && <ThemeSwatch p={palettes[k + "-dark"]} className="tt-dark" />}
                    {on && <span className="tt-check"><Icon d={I.check} size={12} sw={3} /></span>}
                  </span>
                  <span className="tt-name">{name(k)}</span>
                  <span className="tt-blurb">{THEME_BLURBS[k]}{TONED.has(k) ? " · light & dark" : ""}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      <section>
        <div className="section-label caps pref-sec">Adjust {name(current)}</div>
        <div className="you-group">
          {TONED.has(current) && (
            <div className="pref-cell pref-stack">
              <span>Appearance</span>
              <div className="seg" role="group" aria-label="Appearance">
                {TONES.map(([v, l]) => <button key={v} className={(TONES.some((t) => t[0] === tone) ? tone : "light") === v ? "on" : ""} aria-pressed={tone === v} onClick={() => setTone(v)}>{l}</button>)}
              </div>
            </div>
          )}
          {current === "archive" && <SegRow label="Colors" value={colors} options={[["mix", "Mix"], ["champagne", "Champagne"]]} onChange={setColors} />}
          {LOOK_ACCENTS[current] && (
            <div className="pref-cell">
              <span className="grow">Accent</span>
              <span className="np-dots" role="group" aria-label="Accent">
                {LOOK_ACCENTS[current].map(([k, l, c]) => {
                  const on = (accentOf(current, accents) || LOOK_ACCENTS[current][0][0]) === k;
                  return <button key={k} className={"np-dot" + (on ? " on" : "")} style={{ background: c }} aria-label={l} aria-pressed={on} onClick={() => setAccents(withAccent(accents, current, k))} />;
                })}
              </span>
            </div>
          )}
          {current === "nowplaying" && (
            <div className="pref-cell">
              <span className="grow">Accent</span>
              <span className="np-dots" role="group" aria-label="Accent">
                {NP_ACCENTS.map(([k, l, c]) => (
                  <button key={k} className={"np-dot" + (npAccent === k ? " on" : "")} style={{ background: c }} aria-label={l} aria-pressed={npAccent === k} onClick={() => setNpAccent(k)} />
                ))}
              </span>
            </div>
          )}
          <SegRow label="Film titles" value={titles === "text" ? "text" : "logo"} options={[["logo", "Logo"], ["text", "Type"]]} onChange={setTitles} />
        </div>
        <p className="foot pref-foot">{TONED.has(current) ? "Match phone follows your phone's dark mode. " : ""}Type sets every film's name in the theme's own font instead of the studio logo. You can also pick a single film's title from its artwork sheet.</p>
      </section>
    </div>
  );
}
// Is a newer build live? An installed app can sit suspended on an old build for days; this asks the server which build is current.
const BUILD = typeof __BUILD__ !== "undefined" ? __BUILD__ : { id: "dev", at: "" };
async function liveBuildId() {
  try { const r = await fetch("/version.json?t=" + Date.now(), { cache: "no-store" }); return r.ok ? (await r.json()).id || null : null; } catch { return null; }
}
// About > Image problems: the last pictures that failed to load, newest last. Cleared with one tap.
function ImgProblemsRow() {
  const [list, setList] = useState(readImgProblems);
  if (!list.length) return <div className="pref-cell"><span className="grow">Image problems</span><span className="muted">None</span></div>;
  const last = list[list.length - 1];
  return (
    <div className="pref-cell" style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
      <span className="grow">Image problems ({list.length})</span>
      <button className="link" onClick={() => { store.set(IMG_PROBLEMS_KEY, "[]"); setList([]); }}>Clear</button>
      <span className="muted" style={{ flexBasis: "100%", fontSize: 12, wordBreak: "break-all" }}>
        {last.note} · {last.url} · {new Date(last.t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · {last.online ? "online" : "offline"} · {last.sw ? "SW on" : "SW off"}
      </span>
    </div>
  );
}

function UpdateBar() {
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (BUILD.id === "dev") return;
    let alive = true;
    const check = async () => { const id = await liveBuildId(); if (alive && id && id !== BUILD.id) setStale(true); };
    const onVis = () => { if (document.visibilityState === "visible") check(); };
    const t0 = setTimeout(check, 4000), tick = setInterval(check, 10 * 60 * 1000);
    document.addEventListener("visibilitychange", onVis);
    return () => { alive = false; clearTimeout(t0); clearInterval(tick); document.removeEventListener("visibilitychange", onVis); };
  }, []);
  if (!stale) return null;
  return <div className="update-bar" role="status"><span>A new version is ready.</span><button className="link" onClick={() => location.reload()}>Reload</button></div>;
}
function Prefs({ finish, setFinish, removed = [], onRestore, onThemes }) {
  const [showRemoved, setShowRemoved] = useState(false);
  const [theme, setTheme] = usePref("shelf-theme", "mix");
  const [look, setLook] = usePref("shelf-look", "archive");
  const [tone, setTone] = usePref("shelf-catalog-tone", "light");
  const [npAccent, setNpAccent] = usePref("shelf-np-accent", "green");
  const [view, setView] = usePref("shelf-libview", "wall");
  const [sort, setSort] = usePref("shelf-sort", "az");
  const [cols, setCols] = usePref("shelf-wallcols", 4);
  const fadeState = useFade();
  const [randomPick, setRandomPick] = usePref("shelf-random-pick", false);
  const [deal, setDeal] = usePref("shelf-deal-count", 6);
  const [brk, setBrk] = usePref("shelf-break-min", 15);
  const [countDigital, setCountDigital] = usePref("shelf-count-digital", false);
  const [hideSell, setHideSell] = usePref("shelf-hide-sell", false);
  const [deckDays, setDeckDays] = usePref("shelf-deck-days", 7);
  const [hiddenTagsPref] = usePref("shelf-hidden-tags", "");
  const sellRemoved = hiddenTagsPref.split(",").includes("sell");
  const [services] = useServices();
  const [servicesOpen, setServicesOpen] = useState(false);
  const [checked, setChecked] = useState(null);
  return (
    <div className="page prefs">
      <div className="page-head"><h1>Preferences</h1></div>
      <section>
        <div className="section-label caps pref-sec">Library</div>
        <div className="you-group">
          <button className="pref-cell pref-link" onClick={onThemes}><span className="grow">Theme</span><span className="muted">{lookOf(look).name.replace(" (original)", "")}{TONED.has(look) ? " · " + (TONES.find((t) => t[0] === tone) || TONES[0])[1] : ""}</span><Icon d={I.chev} size={14} sw={2.6} /></button>
          <SegRow label="Opens as" value={view} options={[["wall", "Poster wall"], ["list", "List"]]} onChange={setView} />
          <PickRow label="Sort by" value={SORTS[sort] ? sort : "az"} options={Object.entries(SORTS).map(([k, [l]]) => [k, l])} onChange={setSort} />
          <SegRow label="Poster size" value={cols} options={[[3, "L"], [4, "M"], [5, "S"]]} onChange={setCols} />
          <PickRow label="Fade watched films" value={fadeState.fade} options={FADE_MODES} onChange={fadeState.choose} />
        </div>
      </section>
      <section>
        <div className="section-label caps pref-sec">Home</div>
        <div className="you-group">
          <Switch label="New pick every time you open the app" on={randomPick} onChange={setRandomPick} />
          <PickRow label="Shelves per deal" value={deal} options={[[3, "3"], [6, "6"], [9, "9"]]} onChange={setDeal} />
        </div>
        <p className="foot pref-foot">Off: Home keeps the same pick all day until you tap Pick another.</p>
      </section>
      <section>
        <div className="section-label caps pref-sec">On deck</div>
        <div className="you-group">
          <PickRow label="Films stay on deck" value={deckDays} options={[[3, "3 days"], [5, "5 days"], [7, "7 days"], [10, "10 days"], [14, "14 days"]]} onChange={setDeckDays} />
        </div>
        <p className="foot pref-foot">A film also leaves the moment you log a watch of it.</p>
      </section>
      <section>
        <div className="section-label caps pref-sec">Double features</div>
        <div className="you-group">
          <PickRow label="Finish by" value={finish} options={FINISH} onChange={setFinish} />
          <PickRow label="Break between films" value={brk} options={[[0, "None"], [10, "10 min"], [15, "15 min"], [20, "20 min"], [30, "30 min"]]} onChange={setBrk} />
          <button className="pref-cell" onClick={() => setServicesOpen(true)}>
            <span className="grow">Streaming services</span>
            <span className="pref-val">{services.length ? services.length + " chosen" : "Any"}<Icon d={I.chev} size={12} sw={2.6} /></span>
          </button>
        </div>
        <p className="foot pref-foot">Streaming picks in the double feature builder only suggest films playing on these. Pick none to see anything that streams.</p>
        {servicesOpen && <ServicesSheet onClose={() => setServicesOpen(false)} />}
      </section>
      <section>
        <div className="section-label caps pref-sec">Collection</div>
        <div className="you-group">
          <Switch label="Count digital-only films" on={countDigital} onChange={setCountDigital} />
          {!sellRemoved && <Switch label="Hide films tagged Sell" on={hideSell} onChange={setHideSell} />}
        </div>
        <p className="foot pref-foot">Off: films you only own digitally stay out of your shelf count, Home and Stats. Filter the Library by Digital only to see them.</p>
      </section>
      {removed.length > 0 && (
        <section>
          <div className="section-label caps pref-sec">Removed from collection</div>
          <div className="you-group">
            <button className="pref-cell" onClick={() => setShowRemoved(!showRemoved)} aria-expanded={showRemoved}>
              <span className="grow">{removed.length} {removed.length === 1 ? "film" : "films"}</span>
              <span className="pref-val">{showRemoved ? "Hide" : "Show"}<Icon d={I.down} size={12} sw={2.6} /></span>
            </button>
            {showRemoved && removed.map((r) => (
              <div className="pref-cell" key={r.key}>
                <span className="grow">{r.name} <span className="muted tnum">{r.year}</span></span>
                <button className="link" onClick={() => onRestore(r.key)}>Restore</button>
              </div>
            ))}
          </div>
          <p className="foot pref-foot">Restoring brings a film back with its copies, tags and notes. Watch history was never touched.</p>
        </section>
      )}
      <section>
        <div className="section-label caps pref-sec">About</div>
        <div className="you-group">
          <div className="pref-cell"><span className="grow">Version</span><span className="muted tnum">{BUILD.id}{BUILD.at ? " · " + new Date(BUILD.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""}</span></div>
          <div className="pref-cell"><span className="grow">{checked === null ? "Running the latest?" : checked === "same" ? "You're on the latest build" : checked === "new" ? "A newer build is live" : "Couldn't check (offline?)"}</span><button className="link" onClick={async () => { const id = await liveBuildId(); setChecked(!id ? "err" : id === BUILD.id ? "same" : "new"); if (id && id !== BUILD.id) location.reload(); }}>{checked === "new" ? "Reloading…" : "Check"}</button></div>
          <ImgProblemsRow />
        </div>
      </section>
    </div>
  );
}

// Pick films: tick the films that belong to one feel. Same hand-correction as a film page's Edit themes.
function FeelPick({ id, name, films, D }) {
  const [q, setQ] = useState("");
  const [view, setView] = useState("in");
  const inFeel = films.filter((f) => f.themes.includes(id));
  const query = q.trim().toLowerCase();
  const shown = (query || view === "all" ? films : inFeel)
    .filter((f) => !query || f.name.toLowerCase().includes(query) || f.year === query)
    .slice().sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  return (
    <div className="page prefs">
      <div className="page-head"><h1>{name}</h1></div>
      <label className="search" style={{ margin: "0 0 10px" }}>
        <Icon d={I.search} size={16} sw={2.2} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a film to add or remove" aria-label="Find a film" />
      </label>
      {!query && (
        <div className="seg" style={{ marginBottom: 12 }}>
          <button className={view === "in" ? "on" : ""} onClick={() => setView("in")}>In this feel · {inFeel.length}</button>
          <button className={view === "all" ? "on" : ""} onClick={() => setView("all")}>All films · {films.length}</button>
        </div>
      )}
      <div className="you-group">
        {shown.length === 0 && <div className="pref-cell muted" style={{ fontSize: 15 }}>{query ? "No film matches." : "Nothing here yet. Switch to All films and tick some."}</div>}
        {shown.map((f) => {
          const on = f.themes.includes(id);
          return (
            <button key={f.key} className="pref-cell" style={{ minHeight: 62 }} role="checkbox" aria-checked={on} onClick={() => toggleThemeOf(f, id, D.updateFilm)}>
              <div style={{ width: 36, flexShrink: 0, padding: "9px 0" }}><Poster path={f.posterPath} title={f.name} size="w92" /></div>
              <span className="grow">{f.name} <span className="muted tnum">· {f.year}</span></span>
              <span className={"chip" + (on ? " on" : "")} style={{ pointerEvents: "none", minWidth: 40, textAlign: "center" }}>{on ? "✓" : "+"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FeelsView({ films, D, onPush }) {
  const [renaming, setRenaming] = useState(null);
  const [newFeel, setNewFeel] = useState(null);
  const cfg = D.feelPrefs;
  const hidden = cfg.hidden || [];
  const count = (id) => films.filter((f) => f.themes.includes(id)).length;
  const clean = (s) => (s || "").trim().replace(/\s+/g, " ");
  const save = (id) => { const to = clean(renaming.to); if (to) D.renameFeel(id, to); setRenaming(null); };
  const row = (id, label, extra) => (
    <div className="pref-cell" key={id}>
      {renaming && renaming.id === id ? (
        <form className="grow" style={{ display: "flex", gap: 8 }} onSubmit={(e) => { e.preventDefault(); save(id); }}>
          <input className="field" style={{ height: 34, fontSize: 15 }} value={renaming.to} onChange={(e) => setRenaming({ id, to: e.target.value })} aria-label={"Rename " + label} autoFocus maxLength={32} />
          <button className="link" type="submit">Save</button>
        </form>
      ) : (
        <>
          <button className="grow" style={{ textAlign: "left", fontSize: 17 }} onClick={() => onPush({ kind: "feelpick", fid: id, label })} aria-label={"Pick films for " + label}>{label} <span className="muted tnum">· {count(id)} ›</span></button>
          <button className="link" style={{ fontSize: 15 }} onClick={() => setRenaming({ id, to: label })}>Rename</button>
          {extra}
        </>
      )}
    </div>
  );
  return (
    <div className="page prefs">
      <div className="page-head"><h1>Feels</h1></div>
      <section>
        <div className="section-label caps pref-sec">Built-in feels</div>
        <div className="you-group">
          {FEELS.filter(([id]) => !hidden.includes(id)).map(([id, t]) => row(id, (cfg.names || {})[id] || t,
            <button style={{ fontSize: 15, color: "var(--danger)", marginLeft: 14 }} onClick={() => D.hideFeel(id)}>Remove</button>))}
          {hidden.length === FEELS.length && <div className="pref-cell muted" style={{ fontSize: 15 }}>All built-in feels removed.</div>}
        </div>
        <p className="foot pref-foot">Removing a feel hides it from filters, Home and film pages. Films keep it quietly, so restoring brings everything back. Tap a feel to pick its films, or use Add feels on a film's page.</p>
        {hidden.length > 0 && (
          <>
            <div className="section-label caps pref-sec" style={{ marginTop: 18 }}>Removed</div>
            <div className="you-group">
              {hidden.filter((id) => FEELS.some((f) => f[0] === id)).map((id) => (
                <div className="pref-cell" key={id}>
                  <span className="grow muted">{(cfg.names || {})[id] || FEELS.find((f) => f[0] === id)[1]} <span className="tnum">· {count(id)}</span></span>
                  <button className="link" style={{ fontSize: 15 }} onClick={() => D.restoreFeel(id)}>Restore</button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
      <section>
        <div className="dir-sub pref-sec"><span className="section-label caps">Your feels</span><button className="link" onClick={() => setNewFeel("")}>New feel</button></div>
        <div className="you-group">
          {newFeel != null && (
            <form className="pref-cell" onSubmit={(e) => { e.preventDefault(); const n = clean(newFeel); if (n) D.addFeel(n); setNewFeel(null); }}>
              <input className="field" style={{ height: 36, fontSize: 16 }} value={newFeel} onChange={(e) => setNewFeel(e.target.value)} autoFocus maxLength={32} placeholder="Feel name" aria-label="New feel name" onBlur={() => { const n = clean(newFeel); if (n) D.addFeel(n); setNewFeel(null); }} />
            </form>
          )}
          {(cfg.custom || []).length === 0 && newFeel == null && <div className="pref-cell muted" style={{ fontSize: 15 }}>None yet. Make one here or from any film's Add feels.</div>}
          {(cfg.custom || []).map((c) => row(c.id, c.name,
            <button style={{ fontSize: 15, color: "var(--danger)", marginLeft: 14 }} onClick={() => D.removeFeel(c.id)}>Remove</button>))}
        </div>
        <p className="foot pref-foot">Removing one of yours takes it off every film.</p>
      </section>
    </div>
  );
}

// Pick films: tick the films that belong to one season. Same hand-correction as a film page's Edit seasons.
function SeasonPick({ id, name, films, D }) {
  const [q, setQ] = useState("");
  const [view, setView] = useState("in");
  const inSeason = films.filter((f) => (f.seasons || []).includes(id));
  const query = q.trim().toLowerCase();
  const shown = (query || view === "all" ? films : inSeason)
    .filter((f) => !query || f.name.toLowerCase().includes(query) || f.year === query)
    .slice().sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  return (
    <div className="page prefs">
      <div className="page-head"><h1>{name}</h1></div>
      <label className="search" style={{ margin: "0 0 10px" }}>
        <Icon d={I.search} size={16} sw={2.2} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a film to add or remove" aria-label="Find a film" />
      </label>
      {!query && (
        <div className="seg" style={{ marginBottom: 12 }}>
          <button className={view === "in" ? "on" : ""} onClick={() => setView("in")}>In this season · {inSeason.length}</button>
          <button className={view === "all" ? "on" : ""} onClick={() => setView("all")}>All films · {films.length}</button>
        </div>
      )}
      <div className="you-group">
        {shown.length === 0 && <div className="pref-cell muted" style={{ fontSize: 15 }}>{query ? "No film matches." : "Nothing here yet. Switch to All films and tick some."}</div>}
        {shown.map((f) => {
          const on = (f.seasons || []).includes(id);
          return (
            <button key={f.key} className="pref-cell" style={{ minHeight: 62 }} role="checkbox" aria-checked={on} onClick={() => toggleSeasonOf(f, id, D.updateFilm)}>
              <div style={{ width: 36, flexShrink: 0, padding: "9px 0" }}><Poster path={f.posterPath} title={f.name} size="w92" /></div>
              <span className="grow">{f.name} <span className="muted tnum">· {f.year}</span></span>
              <span className={"chip" + (on ? " on" : "")} style={{ pointerEvents: "none", minWidth: 40, textAlign: "center" }}>{on ? "✓" : "+"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SeasonsView({ films, D, onPush }) {
  const [renaming, setRenaming] = useState(null);
  const [newSeason, setNewSeason] = useState(null);
  const cfg = D.seasonPrefs;
  const hidden = cfg.hidden || [];
  const count = (id) => films.filter((f) => (f.seasons || []).includes(id)).length;
  const clean = (s) => (s || "").trim().replace(/\s+/g, " ");
  const save = (id) => { const to = clean(renaming.to); if (to) D.renameSeason(id, to); setRenaming(null); };
  const row = (id, label, extra) => (
    <div className="pref-cell" key={id}>
      {renaming && renaming.id === id ? (
        <form className="grow" style={{ display: "flex", gap: 8 }} onSubmit={(e) => { e.preventDefault(); save(id); }}>
          <input className="field" style={{ height: 34, fontSize: 15 }} value={renaming.to} onChange={(e) => setRenaming({ id, to: e.target.value })} aria-label={"Rename " + label} autoFocus maxLength={32} />
          <button className="link" type="submit">Save</button>
        </form>
      ) : (
        <>
          <button className="grow" style={{ textAlign: "left", fontSize: 17 }} onClick={() => onPush({ kind: "seasonpick", fid: id, label })} aria-label={"Pick films for " + label}>{label} <span className="muted tnum">· {count(id)} ›</span></button>
          <button className="link" style={{ fontSize: 15 }} onClick={() => setRenaming({ id, to: label })}>Rename</button>
          {extra}
        </>
      )}
    </div>
  );
  return (
    <div className="page prefs">
      <div className="page-head"><h1>Seasons</h1></div>
      <section>
        <div className="section-label caps pref-sec">Built-in seasons</div>
        <div className="you-group">
          {SEASONS.filter(([id]) => !hidden.includes(id)).map(([id, t]) => row(id, (cfg.names || {})[id] || t,
            <button style={{ fontSize: 15, color: "var(--danger)", marginLeft: 14 }} onClick={() => D.hideSeason(id)}>Remove</button>))}
          {hidden.length === SEASONS.length && <div className="pref-cell muted" style={{ fontSize: 15 }}>All built-in seasons removed.</div>}
        </div>
        <p className="foot pref-foot">Removing a season hides it from filters and film pages. Films keep it quietly, so restoring brings everything back. Tap a season to pick its films, or use Add seasons on a film's page.</p>
        {hidden.length > 0 && (
          <>
            <div className="section-label caps pref-sec" style={{ marginTop: 18 }}>Removed</div>
            <div className="you-group">
              {hidden.filter((id) => SEASONS.some((f) => f[0] === id)).map((id) => (
                <div className="pref-cell" key={id}>
                  <span className="grow muted">{(cfg.names || {})[id] || SEASONS.find((f) => f[0] === id)[1]} <span className="tnum">· {count(id)}</span></span>
                  <button className="link" style={{ fontSize: 15 }} onClick={() => D.restoreSeason(id)}>Restore</button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
      <section>
        <div className="dir-sub pref-sec"><span className="section-label caps">Your seasons</span><button className="link" onClick={() => setNewSeason("")}>New season</button></div>
        <div className="you-group">
          {newSeason != null && (
            <form className="pref-cell" onSubmit={(e) => { e.preventDefault(); const n = clean(newSeason); if (n) D.addSeason(n); setNewSeason(null); }}>
              <input className="field" style={{ height: 36, fontSize: 16 }} value={newSeason} onChange={(e) => setNewSeason(e.target.value)} autoFocus maxLength={32} placeholder="Season name" aria-label="New season name" onBlur={() => { const n = clean(newSeason); if (n) D.addSeason(n); setNewSeason(null); }} />
            </form>
          )}
          {(cfg.custom || []).length === 0 && newSeason == null && <div className="pref-cell muted" style={{ fontSize: 15 }}>None yet. Make one here or from any film's Add seasons.</div>}
          {(cfg.custom || []).map((c) => row(c.id, c.name,
            <button style={{ fontSize: 15, color: "var(--danger)", marginLeft: 14 }} onClick={() => D.removeSeason(c.id)}>Remove</button>))}
        </div>
        <p className="foot pref-foot">Removing one of yours takes it off every film.</p>
      </section>
    </div>
  );
}

function TagsView({ films, D }) {
  const [renaming, setRenaming] = useState(null);
  const [newTag, setNewTag] = useState(null);
  const count = (k) => films.filter((f) => f.rawTags.includes(k)).length;
  const [hiddenTagsPref, setHiddenTags] = usePref("shelf-hidden-tags", "");
  const hidden = hiddenTagsPref.split(",").filter(Boolean);
  const hideTag = (k) => setHiddenTags([...new Set([...hidden, k])].join(","));
  const restoreTag = (k) => setHiddenTags(hidden.filter((x) => x !== k).join(","));
  const typed = D.labels.filter((l) => !KNOWN_LABELS.includes(l));
  const addTag = () => { const t = (newTag || "").trim().replace(/\s+/g, " "); if (t && !TAGS[t]) D.addTag(t); setNewTag(null); };
  return (
    <div className="page prefs">
      <div className="page-head"><h1>Tags &amp; labels</h1></div>
      <section>
        <div className="section-label caps pref-sec">Built-in tags</div>
        <div className="you-group">
          {Object.entries(TAGS).filter(([k]) => !hidden.includes(k)).map(([k, l]) => (
            <div className="pref-cell" key={k}>
              <span className="grow">{l} <span className="muted tnum">· {count(k)}</span></span>
              <button style={{ fontSize: 15, color: "var(--danger)" }} onClick={() => hideTag(k)}>Remove</button>
            </div>
          ))}
          {hidden.length === Object.keys(TAGS).length && <div className="pref-cell muted" style={{ fontSize: 15 }}>All built-in tags removed.</div>}
        </div>
        <p className="foot pref-foot">Removing one hides it everywhere: on films, in filters and its Home shelf{hidden.includes("sell") ? "" : ", and for Sell, the Hide films tagged Sell switch"}. Films keep it quietly, so restoring brings everything back.</p>
        {hidden.length > 0 && (
          <>
            <div className="section-label caps pref-sec" style={{ marginTop: 18 }}>Removed</div>
            <div className="you-group">
              {hidden.filter((k) => TAGS[k]).map((k) => (
                <div className="pref-cell" key={k}>
                  <span className="grow muted">{TAGS[k]} <span className="tnum">· {count(k)}</span></span>
                  <button className="link" style={{ fontSize: 15 }} onClick={() => restoreTag(k)}>Restore</button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
      <section>
        <div className="dir-sub pref-sec"><span className="section-label caps">Your tags</span><button className="link" onClick={() => setNewTag("")}>New tag</button></div>
        <div className="you-group">
          {newTag != null && (
            <form className="pref-cell" onSubmit={(e) => { e.preventDefault(); addTag(); }}>
              <input className="field" style={{ height: 36, fontSize: 16 }} value={newTag} onChange={(e) => setNewTag(e.target.value)} autoFocus maxLength={32} placeholder="Tag name" aria-label="New tag name" onBlur={addTag} />
            </form>
          )}
          {D.customTags.length === 0 && newTag == null && <div className="pref-cell muted" style={{ fontSize: 15 }}>None yet. Make one here or from any film's Tags.</div>}
          {D.customTags.map((t) => (
            <div className="pref-cell" key={t}>
              {renaming && renaming.from === t ? (
                <form className="grow" style={{ display: "flex", gap: 8 }} onSubmit={(e) => {
                  e.preventDefault();
                  const to = renaming.to.trim().replace(/\s+/g, " ");
                  if (to && to !== t && !TAGS[to]) D.renameTag(t, to);
                  setRenaming(null);
                }}>
                  <input className="field" style={{ height: 34, fontSize: 15 }} value={renaming.to} onChange={(e) => setRenaming({ from: t, to: e.target.value })} aria-label={"Rename " + t} autoFocus maxLength={32} />
                  <button className="link" type="submit">Save</button>
                </form>
              ) : (
                <>
                  <span className="grow">{t} <span className="muted tnum">· {count(t)}</span></span>
                  <button className="link" style={{ fontSize: 15 }} onClick={() => setRenaming({ from: t, to: t })}>Rename</button>
                  <button style={{ fontSize: 15, color: "var(--danger)", marginLeft: 14 }} onClick={() => D.removeTag(t)}>Remove</button>
                </>
              )}
            </div>
          ))}
        </div>
        <p className="foot pref-foot">Removing a tag takes it off every film.</p>
      </section>
      <section>
        <div className="section-label caps pref-sec">Labels you've typed</div>
        <div className="you-group">
          {typed.length === 0 && <div className="pref-cell muted" style={{ fontSize: 15 }}>No custom labels. Add one from any copy's label chips.</div>}
          {typed.map((l) => (
            <div className="pref-cell" key={l}>
              <span className="grow">{l} <span className="muted tnum">· {films.filter((f) => f.copies.some((c) => c.label === l)).length}</span></span>
              <button style={{ fontSize: 15, color: "var(--danger)" }} onClick={() => D.removeLabel(l)}>Remove</button>
            </div>
          ))}
        </div>
        <p className="foot pref-foot">Removing a label takes it off the chip list. Copies already using it keep it.</p>
      </section>
      <section>
        <div className="section-label caps pref-sec">Built-in labels</div>
        <div className="tag-row">{KNOWN_LABELS.map((l) => <span key={l} className="chip">{l}</span>)}</div>
        <p className="foot pref-foot">Always offered when you add a copy. Your most-used labels float to the front.</p>
      </section>
    </div>
  );
}

// Double features, pushed onto the stack from You or a film page instead of living in a tab.
function DoublesPage({ nav = "in", below = false, entry, films, ix, programs, onNight, finish, backLabel, onBack }) {
  const ref = useRef(null);
  const [mountedBelow] = useState(below || stillMount);
  useSwipeBack(ref, onBack);
  const [view, setView] = useState(entry.view || "feed");
  const [anchor, setAnchor] = useState(entry.anchor || null);
  return (
    <div className={stackClass(nav, below, mountedBelow, " list-page")} ref={ref} role="dialog" aria-label="Double features" aria-hidden={below || undefined}>
      <div className="film-inner">
        <div className="list-bar">
          <button className="back" onClick={() => onBack()}><Icon d={I.back} size={20} sw={2.4} /><span>{backLabel}</span></button>
        </div>
        <Doubles films={films} ix={ix} programs={programs} view={view} setView={setView} anchor={anchor} setAnchor={setAnchor} onNight={onNight} finish={finish}
          toTop={(smooth) => ref.current?.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" })} />
      </div>
    </div>
  );
}

// ─── WISHLIST ───────────────────────────────────────────────────────────
// Posters for wants are looked up on TMDB once and kept on this device.
const wantArt = readJSON("shelf-want-art", {});
function useWantArt(list) {
  const [art, setArt] = useState(wantArt);
  useEffect(() => {
    let dead = false;
    const todo = list.filter((w) => !w.set && !w.poster && !(wantId(w) in wantArt));
    if (!todo.length) return;
    (async () => {
      for (const w of todo) {
        if (dead) return;
        try {
          const res = await tmdb("/search/movie", { query: w.film, ...(w.year ? { year: w.year } : {}) });
          const hit = (res.results || []).find((r) => w.year && (r.release_date || "").startsWith(w.year)) || res.results?.[0];
          wantArt[wantId(w)] = hit ? { poster: hit.poster_path || null, tmdb: hit.id } : null;
        } catch { return; } // offline or TMDB hiccup: try again next time
        store.set("shelf-want-art", JSON.stringify(wantArt));
        if (!dead) setArt({ ...wantArt });
      }
    })();
    return () => { dead = true; };
  }, [list.length]);
  return art;
}
const WANT_SEGS = [["all", "All"], ["new", "New"], ["upgrade", "Upgrades"], ["set", "Sets"]];
const WANT_SORTS = {
  recent: ["Recently added", null],
  title: ["Title A–Z", (a, b) => sortKey(a.film).toLowerCase().localeCompare(sortKey(b.film).toLowerCase())],
  low: ["Price: low to high", (a, b) => (a.price ?? 1e9) - (b.price ?? 1e9)],
  high: ["Price: high to low", (a, b) => (b.price ?? -1) - (a.price ?? -1)],
  year: ["Oldest film", (a, b) => (+a.year || 9999) - (+b.year || 9999)],
};
const usd = (n) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function WantThumb({ w, path, className = "thumb" }) {
  if (w.set) return <span className={className + " set-thumb"} aria-hidden="true"><i /><i /><i /></span>;
  return <Poster path={path} title={w.film} size="w92" className={className} />;
}

function Wishlist({ want, films, onOpenWant, onNew }) {
  const [seg, setSeg] = useState("all");
  const [sort, setSort] = useState(() => (WANT_SORTS[store.get("shelf-wantsort")] ? store.get("shelf-wantsort") : "recent"));
  const [q, setQ] = useState("");
  const [showGot, setShowGot] = useState(false);
  const owned = useMemo(() => new Map(films.map((f) => [(f.name + "|" + f.year).toLowerCase(), f])), [films]);
  const art = useWantArt(want);
  // An owned film is an upgrade when you said so, or when it came from a store list (you saved a better edition);
  // an old "new" want you now own was probably bought, so it gets flagged instead.
  const ownedOf = (w) => owned.get(wantId(w).toLowerCase());
  const kindOf = (w) => (w.set ? "set" : w.kind === "upgrade" || (ownedOf(w) && w.store) ? "upgrade" : "new");
  const tmdbOf = (w) => w.tmdb || ownedOf(w)?.tmdb || art[wantId(w)]?.tmdb || null;
  const pathOf = (w) => w.poster || owned.get(wantId(w).toLowerCase())?.posterPath || art[wantId(w)]?.poster || null;
  const open = want.filter((w) => !w.bought);
  const got = want.filter((w) => w.bought);
  const query = q.trim().toLowerCase();
  const list = open
    .filter((w) => seg === "all" || kindOf(w) === seg)
    .filter((w) => !query || [w.film, w.label, w.store, w.note].some((x) => (x || "").toLowerCase().includes(query)));
  if (WANT_SORTS[sort][1]) list.sort(WANT_SORTS[sort][1]);
  const priced = list.filter((w) => w.price != null);
  const total = priced.reduce((n, w) => n + w.price, 0);
  const counts = Object.fromEntries(WANT_SEGS.map(([k]) => [k, k === "all" ? open.length : open.filter((w) => kindOf(w) === k).length]));

  const row = (w) => {
    const kind = kindOf(w);
    return (
      <button key={wantId(w)} className={"film-row want-row" + (w.bought ? " got" : "")} onClick={() => onOpenWant(w)}>
        <WantThumb w={w} path={pathOf(w)} />
        <span className="body">
          <span className="title">{w.film}{w.year && <span className="muted tnum"> {w.year}</span>}</span>
          {w.label && <span className="meta"><span className="who">{w.label}</span></span>}
          <span className="meta tnum">
            {kind === "upgrade" && <span className="badge accent-badge">Upgrade</span>}
            {kind === "set" && <span className="badge">Set</span>}
            {kind === "new" && ownedOf(w) && !w.bought && <span className="accent">Already on your shelf</span>}
            {w.store && <span>{w.store}</span>}
            {w.price != null && <span>{usd(w.price)}</span>}
          </span>
          {!w.set && <ScoreLine tmdbId={tmdbOf(w)} className="critics small" />}
        </span>
      </button>
    );
  };

  return (
    <div className="page wish-page">
      <div className="page-head">
        <h1>Wishlist</h1>
        <button className="icon-btn" onClick={onNew} aria-label="Add a want"><Icon d={I.plus} size={24} sw={2.2} /></button>
      </div>
      <label className="search">
        <Icon d={I.search} size={16} sw={2.2} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, edition or store" aria-label="Search the wishlist" />
      </label>
      <div className="seg" role="tablist" aria-label="Show">
        {WANT_SEGS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={seg === k} className={seg === k ? "on" : ""} onClick={() => setSeg(k)}>{l} <span className="tnum seg-n">{counts[k]}</span></button>
        ))}
      </div>
      <div className="lib-bar">
        <span className="lib-count tnum muted">{list.length} {list.length === 1 ? "want" : "wants"}{priced.length ? ` · ${usd(total)}` : ""}</span>
        <label className="sort">
          {WANT_SORTS[sort][0]}<Icon d={I.down} size={12} sw={2.6} />
          <select value={sort} onChange={(e) => { setSort(e.target.value); store.set("shelf-wantsort", e.target.value); }} aria-label="Sort by">
            {Object.entries(WANT_SORTS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
      </div>
      <div className="want-list">
        {list.length === 0 && <div className="empty">{query ? `Nothing on the wishlist matches "${q.trim()}".` : "Nothing here. Tap + to add a want, or tap a greyed-out poster in any director's filmography."}</div>}
        {list.map(row)}
      </div>
      {got.length > 0 && (
        <div className="want-list">
          <button className="got-head" onClick={() => setShowGot(!showGot)} aria-expanded={showGot}>
            <span>Got it <span className="muted tnum">{got.length}</span></span>
            <Icon d={I.down} size={13} sw={2.6} />
          </button>
          {showGot && got.map(row)}
        </div>
      )}
    </div>
  );
}

// One want: where to buy it, what edition, and "Got it" when it arrives.
function WantSheet({ w, films, onUpdate, onRemove, onGot, onOpenFilm, onClose }) {
  const ownedFilm = films.find((f) => (f.name + "|" + f.year).toLowerCase() === wantId(w).toLowerCase());
  const [label, setLabel] = useState(w.label || "");
  const [store_, setStore] = useState(w.store || "");
  const [price, setPrice] = useState(w.price != null ? String(w.price) : "");
  const [url, setUrl] = useState(w.url || "");
  const [note, setNote] = useState(w.note || "");
  const art = wantArt[wantId(w)];
  const path = w.poster || ownedFilm?.posterPath || art?.poster || null;
  const save = () => {
    const p = parseFloat(price.replace(/[$,]/g, ""));
    onUpdate({ label: label.trim(), store: store_.trim(), price: Number.isFinite(p) ? p : undefined, url: url.trim(), note: note.trim() });
  };
  const close = () => { save(); onClose(); };
  return (
    <Sheet title={w.set ? "Box set" : ownedFilm ? "Upgrade" : "Want"} onClose={close}>
      <div className="want-hero">
        <WantThumb w={w} path={path} className="want-poster" />
        <div>
          <h2>{w.film}</h2>
          <span className="muted tnum">{[w.year, w.price != null && usd(w.price), w.store].filter(Boolean).join(" · ")}</span>
          {ownedFilm && <button className="link" style={{ fontSize: 14, marginTop: 6 }} onClick={() => { save(); onOpenFilm(ownedFilm); }}>You own a copy. See it</button>}
        </div>
      </div>
      <div className="btn-row want-actions">
        {webUrl(url) && <a className="btn btn-primary" href={webUrl(url)} target="_blank" rel="noopener noreferrer">Open at {store_ || "store"}</a>}
        {!w.bought
          ? <button className={"btn " + (url ? "btn-outline" : "btn-primary")} onClick={() => { save(); onGot(); }}>{ownedFilm ? "Got it, add the new copy" : w.set ? "Got it" : "Got it, add to my shelf"}</button>
          : <button className="btn btn-outline" onClick={() => { save(); onUpdate({ bought: false }); onClose(); }}>Move back to wants</button>}
      </div>
      <div className="want-fields">
        <label><span>Edition</span><input className="field" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Arrow 4K Limited Edition" /></label>
        <div style={{ display: "flex", gap: 8 }}>
          <label style={{ flex: 1 }}><span>Store</span><input className="field" value={store_} onChange={(e) => setStore(e.target.value)} placeholder="Orbit, Amazon…" /></label>
          <label style={{ width: 110 }}><span>Price</span><input className="field tnum" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="$0.00" /></label>
        </div>
        <label><span>Link</span><input className="field" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="https://" /></label>
        <label><span>Note</span><textarea className="notes" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why you want it, what to wait for" /></label>
      </div>
      <button className="danger" onClick={() => { onRemove(); onClose(); }}>Remove from wishlist</button>
    </Sheet>
  );
}

function NewWantSheet({ onAdd, onClose }) {
  const [film, setFilm] = useState(""); const [year, setYear] = useState(""); const [label, setLabel] = useState("");
  const [st, setSt] = useState(""); const [price, setPrice] = useState(""); const [isSet, setIsSet] = useState(false);
  const add = () => {
    if (!film.trim()) return;
    const p = parseFloat(price.replace(/[$,]/g, ""));
    onAdd({ film: film.trim(), year: isSet ? "" : year.trim(), label: label.trim(), store: st.trim(), price: Number.isFinite(p) ? p : undefined, set: isSet || undefined, kind: "new" });
  };
  return (
    <Sheet title="Add a want" onClose={onClose} right={<button className="link" onClick={add} disabled={!film.trim()} style={{ fontWeight: 600 }}>Add</button>}>
      <div className="want-fields">
        <label><span>Title</span><input className="field" value={film} onChange={(e) => setFilm(e.target.value)} placeholder="Film or box set" autoFocus /></label>
        <div className="chips">
          <button className={"chip" + (!isSet ? " on" : "")} onClick={() => setIsSet(false)}>Film</button>
          <button className={"chip" + (isSet ? " on" : "")} onClick={() => setIsSet(true)}>Box set</button>
        </div>
        {!isSet && <label><span>Year</span><input className="field tnum" value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" placeholder="1986" /></label>}
        <label><span>Edition</span><input className="field" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Arrow 4K Limited Edition" /></label>
        <div style={{ display: "flex", gap: 8 }}>
          <label style={{ flex: 1 }}><span>Store</span><input className="field" value={st} onChange={(e) => setSt(e.target.value)} placeholder="Orbit, Amazon…" /></label>
          <label style={{ width: 110 }}><span>Price</span><input className="field tnum" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="$0.00" /></label>
        </div>
      </div>
    </Sheet>
  );
}

// Tapping a greyed-out film in a director's filmography.
function PeekSheet({ f, onWant, wanted, onOwn, onClose }) {
  return (
    <Sheet title={f.name} onClose={onClose}>
      <div className="want-hero">
        <Poster path={f.posterPath} title={f.name} size="w185" className="want-poster" />
        <div>
          <h2>{f.name}</h2>
          <span className="muted tnum">{f.year} · Not on your shelf</span>
        </div>
      </div>
      <div className="btn-row want-actions">
        {wanted
          ? <button className="btn btn-done" disabled><Icon d={I.check} size={16} sw={2.6} />On your wishlist</button>
          : <button className="btn btn-primary" onClick={() => { onWant(); onClose(); }}><Icon d={I.heart} size={16} sw={2.2} />Add to wishlist</button>}
        <button className="btn btn-outline" onClick={onOwn}>I own it, add to shelf</button>
      </div>
    </Sheet>
  );
}

// ─── FILM PAGE ──────────────────────────────────────────────────────────
// Turning a theme on/off undoes an earlier correction first, so a film can always go back to TMDB's answer.
const toggleThemeOf = (film, id, onUpdate) => {
  const u = { add: film.themesAdd || [], off: film.themesOff || [] };
  if (film.themes.includes(id)) {
    if (u.add.includes(id)) onUpdate(film.key, { themesAdd: u.add.filter((x) => x !== id) });
    else onUpdate(film.key, { themesOff: [...u.off, id] });
  } else if (u.off.includes(id)) onUpdate(film.key, { themesOff: u.off.filter((x) => x !== id) });
  else onUpdate(film.key, { themesAdd: [...u.add, id] });
};

// Season: write the film's whole list on its first edit, so the seed never comes back over a change.
const toggleSeasonOf = (film, id, onUpdate) => {
  const cur = film.seasons || [];
  onUpdate(film.key, { seasons: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
};

// The title as the Home picker shows it: the film's own logo over the banner, plain bold type when there isn't one.
function FilmTitle({ film }) {
  return (
    <h1 className="film-title">
      <LogoTitle key={film.key} film={film} />
    </h1>
  );
}

// Logo art when it has really loaded, the plain-type name the rest of the time (still loading, errored, or loaded blank),
// so the title slot is never empty.
// Many TMDB title logos are black, made for light posters; on the dark hero they disappear and the film looks
// untitled. Measure the logo once: a mostly-dark one is shown as a white silhouette, an unreadable one falls back to text.
// Tones are remembered across launches, so a logo seen once never has to be measured (or flicker) again.
// ---- Title logos ----
// A logo file is drawn for a dark banner. Each one is measured once, on a canvas, and remembered ("tone:page") so every
// page can pick a treatment. Styling lives in styles.css ("Title logos"); looks only decide what a page's background is.
//   tone (dark pages, and the Home banner): "dark" = mostly invisible on a dark banner, so its lightness is flipped (never a silhouette);
//        "vivid" = mostly a strong color (Terminal/Noir lift it before tinting); "light"; "empty" = nothing there.
//   page (the film page of a light look, where the title sits on paper): "ink" = dark enough to read as drawn;
//        "mixed" = shown in its colors with a dark outline; "pale" = white/gold/yellow, shown as solid dark ink.
const LOGO_ART_KEY = "shelf-logo-art-v1";
const logoArt = new Map(Object.entries(readJSON(LOGO_ART_KEY, {})));
function rememberArt(path, art) {
  if (!art) return art;
  logoArt.set(path, art);
  try { store.set(LOGO_ART_KEY, JSON.stringify(Object.fromEntries([...logoArt].slice(-700)))); } catch {}
  return art;
}
// Returns "tone:page", or null when the image can't be read (no CORS), so we never guess.
function analyseLogo(im) {
  try {
    // 240px wide and a low alpha cut-off: thin, letter-spaced titles (Arrival) shrink to faint pixels and used to read as "empty"
    const c = document.createElement("canvas"), w = (c.width = 240), h = (c.height = Math.max(1, Math.round((im.naturalHeight / im.naturalWidth) * 240)));
    const g = c.getContext("2d"); g.drawImage(im, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data; let n = 0, seen = 0, vivid = 0, ink = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40) {
      n++;
      const r = d[i], gg = d[i + 1], b = d[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), lum = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
      // visible on near-black: bright enough, or a strong color (a red title reads fine even though its luminance is low)
      const strong = mx > 150 && mx - mn > 80;
      if (strong) vivid++;
      if (lum > 95 || strong) seen++;
      if (lum < 150) ink++;   // readable on paper
    }
    if (n < 30) return "empty:pale";
    const tone = seen / n < 0.3 ? "dark" : vivid / seen > 0.5 ? "vivid" : "light";
    return tone + ":" + (ink / n >= 0.7 ? "ink" : ink / n >= 0.3 ? "mixed" : "pale");
  } catch { return null; }
}
async function measureLogo(path) {
  if (logoArt.has(path)) return logoArt.get(path);
  const tryLoad = async (src) => { try { return await loadImg(src); } catch { return null; } };
  const im = (tmdbCors !== false && await tryLoad(img(path, "w185"))) || await tryLoad("/api/img?p=" + encodeURIComponent(path) + "&size=w185");
  return im ? rememberArt(path, analyseLogo(im)) : null;
}
// TMDB serves every SVG logo as a PNG too (same path, .png). Safari can't size an SVG without its own width, which
// left 21 films (The Goonies, Ferris Bueller, Dressed to Kill...) with an invisible 0px title, so always use the PNG.
const logoPng = (path) => (path ? path.replace(/\.svg$/i, ".png") : path);
// Preferences > Theme > Film titles: "logo" (the studio title art, default) or "text" (the name, set in the theme's type).
function LogoTitle({ film }) {
  const [style] = usePref("shelf-title-style", "logo");
  return <LogoTitleArt key={style} film={style === "text" ? { ...film, logo: null } : film} />;
}
function LogoTitleArt({ film: f0 }) {
  const film = f0.logo && /\.svg$/i.test(f0.logo) ? { ...f0, logo: logoPng(f0.logo) } : f0;
  const [state, setState] = useState(film.logo ? "loading" : "failed");
  const [art, setArt] = useState(film.logo ? logoArt.get(film.logo) || null : null);
  // Ask for a readable (CORS) copy when TMDB allows it; if that fails (say an older cached copy that isn't), retry plainly.
  // Ask for the readable (CORS) copy from the first request unless we already know this logo's art or know TMDB won't allow it:
  // then one download is both the picture and its measurement. (Before, an unknown tmdbCors meant a plain load, which couldn't be measured,
  // so the title waited for a second download that queued behind every poster on screen.)
  const [cors, setCors] = useState(tmdbCors !== false && !(film.logo && logoArt.has(film.logo)));
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete) setState(el.naturalWidth > 0 ? "ok" : "failed");
    if (film.logo && !logoArt.has(film.logo)) measureLogo(film.logo).then((a) => a && setArt(a));
  }, []);
  const [tone, page] = (art || ":").split(":");
  // The name shows until the logo has loaded AND we know how to show it, then the logo fades in once.
  // (Before, a black logo could appear, vanish into the dark hero, then pop back white.) Unreadable image: keep the name.
  const show = state === "ok" && !!art && tone !== "empty";
  return (
    <>
      {film.logo && state !== "failed" && tone !== "empty" && (
        <img ref={ref} src={img(film.logo, "w500")} alt={film.name} key={cors ? "c" : "p"} crossOrigin={cors ? "anonymous" : undefined}
          onLoad={(e) => {
            const el = e.currentTarget;
            if (!(el.naturalWidth > 0)) return setState("failed");
            // Read it off the logo we just loaded when the browser allows it: no second download, no wait.
            if (!logoArt.has(film.logo)) { const a = rememberArt(film.logo, analyseLogo(el)); if (a) setArt(a); }
            setState("ok");
          }}
          onError={() => (cors ? setCors(false) : setState("failed"))}
          className={(tone === "dark" ? "logo-dark " : tone === "vivid" ? "logo-vivid " : "") + (page ? "logo-" + page + " " : "") + (show ? "logo-in" : "")}
          style={show ? undefined : { position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />
      )}
      {!show && <span className={film.name.length > 22 ? "long" : undefined}>{film.name}</span>}
    </>
  );
}

function FilmPage({ nav = "in", below = false, onPeek, wanted, deckItem, deckDays = 7, onDeckToggle, film, films, ix, onNight, onBuildAround, allTags, backLabel, onBack, onOpen, onPerson, onUpdate, onLog, onUnlog, onRemove, onPicker, onAddTag, onRemoveTag, onEditCopy, onEditDetails, themeDefs = ALL_THEMES, onAddFeel, seasonDefs = [], onAddSeason, reviews = [], onReview }) {
  const [note, setNote] = useState(film.note);
  const [newTag, setNewTag] = useState(null);
  const [editTags, setEditTags] = useState(false);
  const [editThemes, setEditThemes] = useState(false);
  const [editFeels, setEditFeels] = useState(false);
  const [editSeasons, setEditSeasons] = useState(false);
  const [newSeason, setNewSeason] = useState(null);
  const [newFeel, setNewFeel] = useState(null);
  const plainIds = new Set(THEMES.map((d) => d[0]));
  const plainDefs = themeDefs.filter(([id]) => plainIds.has(id));
  const feelDefs = themeDefs.filter(([id]) => !plainIds.has(id));
  const shownThemes = film.themes.filter((id) => plainDefs.some((d) => d[0] === id));
  const shownFeels = film.themes.filter((id) => feelDefs.some((d) => d[0] === id));
  const createFeel = () => {
    const n = (newFeel || "").trim().replace(/\s+/g, " ");
    if (n && onAddFeel) { const id = onAddFeel(n); if (!film.themes.includes(id)) toggleTheme(id); }
    setNewFeel(null);
  };
  const shownSeasons = (film.seasons || []).filter((id) => seasonDefs.some((d) => d[0] === id));
  const createSeason = () => {
    const n = (newSeason || "").trim().replace(/\s+/g, " ");
    if (n && onAddSeason) { const id = onAddSeason(n); if (!(film.seasons || []).includes(id)) toggleSeasonOf(film, id, onUpdate); }
    setNewSeason(null);
  };
  const [logging, setLogging] = useState(false);
  const toggleTheme = (id) => toggleThemeOf(film, id, onUpdate);
  const [doomed, setDoomed] = useState(null);
  const [armRemove, setArmRemove] = useState(false); // removing takes two taps
  useEffect(() => { if (!armRemove) return; const t = setTimeout(() => setArmRemove(false), 4000); return () => clearTimeout(t); }, [armRemove]);
  const ref = useRef(null);
  useEffect(() => { setNote(film.note); setNewTag(null); setEditTags(false); setEditThemes(false); setNewFeel(null); setDoomed(null); ref.current?.scrollTo(0, 0); }, [film.key]);
  const createTag = () => {
    const t = (newTag || "").trim().replace(/\s+/g, " ");
    if (t) { onAddTag(t); if (!film.rawTags.includes(t)) onUpdate(film.key, { tags: [...film.rawTags, t] }); }
    setNewTag(null);
  };
  const [mountedBelow] = useState(below || stillMount); // a page that appears underneath (going back two levels) shouldn't slide in
  useSwipeBack(ref, onBack);
  const confirmCopies = () => onUpdate(film.key, { copies: film.copies.map(({ id, ...c }) => ({ ...c, id: newId() })), digital: film.digital });

  const today = todayISO();
  const loggedToday = film.lastWatched === today;
  // Scoring partners touches the whole shelf; do it right after the page appears, not before.
  const [pairsWith, setPairsWith] = useState([]);
  useEffect(() => {
    setPairsWith([]);
    if (!ix) return;
    const id = setTimeout(() => setPairsWith(partnersFor(ix, film, 3)), 60);
    return () => clearTimeout(id);
  }, [ix, film.key]);
  const owned = useMemo(() => new Set(films.map((f) => f.tmdb)), [films]);
  const coll = film.collection && COLLECTIONS[film.collection];
  const collOwned = coll ? coll.parts.filter((p) => owned.has(p[0])).length : 0;
  const toggleTag = (t) => onUpdate(film.key, { tags: film.rawTags.includes(t) ? film.rawTags.filter((x) => x !== t) : [...film.rawTags, t] });

  return (
    <div className={stackClass(nav, below, mountedBelow)} ref={ref} role="dialog" aria-label={film.name} aria-hidden={below || undefined}>
      <div className="film-inner">
        <div className="film-hero">
          {film.posterPath && <img className="banner-blur" src={img(film.posterPath, "w92")} alt="" aria-hidden="true" />}
          {film.backdrop && <Banner key={film.backdrop} path={film.backdrop} pos={film.backdropPos} />}
          {film.tmdb && <button className="icon-btn glass banner-edit" onClick={() => onPicker("banner")} aria-label="Change banner"><Icon d={I.image} size={17} sw={2} /></button>}
          <button className="back" onClick={onBack}><Icon d={I.back} size={20} sw={2.4} /><span>{backLabel}</span></button>
        </div>

        <div className="film-head">
          <button onClick={() => onPicker("poster")} aria-label="Change poster" disabled={!film.tmdb}>
            <Poster path={film.posterPath} title={film.name} eager low={["w92", "w185"]} />
          </button>
          <div style={{ minWidth: 0, paddingBottom: 2 }}>
            <FilmTitle key={film.key} film={film} />
            {film.directors.length > 0 && (
              <button className="who" onClick={() => onPerson(film.directors[0])}>
                {peopleLabel(film.directors)}<Icon d={I.chev} size={13} sw={2.4} />
              </button>
            )}
            <div className="meta tnum">
              <span>{film.year}</span>
              {film.runtime && <span>{runtimeLabel(film.runtime)}</span>}
              {film.rating != null && <span className="accent rating">{stars(film.rating)}</span>}
            </div>
            <ScoreLine tmdbId={film.tmdb} />
            <TrailerLink tmdbId={film.tmdb} />
          </div>
        </div>

        <div className="film-body">
          <div className="btn-row">
            <button className={"btn " + (loggedToday ? "btn-done" : "btn-primary")} onClick={() => setLogging(true)}>
              {loggedToday ? <><Icon d={I.check} size={16} sw={2.6} />Watched today</> : "Log a watch"}
            </button>
            <button className={"btn " + (deckItem ? "btn-done deck-on" : "btn-outline")} aria-pressed={!!deckItem} onClick={() => onDeckToggle(film)}>
              <Icon d={deckItem ? I.check : I.plus} size={16} sw={2.6} />On deck
            </button>
          </div>
          {deckItem && <div className="deck-hint">{deckItem.tonight ? "Pinned for tonight. " : `On deck until ${deckUntil(deckItem, deckDays)}. `}Tap again to take it off.</div>}

          <Synopsis film={film} onUpdate={onUpdate} />

          <section>
            <div className="stat-head" style={{ marginBottom: 8 }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>On your shelf</h2>
              <button className="link" onClick={() => onEditCopy(null)}>Add a copy</button>
            </div>
            {film.copiesSuggested && (
              <div className="suggest">
                <span>Filled in from your Letterboxd note, “{film.edition.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").trim()}”. Check these, then confirm.</span>
                <button className="link" onClick={confirmCopies}>Looks right</button>
              </div>
            )}
            {film.copies.length === 0 && <div className="muted" style={{ fontSize: 15, padding: "6px 0" }}>No copy details yet. Add the format, label and edition you own.</div>}
            {film.copies.map((c) => (
              <button key={c.id} className="list-row copy-row" onClick={() => onEditCopy(c)}>
                <span className={"fmt" + (c.format ? "" : " unknown")}>{c.format || "Format?"}</span>
                <span className="grow" style={{ whiteSpace: "normal" }}>
                  {copyLine(c)}
                  {(c.note || c.region || c.code || c.price != null || c.purchased) && (
                    <span className="muted" style={{ display: "block", fontSize: 13, marginTop: 2 }}>
                      {[c.note, c.region && "Region " + c.region, c.code && `${c.code} code${c.codeRedeemed ? ", redeemed" : ", not redeemed"}`, c.purchased && fmtDate(c.purchased), c.price != null && c.price !== "" && money(c.price)].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </span>
                <span className="chev"><Icon d={I.chev} size={14} sw={2.4} /></span>
              </button>
            ))}
          </section>

          <div className="digital-row">
            <span className="field-label" style={{ margin: 0 }}>Digital</span>
            <div className="tag-row">
              {[null, ...DIGITAL_QUALITIES].map((q) => (
                <button key={q || "none"} className={"chip" + ((film.digital || null) === q ? " on" : "")} aria-pressed={(film.digital || null) === q}
                  onClick={() => onUpdate(film.key, { digital: q })}>{q || "None"}</button>
              ))}
            </div>
          </div>

          {onReview && <FilmReviews film={film} reviews={reviews} onOpen={onReview} />}

          {film.directors.length > 0 && <DirectorCard film={film} films={films} onOpen={onOpen} onPerson={onPerson} onPeek={onPeek} wanted={wanted} />}

          <dl className="dl">
            <div><dt>Last watched</dt><dd className="tnum">{film.lastWatched ? fmtDate(film.lastWatched) : "Never logged"}</dd></div>
            {film.views.length > 1 && <div><dt>Watched</dt><dd className="tnum">{film.views.length} times</dd></div>}
            {film.dop[0] && <div><dt>Cinematography</dt><dd><button onClick={() => onPerson(film.dop[0])}>{film.dop[0]}</button></dd></div>}
            {film.music.length > 0 && <div><dt>Music</dt><dd><button onClick={() => onPerson(film.music[0])}>{peopleLabel(film.music)}</button></dd></div>}
            {film.cast.length > 0 && <div><dt>Starring</dt><dd>{film.cast.join(", ")}</dd></div>}
            {coll && coll.parts.length > 1 && <div><dt>Series</dt><dd>{coll.name.replace(/ Collection$/, "")} · {collOwned} of {coll.parts.length} owned</dd></div>}
          </dl>

          <div>
            <div className="stat-head" style={{ marginBottom: 8 }}>
              <span className="section-label" style={{ margin: 0 }}>Tags</span>
              {allTags.some(([k]) => !TAGS[k]) && (
                <button className="link" style={{ fontSize: 14 }} onClick={() => { setEditTags(!editTags); setDoomed(null); }}>{editTags ? "Done" : "Edit tags"}</button>
              )}
            </div>
            <div className="tag-row">
              {allTags.map(([k, l]) => {
                const custom = !TAGS[k];
                if (editTags && custom) {
                  const armed = doomed === k;
                  return (
                    <button key={k} className="chip chip-x" style={armed ? { borderColor: "var(--danger)", color: "var(--danger)" } : null}
                      aria-label={armed ? `Delete the tag ${l} from every film` : `Delete the tag ${l}`}
                      onClick={() => (armed ? (onRemoveTag(k), setDoomed(null)) : setDoomed(k))}>
                      {armed ? `Delete "${l}"?` : l}<Icon d={I.close} size={12} sw={2.6} />
                    </button>
                  );
                }
                return <button key={k} className={"chip" + (film.tags.includes(k) ? " on" : "")} aria-pressed={film.tags.includes(k)} onClick={() => toggleTag(k)} disabled={editTags}>{l}</button>;
              })}
              {editTags ? null : newTag == null
                ? <button className="chip chip-x" style={{ color: "var(--accent-text)", borderStyle: "dashed" }} onClick={() => setNewTag("")}><Icon d={I.plus} size={13} sw={2.6} />New tag</button>
                : (
                  <form onSubmit={(e) => { e.preventDefault(); createTag(); }} style={{ display: "flex", gap: 6 }}>
                    <input className="field" style={{ height: 32, width: 170, fontSize: 15 }} value={newTag} onChange={(e) => setNewTag(e.target.value)}
                      onBlur={createTag} placeholder="Watch with Dad" aria-label="New tag name" autoFocus maxLength={32} />
                  </form>
                )}
            </div>
          </div>

          <div>
            <div className="stat-head" style={{ marginBottom: 8 }}>
              <span className="section-label" style={{ margin: 0 }}>Feels</span>
              <button className="link" style={{ fontSize: 14 }} onClick={() => { setEditFeels(!editFeels); setNewFeel(null); }}>{editFeels ? "Done" : shownFeels.length ? "Edit feels" : "Add feels"}</button>
            </div>
            <div className="tag-row">
              {(editFeels ? feelDefs : feelDefs.filter(([id]) => film.themes.includes(id))).map(([id, label]) => {
                const on = film.themes.includes(id);
                return editFeels
                  ? <button key={id} className={"chip" + (on ? " on" : "")} aria-pressed={on} onClick={() => toggleTheme(id)}>{label}</button>
                  : <span key={id} className="chip theme-chip">{label}</span>;
              })}
              {editFeels && onAddFeel && (newFeel == null
                ? <button className="chip" onClick={() => setNewFeel("")}>+ New feel</button>
                : <form style={{ display: "inline-flex" }} onSubmit={(e) => { e.preventDefault(); createFeel(); }}>
                    <input className="field" style={{ height: 34, fontSize: 15, width: 150 }} value={newFeel} onChange={(e) => setNewFeel(e.target.value)} autoFocus maxLength={32} placeholder="Feel name" aria-label="New feel name" onBlur={createFeel} />
                  </form>)}
              {!editFeels && shownFeels.length === 0 && <span className="muted" style={{ fontSize: 14 }}>None yet. Feels feed the Feel filter and Home shelves.</span>}
            </div>
          </div>

          <div>
            <div className="stat-head" style={{ marginBottom: 8 }}>
              <span className="section-label" style={{ margin: 0 }}>Season</span>
              <button className="link" style={{ fontSize: 14 }} onClick={() => { setEditSeasons(!editSeasons); setNewSeason(null); }}>{editSeasons ? "Done" : shownSeasons.length ? "Edit seasons" : "Add seasons"}</button>
            </div>
            <div className="tag-row">
              {(editSeasons ? seasonDefs : seasonDefs.filter(([id]) => (film.seasons || []).includes(id))).map(([id, label]) => {
                const on = (film.seasons || []).includes(id);
                return editSeasons
                  ? <button key={id} className={"chip" + (on ? " on" : "")} aria-pressed={on} onClick={() => toggleSeasonOf(film, id, onUpdate)}>{label}</button>
                  : <span key={id} className="chip theme-chip">{label}</span>;
              })}
              {editSeasons && onAddSeason && (newSeason == null
                ? <button className="chip" onClick={() => setNewSeason("")}>+ New season</button>
                : <form style={{ display: "inline-flex" }} onSubmit={(e) => { e.preventDefault(); createSeason(); }}>
                    <input className="field" style={{ height: 34, fontSize: 15, width: 150 }} value={newSeason} onChange={(e) => setNewSeason(e.target.value)} autoFocus maxLength={32} placeholder="Season name" aria-label="New season name" onBlur={createSeason} />
                  </form>)}
              {!editSeasons && shownSeasons.length === 0 && <span className="muted" style={{ fontSize: 14 }}>None yet. Season is when you want to watch it, and feeds the Season filter.</span>}
            </div>
          </div>

          <div>
            <div className="stat-head" style={{ marginBottom: 8 }}>
              <span className="section-label" style={{ margin: 0 }}>Themes</span>
              <button className="link" style={{ fontSize: 14 }} onClick={() => setEditThemes(!editThemes)}>{editThemes ? "Done" : shownThemes.length ? "Edit themes" : "Add themes"}</button>
            </div>
            <div className="tag-row">
              {(editThemes ? plainDefs : plainDefs.filter(([id]) => film.themes.includes(id))).map(([id, label]) => {
                const on = film.themes.includes(id);
                return editThemes
                  ? <button key={id} className={"chip" + (on ? " on" : "")} aria-pressed={on} onClick={() => toggleTheme(id)}>{label}</button>
                  : <span key={id} className="chip theme-chip">{label}</span>;
              })}
              {!editThemes && shownThemes.length === 0 && <span className="muted" style={{ fontSize: 14 }}>None yet. Themes feed the filters and Home shelves.</span>}
            </div>
          </div>

          <div>
            <label className="section-label" htmlFor="notes">Notes</label>
            <textarea id="notes" className="notes" value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== film.note && onUpdate(film.key, { note })}
              placeholder="Edition details, upgrade plans, who borrowed it" />
          </div>

          {pairsWith.length > 0 && (
            <section>
              <div className="stat-head" style={{ marginBottom: 4 }}>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Double it up</h2>
                <button className="link" style={{ fontSize: 14 }} onClick={() => onBuildAround(film)}>All partners</button>
              </div>
              {pairsWith.map((p) => {
                const other = p.a.key === film.key ? p.b : p.a;
                return (
                  <button key={p.key} className="film-row" style={{ padding: "6px 0" }} onClick={() => onNight(p)}>
                    <Poster path={other.posterPath} title={other.name} size="w92" className="thumb" />
                    <span className="body">
                      <span className="title">{other.name} <span className="muted tnum" style={{ fontSize: 14 }}>{other.year}</span></span>
                      <span className="meta"><span className="who">{reasonLine(p, 2)}</span></span>
                    </span>
                  </button>
                );
              })}
            </section>
          )}

          {film.tmdb && <StreamingLike key={film.key} film={film} films={films} ix={ix} />}

          <div style={{ display: "flex", gap: 22, flexWrap: "wrap", alignItems: "center" }}>
            <button className="link" onClick={onEditDetails}>Edit details</button>
            <button className="danger" onClick={() => (armRemove ? (onRemove(film), onBack()) : setArmRemove(true))}>
              {armRemove ? "Tap again to remove it" : "Remove from collection"}
            </button>
          </div>
        </div>
      </div>
      {logging && <LogSheet film={film} onLog={onLog} onUnlog={onUnlog} onClose={() => setLogging(false)} />}
    </div>
  );
}

// ─── LOG A WATCH ────────────────────────────────────────────────────────
// Half-star rating: each star is two tap targets (left half, right half).
function StarPicker({ value, onChange }) {
  const star = <path d="M12 2.8l2.75 5.9 6.45.75-4.78 4.4 1.3 6.37L12 17.02 6.28 20.2l1.3-6.37L2.8 9.45l6.45-.75Z" />;
  return (
    <div className="stars-pick" role="group" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = value == null ? 0 : Math.max(0, Math.min(1, value - (n - 1)));
        return (
          <span key={n} className="star-cell">
            <svg viewBox="0 0 24 24" className="star-bg" aria-hidden="true">{star}</svg>
            <svg viewBox="0 0 24 24" className="star-fg" aria-hidden="true" style={{ clipPath: `inset(0 ${100 - fill * 100}% 0 0)` }}>{star}</svg>
            {[n - 0.5, n].map((v, i) => (
              <button key={v} className={"star-hit " + (i ? "r" : "l")} aria-label={`${v} stars`} aria-pressed={value === v}
                onClick={() => onChange(value === v ? null : v)} />
            ))}
          </span>
        );
      })}
    </div>
  );
}

function LogSheet({ film, onLog, onUnlog, onClose }) {
  const today = todayISO();
  const yesterday = new Date(Date.now() - 864e5).toLocaleDateString("en-CA");
  const [date, setDate] = useState(today);
  const [rating, setRating] = useState(film.rating ?? null);
  const [words, setWords] = useState("");
  const watched = film.diary.slice().reverse();
  const already = film.diary.some((e) => e.date === date);
  return (
    <Sheet title="Log a watch" onClose={onClose} left={<button className="left" onClick={onClose}>Cancel</button>} right={<span />}
      foot={<button className="btn btn-primary" onClick={() => { onLog(film.key, date, rating, words); onClose(); }}>{already ? "Update this watch" : "Log watch"}</button>}>
      <div className="muted" style={{ fontSize: 14, marginTop: -4 }}>{film.name} ({film.year})</div>
      <section className="stat-section" style={{ gap: 8 }}>
        <span className="field-label" style={{ margin: 0 }}>Watched on</span>
        <div className="tag-row">
          <button className={"chip" + (date === today ? " on" : "")} onClick={() => setDate(today)}>Today</button>
          <button className={"chip" + (date === yesterday ? " on" : "")} onClick={() => setDate(yesterday)}>Yesterday</button>
          <label className={"chip date-chip" + (date !== today && date !== yesterday ? " on" : "")}>
            {date !== today && date !== yesterday ? fmtDate(date) : "Pick a date"}
            <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Pick a date" />
          </label>
        </div>
      </section>
      <section className="stat-section" style={{ gap: 8 }}>
        <div className="stat-head">
          <span className="field-label" style={{ margin: 0 }}>Rating</span>
          <span className="muted tnum" style={{ fontSize: 13 }}>{rating == null ? "Not rated" : rating + " / 5"}</span>
        </div>
        <StarPicker value={rating} onChange={setRating} />
        <span className="muted" style={{ fontSize: 12 }}>Tap the left or right side of a star for halves. Tap your rating again to clear it. This becomes the film's rating in the app.</span>
      </section>
      <section className="stat-section" style={{ gap: 8 }}>
        <label className="field-label" style={{ margin: 0 }} htmlFor="log-words">A few words</label>
        <textarea id="log-words" className="notes review-input short" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Optional. Saved as a review draft for Letterboxd." />
      </section>
      {watched.length > 0 && (
        <section className="stat-section" style={{ gap: 0 }}>
          <span className="field-label">Logged here</span>
          {watched.map((e) => (
            <div key={e.date} className="list-row">
              <span className="grow tnum">{fmtDate(e.date)}{e.rating != null && <span className="accent"> · {stars(e.rating)}</span>}</span>
              <button style={{ fontSize: 14, color: "var(--danger)" }} onClick={() => onUnlog(film.key, e.date)}>Remove</button>
            </div>
          ))}
        </section>
      )}
    </Sheet>
  );
}

// Poster and banner art from TMDB. Posters: English first, then textless. Banners: textless first.
function PosterPicker({ film, startTab = "poster", onPick, onClose }) {
  const [tab, setTab] = useState(startTab);
  const [art, setArt] = useState(null);
  const [error, setError] = useState("");
  const [shown, setShown] = useState(32);
  useEffect(() => {
    let dead = false;
    tmdb(`/${film.tmdbType || "movie"}/${film.tmdb}/images`)
      .then((res) => {
        if (dead) return;
        const byVotes = (a, b) => b.vote_average - a.vote_average || b.vote_count - a.vote_count;
        const pRank = (p) => (p.iso_639_1 === "en" ? 0 : p.iso_639_1 == null ? 1 : 2);
        const bRank = (p) => (p.iso_639_1 == null ? 0 : p.iso_639_1 === "en" ? 1 : 2);
        setArt({
          poster: (res.posters || []).slice().sort((a, b) => pRank(a) - pRank(b) || byVotes(a, b)),
          banner: (res.backdrops || []).slice().sort((a, b) => bRank(a) - bRank(b) || byVotes(a, b)),
          logo: (res.logos || []).slice().sort((a, b) => pRank(a) - pRank(b) || byVotes(a, b)),
        });
      })
      .catch((e) => !dead && setError(e.message));
    return () => { dead = true; };
  }, [film.tmdb, film.tmdbType]);
  useEffect(() => setShown(tab === "poster" ? 32 : 16), [tab]);
  const list = art ? art[tab] : null;
  const current = tab === "poster" ? film.posterPath : tab === "logo" ? film.logo : film.backdrop;
  const custom = tab === "poster" ? film.customPoster : tab === "logo" ? film.customLogo : film.customBackdrop;
  const badge = (p) => (p.iso_639_1 == null ? "No text" : p.iso_639_1 === "en" ? null : p.iso_639_1.toUpperCase());
  const noun = tab === "poster" ? "posters" : tab === "logo" ? "title logos" : "banners";

  return (
    <Sheet title={tab === "poster" ? "Choose a poster" : tab === "logo" ? "Choose a title" : "Choose a banner"} onClose={onClose} tall
      left={custom ? <button className="left" onClick={() => onPick(tab, null)}>Use default</button> : null}>
      <div className="seg" role="tablist" aria-label="Artwork">
        {[["poster", "Poster"], ["banner", "Banner"], ["logo", "Title"]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === "banner" && film.backdrop && (
        <div className="banner-preview">
          <img src={img(film.backdrop, "w780")} alt="" style={{ objectPosition: "center " + film.backdropPos }} />
          <div className="seg banner-pos" role="group" aria-label="Banner framing">
            {[["top", "Top"], ["center", "Middle"], ["bottom", "Bottom"]].map(([k, l]) => (
              <button key={k} className={film.backdropPos === k ? "on" : ""} aria-pressed={film.backdropPos === k} onClick={() => onPick("pos", k)}>{l}</button>
            ))}
          </div>
        </div>
      )}
      <div className="muted" style={{ fontSize: 13, marginTop: -4 }}>
        {list ? `${list.length} ${noun} on TMDB. ${tab === "poster" ? "English first, then textless." : tab === "logo" ? "Or skip the logo and show the name as text." : "Textless first, which suits the banner best."}` : error ? "" : "Loading artwork…"}
      </div>
      {error && <div className="empty">Couldn't load artwork: {error}</div>}
      {list && list.length === 0 && <div className="empty">TMDB has no {noun} for this film yet.</div>}
      {list && tab === "logo" && (
        <button className={"picker-item logo-text" + (film.customLogo === "none" ? " on" : "")} aria-pressed={film.customLogo === "none"} onClick={() => onPick("logo", "none")}>
          <span>{film.name}</span><em>Text only</em>
          {film.customLogo === "none" && <span className="picker-check"><Icon d={I.check} size={12} sw={3} /></span>}
        </button>
      )}
      {list && list.length > 0 && (
        <div className={tab === "poster" ? "picker-grid" : "picker-grid wide"}>
          {list.slice(0, shown).map((p) => {
            const on = p.file_path === current;
            return (
              <button key={p.file_path} className={"picker-item" + (on ? " on" : "")} aria-pressed={on} aria-label={tab === "poster" ? "Use this poster" : tab === "logo" ? "Use this title logo" : "Use this banner"} onClick={() => onPick(tab, p.file_path)}>
                {tab === "poster" ? <Poster path={p.file_path} size="w185" />
                  : tab === "logo" ? <span className="logo-thumb"><img src={img(logoPng(p.file_path), "w300")} alt="" loading="lazy" /></span>
                  : <img className="banner-thumb" src={img(p.file_path, "w300")} alt="" loading="lazy" />}
                {badge(p) && <span className="picker-badge">{badge(p)}</span>}
                {on && <span className="picker-check"><Icon d={I.check} size={12} sw={3} /></span>}
              </button>
            );
          })}
        </div>
      )}
      {list && shown < list.length && <button className="btn btn-outline" onClick={() => setShown(shown + (tab === "poster" ? 32 : 16))}>Show more {noun}</button>}
    </Sheet>
  );
}

// ─── EDIT A COPY ────────────────────────────────────────────────────────
function CopySheet({ film, copy, labels, onNewLabel, onSave, onClose }) {
  const [allLabels, setAllLabels] = useState(false);
  const [newLabel, setNewLabel] = useState(null);
  const isNew = !copy;
  const [c, setC] = useState(() => copy ? { ...copy, package: pkgsOf(copy), price: copy.price ?? "" } : { id: newId(), format: "", package: [], label: "", region: "", purchased: "", price: "", note: "" });
  const set = (k, v) => setC((x) => ({ ...x, [k]: v }));
  const clean = (x) => {
    const out = { ...x, id: x.id.startsWith("s") ? newId() : x.id, label: canonicalLabel((x.label || "").trim()), note: (x.note || "").trim() };
    const n = parseFloat(String(x.price).replace(/[$,]/g, ""));
    if (isNaN(n)) delete out.price; else out.price = n;
    if (!out.purchased) delete out.purchased;
    if (!out.region || isDigital(out)) delete out.region;
    if (isDigital(out)) { out.package = []; delete out.code; delete out.codeRedeemed; }
    if (!out.code) { delete out.code; delete out.codeRedeemed; }
    return out;
  };
  const others = film.copies.map((x) => (x.id.startsWith("s") ? { ...x, id: newId() } : x));
  const save = () => {
    const list = isNew ? [...others, clean(c)] : film.copies.map((x) => (x.id === copy.id ? clean(c) : x.id.startsWith("s") ? { ...x, id: newId() } : x));
    onSave(list);
  };
  const remove = () => onSave(film.copies.filter((x) => x.id !== copy.id).map((x) => (x.id.startsWith("s") ? { ...x, id: newId() } : x)));
  const Chips = ({ k, opts, allowNone }) => (
    <div className="tag-row">
      {opts.map((o) => (
        <button key={o} type="button" className={"chip" + (c[k] === o ? " on" : "")} aria-pressed={c[k] === o}
          onClick={() => set(k, c[k] === o && allowNone ? "" : o)}>{o}</button>
      ))}
    </div>
  );
  return (
    <Sheet title={isNew ? "Add a copy" : "Edit copy"} onClose={onClose} tall
      left={<button className="left" onClick={onClose}>Cancel</button>}
      right={<button className="right" onClick={save}>Save</button>}
      foot={!isNew && <button className="btn btn-outline" style={{ color: "var(--danger)" }} onClick={remove}>Delete this copy</button>}>
      <div className="muted" style={{ fontSize: 14, marginTop: -4 }}>{film.name} ({film.year})</div>
      <div><span className="field-label">Format</span><Chips k="format" opts={FORMATS.filter((x) => !/^Digital/.test(x))} allowNone /></div>
      {isDigital(c) ? null : (
        <div>
          <span className="field-label">Package <span className="muted">· pick all that apply</span></span>
          <div className="tag-row">
            {PACKAGES.map((o) => {
              const on = o === "Standard" ? !c.package.length : c.package.includes(o);
              const toggle = () => set("package", o === "Standard" ? [] : PACKAGES.filter((p) => p !== "Standard" && (p === o ? !on : c.package.includes(p))));
              return <button key={o} type="button" className={"chip" + (on ? " on" : "")} aria-pressed={on} onClick={toggle}>{o}</button>;
            })}
          </div>
        </div>
      )}
      <div>
        <span className="field-label">Label or distributor</span>
        <div className="tag-row">
          {(() => {
            const pool = c.label && !labels.includes(c.label) ? [c.label, ...labels] : labels;
            const shown = allLabels ? pool : pool.filter((l, i) => i < 12 || l === c.label);
            return (
              <>
                {shown.map((l) => (
                  <button key={l} type="button" className={"chip" + (c.label === l ? " on" : "")} aria-pressed={c.label === l} onClick={() => set("label", c.label === l ? "" : l)}>{l}</button>
                ))}
                {!allLabels && pool.length > shown.length && <button type="button" className="chip" style={{ color: "var(--accent-text)" }} onClick={() => setAllLabels(true)}>All {pool.length}</button>}
              </>
            );
          })()}
          {newLabel == null ? (
            <button type="button" className="chip chip-x" style={{ color: "var(--accent-text)", borderStyle: "dashed" }} onClick={() => setNewLabel("")}><Icon d={I.plus} size={13} sw={2.6} />New label</button>
          ) : (
            <form style={{ display: "flex" }} onSubmit={(e) => { e.preventDefault(); e.currentTarget.querySelector("input").blur(); }}>
              <input id="copy-label" className="field" style={{ height: 32, width: 190, fontSize: 15 }} value={newLabel} onChange={(e) => setNewLabel(e.target.value)} autoFocus maxLength={40}
                placeholder="e.g. Powerhouse Films" aria-label="New label name"
                onBlur={() => { const n = canonicalLabel(newLabel.trim().replace(/\s+/g, " ")); if (n) { onNewLabel(n); set("label", n); } setNewLabel(null); }} />
            </form>
          )}
        </div>
      </div>
      {isDigital(c) ? null : <div><span className="field-label">Region</span><Chips k="region" opts={REGIONS} allowNone /></div>}
      {c.format && !isDigital(c) && (
        <div>
          <span className="field-label">Digital code in the case</span>
          <div className="tag-row">
            <Chips k="code" opts={CODE_QUALITIES} allowNone />
            {c.code && (
              <button type="button" className={"chip" + (c.codeRedeemed ? " on" : "")} aria-pressed={!!c.codeRedeemed} onClick={() => set("codeRedeemed", !c.codeRedeemed)}>
                {c.codeRedeemed ? "Redeemed" : "Not redeemed"}
              </button>
            )}
          </div>
        </div>
      )}
      <div style={{ display: "flex", gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <label className="field-label" htmlFor="copy-date">Bought on</label>
          <input id="copy-date" className="field" type="date" value={c.purchased || ""} onChange={(e) => set("purchased", e.target.value)} />
        </div>
        <div style={{ width: 120, flexShrink: 0 }}>
          <label className="field-label" htmlFor="copy-price">Price paid</label>
          <input id="copy-price" className="field" inputMode="decimal" value={c.price} onChange={(e) => set("price", e.target.value)} placeholder="$34.99" />
        </div>
      </div>
      <div>
        <label className="field-label" htmlFor="copy-note">Note</label>
        <input id="copy-note" className="field" value={c.note || ""} onChange={(e) => set("note", e.target.value)} placeholder="Spine #1127, slipcover, signed…" />
      </div>
    </Sheet>
  );
}

// ─── EDIT DETAILS: rating override, fix the TMDB match ─────────────────
const MATCH_FIELDS = ["tmdb", "runtime", "genres", "directors", "dop", "music", "cast", "countries", "lang", "keywords", "collection", "poster", "backdrop", "logo"];
function DetailsSheet({ film, onUpdate, onClose }) {
  const [rating, setRating] = useState(film.ratingSet ? String(film.rating ?? "none") : "lb");
  const [q, setQ] = useState(film.name);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!searching || q.trim().length < 2) return;
    let dead = false;
    const t = setTimeout(() => {
      tmdb("/search/movie", { query: q.trim() }).then((r) => !dead && setResults((r.results || []).slice(0, 8))).catch((e) => !dead && setError(e.message));
    }, 300);
    return () => { dead = true; clearTimeout(t); };
  }, [q, searching]);

  const saveRating = (v) => {
    setRating(v);
    onUpdate(film.key, { rating: v === "lb" ? undefined : v === "none" ? null : parseFloat(v) });
  };
  const pick = async (r) => {
    setBusy(true); setError("");
    try {
      const d = await tmdb(`/movie/${r.id}`, { append_to_response: "credits,images,keywords", include_image_language: "en,null" });
      const shaped = shapeTmdbMovie(d);
      const match = Object.fromEntries(MATCH_FIELDS.map((k) => [k, shaped[k] ?? null]));
      onUpdate(film.key, { match, poster: undefined });
      onClose();
    } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Sheet title="Edit details" onClose={onClose} tall>
      <div>
        <label className="field-label" htmlFor="rating-sel">Your rating</label>
        <select id="rating-sel" className="field" value={rating} onChange={(e) => saveRating(e.target.value)}>
          <option value="lb">{film.lbRating != null ? `From Letterboxd (${film.lbRating} stars)` : "From Letterboxd (not rated)"}</option>
          {[5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5].map((r) => <option key={r} value={String(r)}>{r} stars</option>)}
          <option value="none">Not rated</option>
        </select>
      </div>
      <div>
        <span className="field-label">Film data</span>
        <div className="list-row" style={{ borderTop: "0.5px solid var(--rule)" }}>
          <span className="grow" style={{ whiteSpace: "normal" }}>
            Matched to TMDB #{film.tmdb || "none"}{film.directors[0] ? ` · ${film.directors[0]}` : ""}{film.runtime ? ` · ${runtimeLabel(film.runtime)}` : ""}
          </span>
        </div>
        <div style={{ display: "flex", gap: 18, marginTop: 10 }}>
          {!searching && <button className="link" onClick={() => setSearching(true)}>Wrong film? Fix the match</button>}
          {film.matched && <button className="link" onClick={() => { onUpdate(film.key, { match: undefined, poster: undefined }); onClose(); }}>Undo my fix</button>}
        </div>
      </div>
      {searching && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <input className="field" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search TMDB" autoFocus />
          {(results || []).map((r) => (
            <button key={r.id} className="result" disabled={busy} onClick={() => pick(r)}>
              <Poster path={r.poster_path} title={r.title} size="w92" />
              <div style={{ minWidth: 0 }}>
                <div className="t">{r.title}</div>
                <div className="s">{(r.release_date || "").slice(0, 4) || "Year unknown"}{r.id === film.tmdb ? " · current match" : ""}</div>
              </div>
            </button>
          ))}
          {results && results.length === 0 && <div className="muted" style={{ fontSize: 14 }}>No matches on TMDB.</div>}
        </div>
      )}
      {error && <div style={{ color: "var(--danger)", fontSize: 14 }}>{error}</div>}
      <p className="foot">Your title, year, copies, tags and notes stay as they are. Only the poster, credits and other TMDB data change.</p>
    </Sheet>
  );
}

// ─── ADD FILM ───────────────────────────────────────────────────────────
function AddSheet({ prefill, existing, onAdd, onClose }) {
  const [q, setQ] = useState(prefill?.name || "");
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [chosen, setChosen] = useState(null);
  const [manual, setManual] = useState(false);
  const [year, setYear] = useState(prefill?.year || "");
  const [edition, setEdition] = useState(prefill?.label || "");
  const [rating, setRating] = useState("");
  const [saving, setSaving] = useState(false);
  // Scanning a disc: the barcode's retail title fills the search, its format/label/packaging fill the edition,
  // and an exact title match is picked for you, so most scans are scan, check, "Add to shelf".
  const [scan, setScan] = useState(prefill?.scan ? "camera" : null); // null | "camera" | "looking" | { code, retail, title }
  const autoPick = useRef(null);
  const onCode = async (code) => {
    setScan("looking"); setError("");
    try {
      const hit = await lookupUpc(code);
      const { editionFrom } = await import("./scan.js");
      setManual(false); setChosen(null);
      autoPick.current = hit.title;
      setQ(hit.title); setEdition(editionFrom(hit));
      setScan({ code, retail: hit.retail || "", title: hit.title, format: hit.format || "", label: hit.label || "" });
    } catch (e) { setScan(null); setError(e.message + " You can still search by title."); }
  };

  useEffect(() => {
    if (manual || chosen || q.trim().length < 2) { setResults(null); return; }
    let dead = false;
    const t = setTimeout(() => {
      tmdb("/search/movie", { query: q.trim() })
        .then((r) => {
          if (dead) return;
          const list = (r.results || []).slice(0, 8);
          setResults(list); setError("");
          // After a scan: if TMDB's top hit is the same title, choose it (the poster and year are there to check).
          const want = autoPick.current; autoPick.current = null;
          const norm = (x) => String(x || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
          if (want && list[0] && norm(list[0].title) === norm(want)) setChosen(list[0]);
        })
        .catch((e) => !dead && setError(e.message));
    }, 300);
    return () => { dead = true; clearTimeout(t); };
  }, [q, manual, chosen]);

  const dupe = (name, yr, id) => existing.some((f) => (id && f.tmdb === id) || (f.name === name && f.year === yr));
  const base = () => ({ edition: edition.trim(), rating: rating === "" ? null : parseFloat(rating), lastWatched: null });

  const save = async () => {
    if (manual) {
      if (!q.trim()) return setError("Enter a title.");
      if (!/^\d{4}$/.test(year.trim())) return setError("Enter a four-digit release year.");
      if (dupe(q.trim(), year.trim())) return setError("This film is already on your shelf.");
      onAdd({ name: q.trim(), year: year.trim(), ...base() });
      return onClose();
    }
    const yr = (chosen.release_date || "").slice(0, 4);
    if (dupe(chosen.title, yr, chosen.id)) return setError("This film is already on your shelf.");
    setSaving(true);
    let details = { tmdb: chosen.id, poster: chosen.poster_path || undefined, backdrop: chosen.backdrop_path || undefined };
    try {
      const d = await tmdb(`/movie/${chosen.id}`, { append_to_response: "credits,images,keywords", include_image_language: "en,null" });
      details = shapeTmdbMovie(d);
    } catch {}
    onAdd({ name: chosen.title, year: yr, ...details, ...base() });
    if (scan?.code) rememberUpc(scan.code, { key: chosen.title + "|" + yr, title: scan.title, format: scan.format, label: scan.label }); // store mode knows this disc now
    onClose();
  };

  const form = (
    <>
      <div>
        <label className="field-label" htmlFor="edition">Edition</label>
        <input id="edition" className="field" value={edition} onChange={(e) => setEdition(e.target.value)} placeholder="e.g. Criterion 4K, steelbook" />
      </div>
      <div>
        <label className="field-label" htmlFor="rating">Your rating</label>
        <select id="rating" className="field" value={rating} onChange={(e) => setRating(e.target.value)}>
          <option value="">Not rated</option>
          {[5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5].map((r) => <option key={r} value={r}>{r} stars</option>)}
        </select>
      </div>
    </>
  );

  return (
    <Sheet title="Add a film" onClose={onClose} tall
      left={<button className="left" onClick={onClose}>Cancel</button>} right={<span />}
      foot={(chosen || manual) && <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? "Adding…" : "Add to shelf"}</button>}>
      {scan === "camera" ? (
        <>
          <CameraScan onCode={onCode} onError={(m) => { setScan(null); setError(m); }} />
          <button className="link" style={{ alignSelf: "flex-start" }} onClick={() => setScan(null)}>Type a title instead</button>
        </>
      ) : scan === "looking" ? (
        <div className="muted" style={{ padding: "8px 0", fontSize: 15 }}>Looking up that barcode…</div>
      ) : chosen ? (
        <>
          {scan?.retail && <div className="muted" style={{ fontSize: 13 }}>Scanned: {scan.retail}</div>}
          <div className="result">
            <Poster path={chosen.poster_path} title={chosen.title} size="w92" />
            <div style={{ flex: 1 }}><div className="t">{chosen.title}</div><div className="s">{(chosen.release_date || "").slice(0, 4)}</div></div>
            <button className="link" onClick={() => setChosen(null)}>Change</button>
          </div>
          {form}
        </>
      ) : (
        <>
          <div>
            <label className="field-label" htmlFor="title">{manual ? "Title" : "Search TMDB"}</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input id="title" className="field" style={{ flex: 1 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="The Conversation" autoFocus={!prefill?.scan} />
              {!manual && <button className="btn btn-outline add-scan" onClick={() => { setError(""); setScan("camera"); }} aria-label="Scan a barcode"><Icon d={I.scan} size={20} sw={2} />Scan</button>}
            </div>
            {scan?.retail && <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>Scanned: {scan.retail}{edition ? " · edition set to " + edition : ""}</div>}
          </div>
          {manual ? (
            <>
              <div>
                <label className="field-label" htmlFor="year">Year</label>
                <input id="year" className="field" value={year} onChange={(e) => setYear(e.target.value)} placeholder="1974" inputMode="numeric" />
              </div>
              {form}
            </>
          ) : (
            <div>
              {results && results.length === 0 && <div className="empty" style={{ padding: "12px 0" }}>No matches on TMDB.</div>}
              {(results || []).map((r) => (
                <button key={r.id} className="result" onClick={() => { setChosen(r); setError(""); }}>
                  <Poster path={r.poster_path} title={r.title} size="w92" />
                  <div style={{ minWidth: 0 }}>
                    <div className="t">{r.title}</div>
                    <div className="s">{(r.release_date || "").slice(0, 4) || "Year unknown"}{dupe(r.title, (r.release_date || "").slice(0, 4), r.id) ? " · already on your shelf" : ""}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
          <button className="link" style={{ alignSelf: "flex-start" }} onClick={() => { setManual(!manual); setError(""); }}>
            {manual ? "Search TMDB instead" : "Can't find it? Add it by hand"}
          </button>
        </>
      )}
      {error && <div style={{ color: "var(--danger)", fontSize: 14 }}>{error}</div>}
    </Sheet>
  );
}

// ─── STATS ──────────────────────────────────────────────────────────────
function Bars({ data, height, sel, setSel, label }) {
  const max = Math.max(...data.map((d) => d.n), 1);
  return (
    <>
      <div className="bars" role="group" aria-label={label} style={{ height }}>
        {data.map((d, i) => (
          <button key={d.label} className={i === sel ? "on" : ""} onClick={() => setSel(i)} aria-label={`${d.label}: ${d.n} films`} aria-pressed={i === sel}>
            <i style={{ height: (d.n / max) * 100 + "%" }} />
          </button>
        ))}
      </div>
      <div className="bar-labels">{data.map((d) => <span key={d.label}>{d.short}</span>)}</div>
    </>
  );
}

function Stats({ films, onPerson, onLabel, onOpen, onPeek, onCollage }) {
  const [showComplete, setShowComplete] = useState(false);
  const [showAllSeries, setShowAllSeries] = useState(false);
  const [showBare, setShowBare] = useState(false);
  const year = thisYear();
  const s = useMemo(() => {
    const rated = films.filter((f) => f.rating != null);
    const avg = rated.reduce((a, f) => a + f.rating, 0) / (rated.length || 1);
    const decades = [];
    for (let d = 1920; d <= 2020; d += 10) {
      const n = films.filter((f) => f.yearNum >= d && f.yearNum < d + 10).length;
      if (n) decades.push({ label: d + "s", short: String(d).slice(2), n });
    }
    const ratings = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((r) => ({ label: r + " stars", short: String(r), n: rated.filter((f) => f.rating === r).length }))
      .filter((r, i, all) => r.n || all.slice(0, i).some((x) => x.n));
    const yr = String(year);
    const thisYearFilms = films.filter((f) => f.views.some((v) => v.startsWith(yr)));
    const viewings = films.reduce((a, f) => a + f.views.filter((v) => v.startsWith(yr)).length, 0);
    const mostWatched = films.filter((f) => f.views.length > 1).sort((a, b) => b.views.length - a.views.length || a.sortKey.localeCompare(b.sortKey)).slice(0, 5);
    const tally = (pick) => {
      const m = new Map();
      films.forEach((f) => pick(f).forEach((n) => m.set(n, (m.get(n) || 0) + 1)));
      return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    };
    const minutes = films.reduce((a, f) => a + (f.runtime || 0), 0);
    const owned = new Set(films.map((f) => f.tmdb));
    const series = Object.values(COLLECTIONS).map((c) => {
      const released = c.parts.filter((p) => p[2] && +p[2] < year);
      return { name: c.name.replace(/ Collection$/, ""), have: c.parts.filter((p) => owned.has(p[0])).length, total: c.parts.length, missing: released.filter((p) => !owned.has(p[0])) };
    }).filter((c) => c.total > 1);
    return {
      rated, avg, decades, ratings, thisYearFilms, viewings, mostWatched,
      directors: tally((f) => f.directors.slice(0, 1)).slice(0, 6),
      dops: tally((f) => f.dop).slice(0, 3),
      composers: tally((f) => f.music.slice(0, 1)).slice(0, 3),
      hours: Math.round(minutes / 60),
      never: films.filter((f) => !f.lastWatched).length,
      complete: series.filter((c) => c.missing.length === 0 && c.have > 0).sort((a, b) => a.name.localeCompare(b.name)),
      // Every series you've started that still has released films missing, closest to done first.
      almost: series.filter((c) => c.have >= 1 && c.missing.length > 0).sort((a, b) => b.have / b.total - a.have / a.total || a.missing.length - b.missing.length),
      bare: films.filter((f) => !(f.copies.length && !f.copiesSuggested)).sort((a, b) => a.sortKey.localeCompare(b.sortKey)),
      editions: films.filter((f) => f.special).length,
      withCopies: films.filter((f) => f.copies.length && !f.copiesSuggested).length,
      formats: FORMATS.map((fm) => [fm, films.reduce((a, f) => a + f.copies.filter((c) => c.format === fm).length, 0)]).filter(([, n]) => n),
      labels: tally((f) => [...new Set(f.copies.map((c) => c.label).filter(Boolean))]).slice(0, 6),
      priced: films.flatMap((f) => f.copies).filter((c) => c.price != null && c.price !== ""),
      k4: films.filter((f) => f.badges.includes("4K")).length,
      steel: films.filter((f) => f.badges.includes("Steelbook")).length,
    };
  }, [films, year]);
  const decDefault = s.decades.reduce((b, d, i, a) => (d.n > a[b].n ? i : b), 0);
  const rateDefault = s.ratings.reduce((b, d, i, a) => (d.n > a[b].n ? i : b), 0);
  const [dec, setDec] = useState(null);
  const [rate, setRate] = useState(null);
  const decSel = dec ?? decDefault, rateSel = rate ?? rateDefault;

  return (
    <div className="page stats">
      <div className="page-head"><h1>Stats</h1>{onCollage && <button className="link" style={{ fontSize: 15 }} onClick={() => onCollage({ range: "month" })}>Make a collage</button>}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: -16 }}>
        <div className="strip four">
          <div><b>{films.length}</b><span>Films</span></div>
          <div><b>{films.filter((f) => f.rating === 5).length}</b><span>Five stars</span></div>
          <div><b>{s.avg.toFixed(1)}★</b><span>Average</span></div>
          <div><b>{s.never}</b><span>Never logged</span></div>
        </div>
        <p className="stat-lede">You rate the films you own <b>{s.avg.toFixed(2)}</b> on average, against <b>{META.allRated.avg}</b> across all {META.allRated.count.toLocaleString()} films you've rated. The shelf is curated, not hoarded.</p>
      </div>

      <section className="stat-section">
        <div className="stat-head"><h2>By decade</h2><span className="tnum">{s.decades[decSel].label} · {s.decades[decSel].n} films</span></div>
        <Bars data={s.decades} height={124} sel={decSel} setSel={setDec} label="Films by decade" />
      </section>

      <section className="stat-section">
        <div className="stat-head"><h2>How you rated what you own</h2></div>
        <span className="muted tnum" style={{ fontSize: 14, marginTop: -6 }}>{s.ratings[rateSel].label} · {s.ratings[rateSel].n} films</span>
        <Bars data={s.ratings} height={96} sel={rateSel} setSel={setRate} label="Owned films by your rating" />
        <span className="muted" style={{ fontSize: 13 }}>{films.length - s.rated.length} owned films have no rating.</span>
      </section>

      <section className="stat-section">
        <h2>{year} from your shelf</h2>
        <div className="meter" aria-hidden="true"><i style={{ width: (s.thisYearFilms.length / films.length) * 100 + "%" }} /></div>
        <span style={{ fontSize: 15, color: "rgba(var(--ink-rgb), 0.82)" }}><b style={{ color: "var(--label)" }}>{s.thisYearFilms.length}</b> of {films.length} films watched this year, across {s.viewings} viewings.</span>
      </section>

      {s.mostWatched.length > 0 && (
        <section className="stat-section" style={{ gap: 0 }}>
          <h2 style={{ marginBottom: 6 }}>Most watched from your shelf</h2>
          {s.mostWatched.map((f, i) => (
            <button className="list-row" key={f.key} onClick={() => onOpen?.(f)} style={{ width: "100%", textAlign: "left" }}><span className="rank tnum">{i + 1}</span><span className="grow">{f.name}</span><span className="muted tnum">{f.views.length} times</span></button>
          ))}
        </section>
      )}

      <section className="stat-section" style={{ gap: 0 }}>
        <h2 style={{ marginBottom: 6 }}>Most on your shelf</h2>
        {s.directors.map(([name, n]) => (
          <button className="list-row" key={name} onClick={() => onPerson(name)} style={{ width: "100%", textAlign: "left" }}>
            <span className="grow">{name}</span><span className="muted tnum">{n} films</span>
          </button>
        ))}
        <span className="muted" style={{ fontSize: 13, marginTop: 10 }}>Laid end to end, the shelf runs {s.hours.toLocaleString()} hours: {Math.round(s.hours / 24)} days without sleeping.</span>
      </section>

      <section className="stat-section" style={{ gap: 0 }}>
        <h2 style={{ marginBottom: 6 }}>Behind the camera</h2>
        {s.dops.map(([name, n]) => (
          <button className="list-row" key={"d" + name} onClick={() => onPerson(name)} style={{ width: "100%", textAlign: "left" }}>
            <span className="grow">{name} <span className="muted">· cinematography</span></span><span className="muted tnum">{n}</span>
          </button>
        ))}
        {s.composers.map(([name, n]) => (
          <button className="list-row" key={"c" + name} onClick={() => onPerson(name)} style={{ width: "100%", textAlign: "left" }}>
            <span className="grow">{name} <span className="muted">· music</span></span><span className="muted tnum">{n}</span>
          </button>
        ))}
      </section>

      <section className="stat-section" style={{ gap: 0 }}>
        <h2>Directors you've ranked</h2>
        <span className="muted" style={{ fontSize: 13, margin: "2px 0 8px" }}>How many of the films you've seen are on the shelf</span>
        {META.rankedDirectors.map((d) => (
          <button key={d.name} onClick={() => onPerson(d.name)} style={{ padding: "8px 0", borderBottom: "0.5px solid var(--rule-soft)", display: "flex", flexDirection: "column", gap: 6, width: "100%", textAlign: "left", color: "inherit" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, width: "100%" }}><span>{d.name}</span><span className="muted tnum">{d.owned} of {d.seen}</span></div>
            <div className="meter thin" aria-hidden="true" style={{ width: "100%" }}><i style={{ width: (d.owned / d.seen) * 100 + "%" }} /></div>
          </button>
        ))}
      </section>

      <CriticsSection films={films} />

      <section className="stat-section" style={{ gap: 0 }}>
        <h2 style={{ marginBottom: 6 }}>Series</h2>
        <button className="list-row" onClick={() => setShowComplete((v) => !v)} style={{ width: "100%", textAlign: "left" }}>
          <span className="grow muted">Complete on your shelf</span><span className="tnum">{s.complete.length}</span><span style={{ display: "inline-flex", marginLeft: 8, transform: showComplete ? "rotate(180deg)" : "none" }}><Icon d={I.down} size={11} sw={2.6} /></span>
        </button>
        {showComplete && <div className="muted" style={{ fontSize: 13, lineHeight: 1.5, padding: "4px 0 10px" }}>{s.complete.map((c) => c.name).join(" · ")}</div>}
        <span className="muted" style={{ fontSize: 13, margin: "10px 0 2px" }}>{s.almost.length} series still have films to get. Tap one to see it, or add it to the wishlist.</span>
        {(showAllSeries ? s.almost : s.almost.slice(0, 6)).map((c) => (
          <div className="list-row series-row" key={c.name} style={{ alignItems: "flex-start" }}>
            <span className="grow" style={{ whiteSpace: "normal" }}>
              {c.name}
              <span className="series-missing">
                {c.missing.map((p) => (
                  <button key={p[0]} className="chip" onClick={() => onPeek?.({ name: p[1], year: p[2], tmdb: p[0], key: p[1] + "|" + p[2] })}>{p[1]} <span className="tnum">{p[2]}</span></button>
                ))}
              </span>
            </span>
            <span className="muted tnum">{c.have} of {c.total}</span>
          </div>
        ))}
        {s.almost.length > 6 && <button className="link" style={{ alignSelf: "flex-start", marginTop: 10 }} onClick={() => setShowAllSeries((v) => !v)}>{showAllSeries ? "Show fewer" : `Show all ${s.almost.length}`}</button>}
      </section>

      <section className="stat-section" style={{ gap: 0 }}>
        <h2 style={{ marginBottom: 6 }}>Your copies</h2>
        <button className="list-row" onClick={() => setShowBare((v) => !v)} disabled={!s.bare.length} style={{ width: "100%", textAlign: "left" }}>
          <span className="grow muted">Films with copy details</span><span className="tnum">{s.withCopies} of {films.length}</span>{s.bare.length > 0 && <span style={{ display: "inline-flex", marginLeft: 8, transform: showBare ? "rotate(180deg)" : "none" }}><Icon d={I.down} size={11} sw={2.6} /></span>}
        </button>
        {showBare && s.bare.map((f) => (
          <button className="list-row" key={f.key} onClick={() => onOpen?.(f)} style={{ width: "100%", textAlign: "left", paddingLeft: 14 }}>
            <span className="grow">{f.name} <span className="muted tnum">{f.year}</span></span><span className="muted" style={{ fontSize: 13 }}>{f.copiesSuggested ? "Guessed, not confirmed" : "No copies"}</span>
          </button>
        ))}
        {s.formats.map(([fm, n]) => <div className="list-row" key={fm}><span className="grow muted">{fm} discs</span><span className="tnum">{n}</span></div>)}
        {s.labels.map(([l, n]) => (
          <button className="list-row" key={l} onClick={() => onLabel(l)} style={{ width: "100%", textAlign: "left" }}><span className="grow">{l}</span><span className="muted tnum">{n} films</span></button>
        ))}
        {s.priced.length > 0 && (
          <div className="list-row"><span className="grow muted">What the shelf cost you, {s.priced.length} priced {s.priced.length === 1 ? "copy" : "copies"}</span><span className="tnum accent">{money(s.priced.reduce((a, c) => a + c.price, 0))}</span></div>
        )}
        {s.withCopies < films.length && <span className="muted" style={{ fontSize: 13, marginTop: 8 }}>Formats and labels only count films you've filled in. Add copies from any film's page.</span>}
      </section>

      <section className="stat-section" style={{ gap: 0 }}>
        <h2 style={{ marginBottom: 6 }}>Editions and gaps</h2>
        <div className="list-row"><span className="grow muted">Special editions</span><span className="tnum">{s.editions}</span></div>
        <div className="list-row"><span className="grow muted">Include a 4K disc</span><span className="tnum">{s.k4}</span></div>
        <div className="list-row"><span className="grow muted">Include a steelbook</span><span className="tnum">{s.steel}</span></div>
        <div className="list-row"><span className="grow muted">Rated 5 stars, not on the shelf</span><span className="tnum accent">{META.fiveStarNotOwned}</span></div>
      </section>

      <p className="foot">Watch history and rankings as of your Letterboxd export on {fmtDate(META.exportedAt)}, plus anything you've logged here since.</p>
    </div>
  );
}

// ─── DOUBLES ────────────────────────────────────────────────────────────
const FINISH = [[22, "10 PM"], [23, "11 PM"], [24, "Midnight"], [25, "1 AM"]];
const runtimeShort = (m) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;

function PairCard({ p, finish, onOpen }) {
  const [brk] = usePref("shelf-break-min", 15);
  const plan = nightPlan(p.a, p.b, finish, brk);
  return (
    <button className="dbl-card" onClick={() => onOpen(p)}>
      <div className="dbl-posters">
        {[p.a, p.b].map((f) => <Poster key={f.key} path={f.posterPath} title={f.name} size="w185" />)}
      </div>
      <div className="dbl-body">
        <div className="dbl-titles">
          <span>{p.a.name} <span className="muted tnum">{p.a.year}</span></span>
          <span>{p.b.name} <span className="muted tnum">{p.b.year}</span></span>
        </div>
        <div className="dbl-why">
          {p.reasons.slice(0, 3).map((r) => <span key={r.text} className={"why why-" + r.kind}>{r.text}</span>)}
        </div>
        {p.stream && <div className="dbl-stream">Streaming on {streamLine(p.stream)}</div>}
        {plan && <div className="dbl-plan tnum">{runtimeShort(plan.total)} · start by {plan.start}</div>}
      </div>
    </button>
  );
}

// A few shelf films, each paired with the best thing streaming that you don't own. Loaded on request (about thirty
// TMDB lookups per film), then kept on the device for twelve hours, so coming back to it is instant.
function StreamingPicks({ films, ix, services, owned, seed, finish, onOpen, onServices }) {
  const anchors = useMemo(() => {
    const pool = films.filter((f) => f.tmdb && !f.tags.includes("sell"));
    const loved = pool.filter((f) => (f.rating ?? 0) >= 4);
    return shuffled(loved.length >= 8 ? loved : pool, rng(hashStr(todayISO() + "stream") + seed * 7919)).slice(0, 4);
  }, [films, seed]);
  const [picks, setPicks] = useState(null); // null: not loaded yet
  const [busy, setBusy] = useState(null);
  const [failed, setFailed] = useState(false);
  const run = useRef(0);
  const sig = anchors.map((a) => a.tmdb).join() + "|" + services.join();
  // The best partner for one shelf film, with the shelf film standing in for its TMDB twin.
  const bestFor = (a, r) => {
    const it = r?.items?.[0];
    if (!it) return null;
    const swap = (f) => (f.key === r.anchor.key ? a : f);
    return { ...it, a: swap(it.a), b: swap(it.b), key: a.key + "+" + it.outsider };
  };
  useEffect(() => {
    run.current++;
    setBusy(null); setFailed(false);
    const cached = anchors.map((a) => peekStreaming(a.tmdb, services));
    setPicks(anchors.length && cached.every(Boolean) ? anchors.map((a, i) => bestFor(a, cached[i])).filter(Boolean) : null);
  }, [sig]);
  const go = async () => {
    const id = ++run.current;
    setBusy({ done: 0, of: anchors.length }); setFailed(false);
    const out = [];
    let bad = 0;
    for (let i = 0; i < anchors.length; i++) {
      try {
        const r = await streamingPartners({ tmdb, ix, anchorId: anchors[i].tmdb, owned, services });
        const pr = bestFor(anchors[i], r);
        if (pr) out.push(pr);
      } catch { bad++; }
      if (id !== run.current) return;
      setBusy({ done: i + 1, of: anchors.length });
    }
    setBusy(null);
    if (bad === anchors.length) { setFailed(true); return; }
    setPicks(out);
  };
  if (!anchors.length) return null;
  return (
    <section className="stream-block">
      <div className="stat-head">
        <span className="section-label caps" style={{ margin: 0 }}>Streaming tonight</span>
        <button className="link" style={{ fontSize: 14 }} onClick={onServices}>{services.length ? services.length + (services.length === 1 ? " service" : " services") : "Any service"}</button>
      </div>
      {picks == null && !busy && !failed && (
        <button className="btn btn-outline" onClick={go}>Pair your shelf with what's streaming</button>
      )}
      {busy && <div className="muted" style={{ fontSize: 14 }}>Looking at film {Math.min(busy.done + 1, busy.of)} of {busy.of}…</div>}
      {failed && <div className="muted" style={{ fontSize: 14 }}>Couldn't reach TMDB. <button className="link" style={{ fontSize: 14 }} onClick={go}>Try again</button></div>}
      {picks && picks.length === 0 && !busy && <div className="muted" style={{ fontSize: 14 }}>Nothing streaming{services.length ? " on your services" : ""} pairs strongly with these four. Shuffle for another set.</div>}
      {picks && picks.length > 0 && (
        <>
          <div className="dbl-list">{picks.map((p) => <PairCard key={p.key} p={p} finish={finish} onOpen={onOpen} />)}</div>
          <p className="foot" style={{ margin: "2px 0 0" }}>Streaming data from JustWatch.</p>
        </>
      )}
    </section>
  );
}

function Doubles({ films, ix, programs, view, setView, anchor, setAnchor, onNight, finish, toTop = (smooth) => window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" }) }) {
  const best = useMemo(() => bestPairs(ix), [ix]);
  const [seed, setSeed] = useState(0);
  const [shown, setShown] = useState(10);
  const feed = useMemo(() => shuffled(best, rng(hashStr(todayISO()) + seed * 7919)), [best, seed]);
  const [q, setQ] = useState("");
  const [services] = useServices();
  const [servicesOpen, setServicesOpen] = useState(false);
  const [streamPair, setStreamPair] = useState(null);
  const owned = useMemo(() => new Set(films.map((f) => f.tmdb).filter(Boolean)), [films]);
  // The anchor is a film on the shelf (a key) or one found on TMDB that you don't own (an object).
  const anchorFilm = anchor ? (typeof anchor === "string" ? films.find((f) => f.key === anchor) : anchor) : null;
  const query = q.trim().toLowerCase();
  const matches = query ? films.filter((f) => f.name.toLowerCase().includes(query) || f.directors.some((d) => d.toLowerCase().includes(query))).slice(0, 30) : [];
  const recent = useMemo(() => films.filter((f) => f.lastWatched).sort((a, b) => b.lastWatched.localeCompare(a.lastWatched)).slice(0, 8), [films]);
  const byKey = useMemo(() => new Map(films.map((f) => [f.key, f])), [films]);
  const saved = programs.map((pr) => ({ pr, a: byKey.get(pr.a), b: byKey.get(pr.b) })).filter((x) => x.a && x.b);
  const pick = (f) => { setAnchor(f.key); setQ(""); toTop(); };
  const openPair = (p) => (p.ext ? setStreamPair(p) : onNight(p));

  // Search TMDB as you type, for films you don't own. "heat 1995" narrows by year.
  const [web, setWeb] = useState({ q: "", list: null, busy: false, error: false });
  useEffect(() => {
    if (view !== "build" || anchorFilm || query.length < 2) { setWeb({ q: "", list: null, busy: false, error: false }); return; }
    let dead = false;
    setWeb((w) => ({ ...w, busy: true, error: false }));
    const t = setTimeout(async () => {
      const raw = q.trim();
      const yr = /\s(19|20)\d{2}$/.exec(raw);
      const text = yr ? raw.slice(0, yr.index).trim() : raw;
      try {
        const res = await tmdb("/search/movie", { query: text.length >= 2 ? text : raw, ...(yr && text.length >= 2 ? { year: yr[0].trim() } : {}) });
        if (!dead) setWeb({ q: query, list: (res.results || []).slice(0, 12), busy: false, error: false });
      } catch { if (!dead) setWeb({ q: query, list: [], busy: false, error: true }); }
    }, 350);
    return () => { dead = true; clearTimeout(t); };
  }, [query, view, anchorFilm]);
  const webList = web.q === query && web.list ? web.list.filter((r) => !owned.has(r.id)) : [];
  const pickWeb = (r) => {
    const year = (r.release_date || "").slice(0, 4);
    setAnchor({ ext: true, key: "tmdb:" + r.id, tmdb: r.id, name: r.title, year, yearNum: parseInt(year) || 0, posterPath: r.poster_path || null, directors: [], tags: [] });
    setQ(""); toTop();
  };

  // What's streaming that pairs with the anchor: any film with a TMDB match, on your shelf or not.
  const [stream, setStream] = useState({ state: "idle" });
  const [streamTry, setStreamTry] = useState(0);
  const servicesSig = services.join();
  useEffect(() => {
    if (view !== "build" || !anchorFilm?.tmdb) { setStream({ state: "idle" }); return; }
    let dead = false;
    // A film from outside the shelf keeps its credits while the picks reload, so its shelf partners don't blink away.
    setStream((s) => ({ state: "loading", anchor: s.anchor?.tmdb === anchorFilm.tmdb ? s.anchor : undefined }));
    streamingPartners({ tmdb, ix, anchorId: anchorFilm.tmdb, owned, services, fresh: streamTry > 0 })
      .then((r) => !dead && setStream({ state: "done", ...r }))
      .catch((e) => !dead && setStream({ state: "error", error: e.message }));
    return () => { dead = true; };
  }, [view, anchorFilm?.key, servicesSig, streamTry]);
  // A film you don't own needs its full TMDB details (crew, keywords) before the shelf can be searched for partners.
  const anchorFull = anchorFilm?.ext ? stream.anchor : anchorFilm;
  const partners = useMemo(() => {
    if (!anchorFull) return [];
    const list = partnersFor(ix, anchorFull, 40);
    return anchorFilm.ext ? list.map((p) => ({ ...p, ext: true, outsider: anchorFull.key })) : list;
  }, [ix, anchorFull]);
  // Streaming pairs come back with the anchor as its TMDB twin; stand the real thing (your copy) in for it.
  const streamPairs = useMemo(() => (stream.items || []).map((p) => {
    const swap = (f) => (f.key === stream.anchor.key ? anchorFull : f);
    return { ...p, a: swap(p.a), b: swap(p.b) };
  }), [stream, anchorFull]);

  return (
    <div className="page">
      <div className="page-head"><h1>Double features</h1></div>
      <div className="seg" role="tablist" aria-label="Double features">
        {[["feed", "For you"], ["build", "Build"], ["saved", "Saved" + (saved.length ? " " + saved.length : "")]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={view === k} className={view === k ? "on" : ""} onClick={() => setView(k)}>{l}</button>
        ))}
      </div>

      {view === "feed" && (
        <>
          <div className="lib-bar">
            <span className="muted">Pairs from your shelf, matched on themes, crew, cast and era.</span>
            <button className="filter-btn" style={{ fontSize: 14, flexShrink: 0 }} onClick={() => { setSeed(seed + 1); setShown(10); toTop(true); }}>
              <Icon d={I.shuffle} size={15} sw={2.2} />Shuffle
            </button>
          </div>
          <StreamingPicks films={films} ix={ix} services={services} owned={owned} seed={seed} finish={finish} onOpen={openPair} onServices={() => setServicesOpen(true)} />
          {feed.length === 0 && <div className="empty">Not enough overlap on the shelf to pair anything yet.</div>}
          <div className="dbl-list">
            {feed.slice(0, shown).map((p) => <PairCard key={p.key} p={p} finish={finish} onOpen={onNight} />)}
          </div>
          {shown < feed.length && <button className="btn btn-outline" onClick={() => setShown(shown + 10)}>Show more pairs</button>}
        </>
      )}

      {view === "build" && (
        <>
          {anchorFilm ? (
            <div className="anchor">
              <Poster path={anchorFilm.posterPath} title={anchorFilm.name} size="w185" />
              <div className="grow">
                <span className="muted" style={{ fontSize: 13 }}>Starting with{anchorFilm.ext ? " · not on your shelf" : ""}</span>
                <strong>{anchorFilm.name}</strong>
                <span className="muted tnum" style={{ fontSize: 14 }}>{[anchorFull?.year || anchorFilm.year, anchorFull?.directors?.[0], runtimeLabel(anchorFull?.runtime)].filter(Boolean).join(" · ")}</span>
              </div>
              <button className="link" onClick={() => setAnchor(null)}>Change</button>
            </div>
          ) : (
            <label className="search">
              <Icon d={I.search} size={16} sw={2.2} />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search any film to build around" aria-label="Search any film to build around" />
            </label>
          )}

          {!anchorFilm && !query && (
            <div className="stat-section" style={{ gap: 0 }}>
              <div className="section-label">Recently watched</div>
              {recent.map((f) => (
                <button key={f.key} className="film-row" style={{ padding: "6px 0" }} onClick={() => pick(f)}>
                  <Poster path={f.posterPath} title={f.name} size="w92" className="thumb" />
                  <span className="body"><span className="title">{f.name}</span><span className="meta tnum"><span>{f.year}</span><span className="who">{f.directors[0]}</span></span></span>
                </button>
              ))}
            </div>
          )}
          {!anchorFilm && query && (
            <div>
              {matches.length > 0 && <div className="section-label caps">On your shelf</div>}
              {matches.map((f) => (
                <button key={f.key} className="film-row" style={{ padding: "6px 0" }} onClick={() => pick(f)}>
                  <Poster path={f.posterPath} title={f.name} size="w92" className="thumb" />
                  <span className="body"><span className="title">{f.name}</span><span className="meta tnum"><span>{f.year}</span><span className="who">{f.directors[0]}</span></span></span>
                </button>
              ))}
              {(web.busy || webList.length > 0) && <div className="section-label caps" style={{ marginTop: matches.length ? 10 : 0 }}>Not on your shelf</div>}
              {web.busy && webList.length === 0 && <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>Searching TMDB…</div>}
              {webList.map((r) => {
                const year = (r.release_date || "").slice(0, 4);
                return (
                  <button key={r.id} className="film-row" style={{ padding: "6px 0" }} onClick={() => pickWeb(r)}>
                    <Poster path={r.poster_path} title={r.title} size="w92" className="thumb" />
                    <span className="body"><span className="title">{r.title}</span><span className="meta tnum"><span>{year}</span><span className="who">{r.overview}</span></span></span>
                  </button>
                );
              })}
              {!web.busy && matches.length === 0 && webList.length === 0 && (
                <div className="empty">{web.error ? "Couldn't search TMDB right now. Films on your shelf still match above." : `Nothing matches "${q.trim()}".`}</div>
              )}
            </div>
          )}
          {anchorFilm && (
            <div>
              <div className="section-label">Best partners on your shelf</div>
              {anchorFilm.ext && !anchorFull && stream.state !== "error" && <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>Reading the film's credits…</div>}
              {anchorFull && partners.length === 0 && <div className="empty">Nothing on the shelf shares enough with this one. Try another film.</div>}
              {partners.map((p) => {
                const other = p.a.key === anchorFull.key ? p.b : p.a;
                return (
                  <button key={p.key} className="film-row partner" style={{ padding: "6px 0" }} onClick={() => openPair(p)}>
                    <Poster path={other.posterPath} title={other.name} size="w92" className="thumb" />
                    <span className="body">
                      <span className="title">{other.name} <span className="muted tnum" style={{ fontSize: 14 }}>{other.year}</span></span>
                      <span className="meta"><span className="who">{reasonLine(p, 2)}</span></span>
                    </span>
                    <span className="match tnum" aria-label={"Match strength " + Math.round(p.score)}>{Math.round(p.score)}</span>
                  </button>
                );
              })}

              <div className="stat-head" style={{ marginTop: 18, marginBottom: 6 }}>
                <span className="section-label" style={{ margin: 0 }}>Streaming now</span>
                <button className="link" style={{ fontSize: 14 }} onClick={() => setServicesOpen(true)}>{services.length ? services.length + (services.length === 1 ? " service" : " services") : "Any service"}</button>
              </div>
              {!anchorFilm.tmdb && <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>This film has no TMDB match, so there's nothing to look up.</div>}
              {anchorFilm.tmdb && stream.state === "loading" && <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>Looking for what's streaming…</div>}
              {stream.state === "error" && (
                <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>Couldn't load streaming picks. <button className="link" style={{ fontSize: 14 }} onClick={() => setStreamTry((n) => n + 1)}>Try again</button></div>
              )}
              {stream.state === "done" && streamPairs.length === 0 && (
                <div className="empty" style={{ padding: "18px 0" }}>Nothing streaming{services.length ? " on your services" : ""} pairs strongly with this one.{services.length > 0 && <> <button className="link" onClick={() => setServicesOpen(true)}>Change services</button></>}</div>
              )}
              {streamPairs.map((p) => {
                const other = p.a.key === anchorFull.key ? p.b : p.a;
                return (
                  <button key={p.key} className="film-row partner" style={{ padding: "6px 0" }} onClick={() => openPair(p)}>
                    <Poster path={other.posterPath} title={other.name} size="w92" className="thumb" />
                    <span className="body">
                      <span className="title">{other.name} <span className="muted tnum" style={{ fontSize: 14 }}>{other.year}</span></span>
                      <span className="meta"><span className="who">{reasonLine(p, 2)}</span></span>
                      <span className="meta accent"><span className="who">{streamLine(p.stream)}</span></span>
                    </span>
                    <span className="match tnum" aria-label={"Match strength " + Math.round(p.score)}>{Math.round(p.score)}</span>
                  </button>
                );
              })}
              {stream.state === "done" && streamPairs.length > 0 && <p className="foot" style={{ margin: "8px 0 0" }}>Streaming data from JustWatch.</p>}
            </div>
          )}
        </>
      )}

      {view === "saved" && (
        <div>
          {saved.length === 0 && (
            <div className="empty">
              No saved double features yet. Open any pair and tap Save, or build your own around a film.
              <div style={{ marginTop: 12 }}><button className="link" onClick={() => setView("build")}>Build one</button></div>
            </div>
          )}
          {saved.map(({ pr, a, b }) => (
            <button key={pr.id} className="saved-row" onClick={() => onNight({ ...(scorePair(ix, a, b) || { a, b, reasons: [], key: a.key + "+" + b.key }), a, b, program: pr })}>
              <span className="saved-posters">
                <Poster path={a.posterPath} title={a.name} size="w92" />
                <Poster path={b.posterPath} title={b.name} size="w92" />
              </span>
              <span className="body">
                <span className="title">{pr.title || a.name + " + " + b.name}</span>
                <span className="meta">{a.name} then {b.name}</span>
                {pr.note && <span className="meta note">{pr.note}</span>}
                {pr.watched && <span className="meta accent">Watched {fmtDate(pr.watched)}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
      {servicesOpen && <ServicesSheet onClose={() => setServicesOpen(false)} />}
      {streamPair && <StreamSheet pair={streamPair} shelf={byKey} finish={finish} onClose={() => setStreamPair(null)} />}
    </div>
  );
}

// A pair with a film from outside the shelf (one you could stream, or one you searched for): the same night math and
// reasons as a shelf pair, plus where to watch. Nothing to log or save here, since one of the two isn't yours.
function StreamSheet({ pair, shelf, finish, onClose }) {
  const [order, setOrder] = useState(() => [pair.a, pair.b]);
  const [first, second] = order;
  const [brk] = usePref("shelf-break-min", 15);
  const plan = nightPlan(first, second, finish, brk);
  const label = (f) => (shelf.has(f.key) ? "On your shelf" : pair.stream && f.key === pair.outsider ? "Streaming" : "Not on your shelf");
  return (
    <Sheet title="Double feature" onClose={onClose} tall>
      <div className="night-posters">
        {order.map((f, i) => (
          <div key={f.key} className="night-film">
            <span className="night-n">{i + 1}</span>
            <Poster path={f.posterPath} title={f.name} size="w342" />
            <span className="title">{f.name}</span>
            <span className="muted tnum">{[f.year, runtimeLabel(f.runtime)].filter(Boolean).join(" · ")}</span>
            <span className={"night-where" + (shelf.has(f.key) ? "" : " out")}>{label(f)}</span>
          </div>
        ))}
        <button className="night-swap" onClick={() => setOrder([second, first])} aria-label="Swap the running order"><Icon d={I.swap} size={18} sw={2.2} /></button>
      </div>

      {pair.reasons?.length > 0 && (
        <section className="stat-section" style={{ gap: 0 }}>
          <div className="section-label">Why they pair</div>
          {pair.reasons.map((r) => (
            <div key={r.text} className="list-row"><span className={"why-dot why-" + r.kind} aria-hidden="true" /><span className="grow">{r.text.replace(/^\w/, (c) => c.toUpperCase())}</span></div>
          ))}
        </section>
      )}

      {pair.stream && (
        <section className="stat-section" style={{ gap: 0 }}>
          <div className="section-label">Where to watch {pair.a.key === pair.outsider ? pair.a.name : pair.b.name}</div>
          {pair.stream.on.map((p) => (
            <div key={p.id} className="list-row"><span className="grow">{p.name}</span><span className="muted" style={{ fontSize: 13 }}>{p.kind === "flatrate" ? "Subscription" : p.kind === "free" ? "Free" : "Free with ads"}</span></div>
          ))}
          {pair.stream.link && <a className="link" style={{ marginTop: 10, alignSelf: "flex-start" }} href={pair.stream.link} target="_blank" rel="noreferrer">See all the ways to watch</a>}
          <p className="foot" style={{ margin: "8px 0 0" }}>Streaming data from JustWatch. It changes often, so check before you settle in.</p>
        </section>
      )}

      {plan && (
        <section className="stat-section" style={{ gap: 0 }}>
          <div className="section-label">The night</div>
          <div className="list-row"><span className="grow muted">{brk ? `Running time, with a ${brk}-minute break` : "Running time, back to back"}</span><span className="tnum">{runtimeShort(plan.total)}</span></div>
          <div className="list-row"><span className="grow muted">Finish by</span><span>{FINISH.find((x) => x[0] === finish)?.[1]}</span></div>
          <div className="list-row"><span className="grow">Start by</span><span className="tnum accent" style={{ fontWeight: 600 }}>{plan.start}</span></div>
        </section>
      )}
    </Sheet>
  );
}

// One night: the pair, why it works, the math, and saving it as your own program.
function NightSheet({ pair, programs, finish, setFinish, onSave, onDelete, onLog, onOpenFilm, onClose }) {
  const existing = pair.program || programs.find((p) => (p.a === pair.a.key && p.b === pair.b.key) || (p.a === pair.b.key && p.b === pair.a.key));
  const [order, setOrder] = useState(() => (existing && existing.a === pair.b.key ? [pair.b, pair.a] : [pair.a, pair.b]));
  const [title, setTitle] = useState(existing?.title || "");
  const [note, setNote] = useState(existing?.note || "");
  const [logged, setLogged] = useState(false);
  const [first, second] = order;
  const [brk] = usePref("shelf-break-min", 15);
  const plan = nightPlan(first, second, finish, brk);
  const save = () => onSave({ id: existing?.id || newId(), a: first.key, b: second.key, title: title.trim(), note: note.trim() });
  return (
    <Sheet title="Double feature" onClose={onClose} tall
      foot={(
        <div className="btn-row">
          <button className="btn btn-outline" onClick={() => { onLog(first, second, existing && { ...existing, a: first.key, b: second.key, title: title.trim(), note: note.trim() }); setLogged(true); }} disabled={logged}>
            {logged ? "Logged both" : "Watched both"}
          </button>
          <button className="btn btn-primary" onClick={() => { save(); onClose(); }}>{existing ? "Save changes" : "Save"}</button>
        </div>
      )}>
      <div className="night-posters">
        {order.map((f, i) => (
          <button key={f.key} className="night-film" onClick={() => onOpenFilm(f)}>
            <span className="night-n">{i + 1}</span>
            <Poster path={f.posterPath} title={f.name} size="w342" />
            <span className="title">{f.name}</span>
            <span className="muted tnum">{[f.year, runtimeLabel(f.runtime)].filter(Boolean).join(" · ")}</span>
          </button>
        ))}
        <button className="night-swap" onClick={() => setOrder([second, first])} aria-label="Swap the running order"><Icon d={I.swap} size={18} sw={2.2} /></button>
      </div>

      {pair.reasons?.length > 0 && (
        <section className="stat-section" style={{ gap: 0 }}>
          <div className="section-label">Why they pair</div>
          {pair.reasons.map((r) => (
            <div key={r.text} className="list-row"><span className={"why-dot why-" + r.kind} aria-hidden="true" /><span className="grow">{r.text.replace(/^\w/, (c) => c.toUpperCase())}</span></div>
          ))}
        </section>
      )}

      {plan && (
        <section className="stat-section" style={{ gap: 0 }}>
          <div className="section-label">The night</div>
          <div className="list-row"><span className="grow muted">{brk ? `Running time, with a ${brk}-minute break` : "Running time, back to back"}</span><span className="tnum">{runtimeShort(plan.total)}</span></div>
          <div className="list-row">
            <span className="grow muted">Finish by</span>
            <label className="sort">
              {FINISH.find((x) => x[0] === finish)?.[1]}<Icon d={I.down} size={12} sw={2.6} />
              <select value={finish} onChange={(e) => setFinish(+e.target.value)} aria-label="Finish by">
                {FINISH.map(([h, l]) => <option key={h} value={h}>{l}</option>)}
              </select>
            </label>
          </div>
          <div className="list-row"><span className="grow">Start by</span><span className="tnum accent" style={{ fontWeight: 600 }}>{plan.start}</span></div>
        </section>
      )}

      <section className="stat-section">
        <div className="section-label" style={{ marginBottom: 0 }}>Make it yours</div>
        <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name the night, e.g. Paranoia night" aria-label="Program name" maxLength={48} />
        <textarea className="notes" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why these two, snacks, who's coming" aria-label="Program note" />
        {existing && <button className="danger" style={{ alignSelf: "flex-start", fontSize: 15 }} onClick={() => { onDelete(existing.id); onClose(); }}>Delete this double feature</button>}
      </section>
    </Sheet>
  );
}

// ─── BACKUP ─────────────────────────────────────────────────────────────
// Relative "synced" time for the status line.
const ago = (t) => {
  if (!t) return "";
  const s = Math.round((Date.now() - t) / 1000);
  return s < 45 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 86400 ? Math.round(s / 3600) + " hr ago" : new Date(t).toLocaleDateString();
};
function SyncPanel({ sync }) {
  const [pass, setPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [copied, setCopied] = useState(false);
  const st = sync.status;
  // Keep "x min ago" honest while the sheet stays open.
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(id); }, []);
  if (st.state === "choose") {
    return (
      <section className="stat-section sync">
        <h2>Sync</h2>
        <p className="muted sync-note">This phone and your cloud copy both have data. Which should win?</p>
        <div className="btn-row" style={{ flexDirection: "column" }}>
          <button className="btn btn-primary" onClick={() => sync.choose("merge")}>Combine both (recommended)</button>
          <button className="btn btn-outline" onClick={() => sync.choose("cloud")}>Use the cloud copy</button>
          <button className="btn btn-outline" onClick={() => sync.choose("phone")}>Replace the cloud copy with this phone</button>
        </div>
      </section>
    );
  }
  if (!sync.on) {
    return (
      <section className="stat-section sync">
        <h2>Sync</h2>
        <p className="muted sync-note">Keeps a copy of your tags, copies, watches, posters and double features in the cloud, so deleting the app or switching phones doesn't lose them. Pick a passphrase and use the same one on any device.</p>
        <form onSubmit={(e) => { e.preventDefault(); if (pass.trim().length >= 8) sync.connect(pass.trim()); }} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input id="sync-pass" className="field" type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Passphrase (8+ characters)" aria-label="Sync passphrase" />
          <button className="btn btn-primary" type="submit" disabled={pass.trim().length < 8 || st.state === "syncing"}>{st.state === "syncing" ? "Connecting…" : "Turn on sync"}</button>
        </form>
        {st.error && <p className="sync-error">{st.error}</p>}
        <p className="muted sync-note">Keep it somewhere safe, like your password manager. Without it the cloud copy can't be opened.</p>
      </section>
    );
  }
  // "Synced" is when this phone last confirmed it matches the cloud (a Sync now, opening the app, a save).
  // When the cloud copy itself last changed is a separate, smaller line.
  const label = st.state === "syncing" ? "Syncing…" : st.state === "error" ? "Not synced" : st.restored ? "Restored from the cloud " + ago(st.checked || st.at) : st.checked || st.at ? "Synced " + ago(st.checked || st.at) : "On";
  return (
    <section className="stat-section sync">
      <div className="stat-head">
        <h2>Sync</h2>
        <span className={"sync-dot " + (st.state === "error" ? "bad" : st.state === "syncing" ? "busy" : "ok")}>{label}</span>
      </div>
      {st.state === "error" && <p className="sync-error">{st.error}</p>}
      <p className="muted sync-note">Changes save to the cloud a moment after you make them, and the app checks for newer copies whenever you open it.{st.at && st.checked && st.state === "ok" ? ` Last change saved ${ago(st.at)}.` : ""}</p>
      {/* The passphrase lives only on this device and in your head: let it be read back, and warn before Turn off forgets it. */}
      {(showPass || confirmOff) && (
        <div className="sync-pass">
          <code>{sync.pass}</code>
          <button className="link" onClick={() => navigator.clipboard?.writeText(sync.pass).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }, () => {})}>{copied ? "Copied" : "Copy"}</button>
        </div>
      )}
      {confirmOff ? (
        <>
          <p className="sync-error">This erases the passphrase from this device. Your cloud copy stays, but you'll need the passphrase above to turn sync back on here or on any new device. Save it somewhere first.</p>
          <div style={{ display: "flex", gap: 22 }}>
            <button className="link" style={{ color: "var(--danger)" }} onClick={() => { setConfirmOff(false); setShowPass(false); sync.disconnect(); }}>Turn off</button>
            <button className="link" onClick={() => setConfirmOff(false)}>Cancel</button>
          </div>
        </>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", columnGap: 22, rowGap: 8 }}>
          <button className="link" onClick={sync.syncNow}>Sync now</button>
          <button className="link" onClick={() => setShowPass((v) => !v)}>{showPass ? "Hide passphrase" : "Show passphrase"}</button>
          <button className="link" style={{ color: "var(--label-2)" }} onClick={() => setConfirmOff(true)}>Turn off on this device</button>
        </div>
      )}
    </section>
  );
}

function Backup({ D, sync, films, bare }) {
  const fileRef = useRef(null);
  const lbRef = useRef(null);
  const [msg, setMsg] = useState("");
  const [lbMsg, setLbMsg] = useState("");
  const [pendingRestore, setPendingRestore] = useState(null);
  const doDiary = (e) => {
    const file = e.target.files[0]; if (!file) return;
    e.target.value = "";
    const r = new FileReader();
    r.onload = () => {
      const rows = parseCSV(String(r.result || ""));
      const head = (rows.shift() || []).map((h) => h.trim().toLowerCase());
      const col = (n) => head.indexOf(n);
      const iName = col("name"), iYear = col("year"), iRating = col("rating"), iWatched = col("watched date"), iDate = col("date"), iRe = col("rewatch");
      if (iName < 0 || iWatched < 0) { setLbMsg("That isn't diary.csv. It's the file with a Watched Date column, inside the Letterboxd export."); return; }
      const owned = new Map(films.map((f) => [(f.name + "|" + f.year).toLowerCase(), f.key]));
      const byKey = {};
      let n = 0, mine = 0;
      rows.forEach((row) => {
        const name = (row[iName] || "").trim(), year = (row[iYear] || "").trim(), date = (row[iWatched] || row[iDate] || "").trim();
        if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
        const key = owned.get((name + "|" + year).toLowerCase()) || name + "|" + year;
        const rating = parseFloat(row[iRating]);
        const re = iRe >= 0 && /^yes$/i.test((row[iRe] || "").trim());
        (byKey[key] ||= []).push({ date, ...(Number.isFinite(rating) ? { rating } : {}), ...(re ? { rewatch: true } : {}) });
        n++; if (owned.has((name + "|" + year).toLowerCase())) mine++;
      });
      if (!n) { setLbMsg("No diary entries found in that file."); return; }
      D.importDiary(byKey); D.reconcileDiary(byKey);
      setLbMsg(`Imported ${n.toLocaleString()} diary entries: ${mine.toLocaleString()} for films on your shelf, ${(n - mine).toLocaleString()} for films you don't own. They're in your Diary now.`);
    };
    r.readAsText(file);
  };

  const downloadBackup = (data, name) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    URL.revokeObjectURL(url);
  };
  const doExport = () => {
    downloadBackup(D.exportPayload(), "the-shelf-backup-" + todayISO() + ".json");
    setMsg("Backup exported. Keep the file somewhere outside Safari, like Files or iCloud Drive.");
  };
  const doImport = (e) => {
    const file = e.target.files[0]; if (!file) return;
    setPendingRestore(null);
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = validateBackup(JSON.parse(r.result));
        const s = backupSummary(data);
        const preview = [`${s.films} film records`, `${s.watches} watches`, s.wishlist != null && `${s.wishlist} wishlist items`, s.deck != null && `${s.deck} on deck`, s.programs != null && `${s.programs} double features`, s.reviews && `${s.reviews} reviews and drafts`].filter(Boolean);
        setPendingRestore({ data, preview, safe: false });
        setMsg("");
      } catch (error) { setMsg(error instanceof SyntaxError ? "That file isn't valid JSON. Choose the .json file you exported." : error.message || "That file isn't a valid Shelf backup."); }
    };
    r.onerror = () => setMsg("That file couldn't be read. Try choosing it again.");
    r.readAsText(file);
    e.target.value = "";
  };
  const row = (label, n) => <div className="list-row"><span className="grow muted">{label}</span><span className="tnum">{n}</span></div>;

  return (
    <div className={bare ? "" : "page"} style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      {!bare && <div className="page-head"><h1>Backup</h1></div>}
      {sync && <SyncPanel sync={sync} />}
      <section className="stat-section" style={{ gap: 0, marginTop: bare ? 0 : -14 }}>
        {row("Films", films.length)}
        {row("Added here", films.filter((f) => f.userAdded).length)}
        {row("Tagged", Object.values(D.userData).filter((u) => u.tags && u.tags.length).length)}
        {row("Custom posters", Object.values(D.userData).filter((u) => u.poster).length)}
        {row("Films with copy details", Object.values(D.userData).filter((u) => u.copies && u.copies.length).length)}
        {row("Watches logged here or imported", Object.values(D.watchLog).reduce((n, v) => n + entriesOf(v).length, 0))}
        {row("Wishlist", D.want.filter((w) => !w.bought).length)}
        {row("Double features saved", D.programs.length)}
      </section>

      <section className="stat-section">
        <div className="btn-row" style={{ flexDirection: "column" }}>
          <button className="btn btn-primary" style={{ height: 46, flex: "none" }} onClick={doExport}>Export backup</button>
          <button className="btn btn-outline" style={{ height: 46, flex: "none" }} onClick={() => fileRef.current.click()}>Restore from backup</button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" onChange={doImport} style={{ display: "none" }} />
        {pendingRestore && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 14, borderRadius: 10, background: "rgba(var(--hi-rgb), 0.07)" }}>
            <strong>Restore this Shelf backup?</strong>
            <span className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>{pendingRestore.preview.join(" · ")}</span>
            <span className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>Only fields in this backup will be replaced. Missing fields stay as they are.{sync?.on ? " Changes will also sync to the cloud." : ""}</span>
            <button className={"btn " + (pendingRestore.safe ? "btn-done" : "btn-outline")} style={{ height: 46 }} onClick={() => {
              downloadBackup(D.exportPayload(), "the-shelf-before-restore-" + todayISO() + ".json");
              setPendingRestore((p) => ({ ...p, safe: true }));
            }}>{pendingRestore.safe ? "Safety copy requested" : "Download current backup first"}</button>
            <div className="btn-row">
              <button className="btn btn-primary" disabled={!pendingRestore.safe} onClick={() => {
                D.importAll(pendingRestore.data);
                setPendingRestore(null);
                setMsg("Backup restored. Your previous data was requested as a download first.");
              }}>Restore backup</button>
              <button className="btn btn-outline" onClick={() => { setPendingRestore(null); setMsg("Restore cancelled. Nothing changed."); }}>Cancel</button>
            </div>
          </div>
        )}
        <span className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>{msg || (sync?.on
          ? "Sync keeps all of this in the cloud. An exported file is an extra copy you hold yourself."
          : "Tags, notes, poster choices, double features, films added here, the wishlist and watch log live only on this device. Export now and then, and always before clearing Safari.")}</span>
      </section>

      {sync?.on && <DayCopies sync={sync} makeSafetyCopy={() => downloadBackup(D.exportPayload(), "the-shelf-before-restore-" + todayISO() + ".json")} />}

      <section className="stat-section">
        <h2>Letterboxd diary</h2>
        <p className="muted sync-note">New entries from your Letterboxd diary (@j_ck) come in on their own whenever the app opens{(() => { const st = readJSON(LB_SEEN, null); return st?.at ? ", last checked " + new Date(st.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""; })()}. The feed only reaches back about 50 entries, so for older history:</p>
        <p className="muted sync-note">Bring in your whole diary, including films you don't own. On Letterboxd: Settings, Data, Export your data. Unzip it in Files, then choose <b>diary.csv</b> here.</p>
        <button className="btn btn-outline" style={{ height: 46 }} onClick={() => lbRef.current.click()}>Import diary.csv</button>
        <input ref={lbRef} type="file" accept=".csv,text/csv" onChange={doDiary} style={{ display: "none" }} />
        {lbMsg && <span className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>{lbMsg}</span>}
      </section>

      <p className="foot">Film data and images from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </div>
  );
}

// ─── YEAR IN REVIEW ─────────────────────────────────────────────────────
// Everything you watched in a year (shelf history, logs here, Letterboxd diary), boiled down, plus a card to share.
// Directors and runtimes are only known for films on your shelf, so those numbers say so.
function wrapStats(films, watchLog, want, yr) {
  const all = allWatches(films, watchLog).filter((e) => e.date.startsWith(yr)).sort((a, b) => a.date.localeCompare(b.date));
  if (!all.length) return null;
  const uniq = new Map();
  // A rewatch: seen in an earlier year, or flagged as a rewatch on Letterboxd (which knows about watches from before you logged).
  const keyOf = (e) => (e.film ? e.film.key : e.title + "|" + e.year);
  const before = new Set(allWatches(films, watchLog).filter((e) => e.date < yr + "-01-01").map(keyOf));
  all.forEach((e) => { const k = keyOf(e); const u = uniq.get(k) || { ...e, n: 0, best: null, re: before.has(k) }; u.n++; if (e.rewatch) u.re = true; if (e.rating != null) u.best = Math.max(u.best ?? 0, e.rating); uniq.set(k, u); });
  const films_ = [...uniq.values()];
  const rated = all.filter((e) => e.rating != null);
  const owned = all.filter((e) => e.film);
  const minutes = owned.reduce((n, e) => n + (e.film.runtime || 0), 0);
  const months = MONTHS.map((m, i) => ({ label: m, short: m[0], n: all.filter((e) => +e.date.slice(5, 7) === i + 1).length }));
  const tally = (list) => { const m = new Map(); list.forEach((x) => x && m.set(x, (m.get(x) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); };
  const dirs = tally(owned.map((e) => e.film.directors[0]));
  const decades = tally(all.map((e) => (parseInt(e.year) ? Math.floor(parseInt(e.year) / 10) * 10 + "s" : null)));
  // Longest run of days in a row with a film.
  const days = [...new Set(all.map((e) => e.date))].sort();
  let run = 1, best = 1;
  for (let i = 1; i < days.length; i++) { run = (new Date(days[i]) - new Date(days[i - 1])) / 864e5 === 1 ? run + 1 : 1; best = Math.max(best, run); }
  const perDay = tally(all.map((e) => e.date))[0];
  const fives = films_.filter((f) => f.best === 5);
  const firsts = films_.filter((f) => !f.re);
  const bought = films.filter((f) => f.userAdded && (f.addedAt || "").startsWith(yr));
  const gotWants = want.filter((w) => w.bought && (w.boughtAt || "").startsWith(yr)).length; // dated from Dec 2026 on
  return {
    all, films: films_, watches: all.length, unique: films_.length, rewatches: films_.reduce((n, f) => n + (f.re ? f.n : f.n - 1), 0),
    avg: rated.length ? rated.reduce((n, e) => n + e.rating, 0) / rated.length : null,
    hours: Math.round(minutes / 60), shelfShare: Math.round((owned.length / all.length) * 100),
    months, busiest: months.reduce((b, m) => (m.n > b.n ? m : b), months[0]), dirs: dirs.slice(0, 5), decades: decades.slice(0, 3),
    streak: best, perDay, fives, firsts: firsts.length, first: all[0], last: all[all.length - 1],
    mostRe: films_.filter((f) => f.n > 1).sort((a, b) => b.n - a.n)[0] || null, bought: bought.length, gotWants,
  };
}

// The share card: drawn straight onto a canvas (1080x1350, a phone-friendly portrait) in the current theme's colors.
// Layouts: "numbers" (the stats), "fives" (the stats with your five-star posters), "wall" (the stats over a dimmed wall
// of the year's posters, optionally only the 4★+ or 5★ ones). Any look, defaulting to the app's.
const CARD_LAYOUTS = [["numbers", "Numbers"], ["fives", "Five stars"], ["wall", "Poster wall"]];
async function wrapCard(st, yr, o = {}) {
  const { look = appLookId(), layout = "numbers", posters = [], min = 0, sc = 1 } = o;
  const P = lookPalette(look);
  const bg = P.bg, ink = P.ink, dim = P.dim, acc = P.acc, disp = P.disp, body = P.body;
  try { await Promise.all([document.fonts.load(`800 100px ${disp}`), document.fonts.load(`600 30px ${body}`)]); } catch {}
  const W = 1080, H = 1350, c = document.createElement("canvas");
  c.width = Math.round(W * sc); c.height = Math.round(H * sc);
  const g = c.getContext("2d"); g.scale(sc, sc);
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const fit = (t, max) => { let s = t; while (g.measureText(s).width > max && s.length > 3) s = s.slice(0, -2); return s === t ? t : s.trimEnd() + "…"; };
  const draw = async (list, x, y, bw, bh, gapMin) => {   // a centered poster grid in a box
    if (!list.length) return;
    const L = collageLayout(list.length, bw, bh), gap = gapMin ?? L.gap;
    const size = L.w >= 200 ? "w342" : L.w >= 100 ? "w185" : "w92";
    const ims = await pool(list.map((x) => x.path), 8, async (p) => (p ? collagePoster(p, size) : null));
    const gh = L.rows * L.h + (L.rows - 1) * gap, y0 = y + (bh - gh) / 2;
    list.forEach((it, i) => {
      const row = Math.floor(i / L.c), col = i % L.c, inRow = Math.min(L.c, list.length - row * L.c), rowW = inRow * L.w + (inRow - 1) * gap;
      const px = x + (bw - rowW) / 2 + col * (L.w + gap), py = y0 + row * (L.h + gap);
      if (ims[i]) g.drawImage(ims[i], px, py, L.w, L.h); else { g.fillStyle = P.bg2; g.fillRect(px, py, L.w, L.h); }
    });
  };
  if (layout === "wall") {
    await draw(posters, 0, 0, W, H, 4);
    const veil = g.createLinearGradient(0, 0, 0, H);
    veil.addColorStop(0, hexA(bg, 0.9)); veil.addColorStop(0.55, hexA(bg, 0.82)); veil.addColorStop(1, hexA(bg, 0.94));
    g.fillStyle = veil; g.fillRect(0, 0, W, H);
  }
  g.textBaseline = "alphabetic";
  g.fillStyle = acc; g.font = `600 34px ${body}`;
  g.fillText("THE SHELF · " + yr + " IN REVIEW", 80, 120);
  g.fillStyle = ink; g.font = `800 220px ${disp}`; g.fillText(String(st.watches), 72, 360);
  g.fillStyle = dim; g.font = `500 44px ${body}`; g.fillText(st.watches === 1 ? "watch" : "watches · " + st.unique + " different films", 84, 430);
  const stat = (x, y, big, small) => { g.fillStyle = ink; g.font = `700 84px ${disp}`; g.fillText(big, x, y); g.fillStyle = dim; g.font = `500 32px ${body}`; g.fillText(small, x, y + 48); };
  stat(80, 590, st.avg != null ? st.avg.toFixed(1) + "★" : "–", "average rating");
  stat(420, 590, String(st.rewatches), "rewatches");
  stat(740, 590, st.shelfShare + "%", "from my shelf");
  if (layout === "fives") {
    g.fillStyle = acc; g.font = `600 30px ${body}`; g.fillText("FIVE STARS · " + st.fives.length, 80, 740);
    if (posters.length) await draw(posters, 80, 770, W - 160, 440);
    else { g.fillStyle = ink; g.font = `600 44px ${body}`; g.fillText("None this year. Harsh.", 80, 830); }
  } else {
    g.fillStyle = acc; g.font = `600 30px ${body}`; g.fillText("FIVE STARS", 80, 760);
    g.fillStyle = ink; g.font = `600 44px ${body}`;
    (st.fives.length ? st.fives.slice(0, 6).map((f) => f.title + " (" + f.year + ")") : ["None this year. Harsh."]).forEach((t, i) => g.fillText(fit(t, W - 160), 80, 830 + i * 62));
  }
  g.fillStyle = dim; g.font = `500 34px ${body}`;
  const foot = [st.dirs[0] ? "Most watched director: " + st.dirs[0][0] + " (" + st.dirs[0][1] + ")" : null, layout === "wall" && min ? "Posters: " + (min === 5 ? "5★ only" : min + "★ and up") : null].filter(Boolean);
  foot.forEach((t, i) => g.fillText(fit(t, W - 160), 80, 1250 - (foot.length - 1 - i) * 46));
  return new Promise((res) => c.toBlob(res, "image/png"));
}
const hexA = (col, a) => {   // a CSS color at some opacity, for veils over the poster wall
  const m = String(col).trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return col.startsWith("rgb(") ? col.replace("rgb(", "rgba(").replace(")", `, ${a})`) : col;
  let h = m[1]; if (h.length === 3) h = h.split("").map((x) => x + x).join("");
  return `rgba(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)}, ${a})`;
};

// Posters for watched films you don't own (they only exist in the diary as a title and year): looked up on TMDB
// the first time they're shown, then remembered, including "none found".
const WATCH_ART = "shelf-watch-art";
function useWatchArt(items) {
  const [art, setArt] = useState(() => readJSON(WATCH_ART, {}));
  useEffect(() => {
    const todo = items.filter((x) => !x.film && art[x.title + "|" + x.year] === undefined);
    if (!todo.length || !navigator.onLine) return;
    let dead = false;
    pool(todo, 4, async (x) => {
      try {
        const r = await tmdb("/search/movie", { query: x.title, ...(x.year ? { year: x.year } : {}) });
        const m = (r.results || []).find((m) => (m.release_date || "").startsWith(x.year)) || (r.results || [])[0];
        return [x.title + "|" + x.year, m?.poster_path || ""];
      } catch { return null; }
    }).then((got) => {
      if (dead) return;
      setArt((a) => {
        const next = { ...a };
        got.filter(Boolean).forEach(([k, v]) => { next[k] = v; });
        store.set(WATCH_ART, JSON.stringify(next));
        return next;
      });
    });
    return () => { dead = true; };
  }, [items]);
  return art;
}

function Wrapped({ films, watchLog, want, onOpen, onPerson, onBackup, onCollage }) {
  // Without the full Letterboxd diary, only shelf history and the feed's last ~50 entries are here, so films you
  // don't own are mostly missing and "From your shelf" reads far too high. Imported diaries reach back months.
  const diaryIn = useMemo(() => {
    const cutoff = new Date(Date.now() - 75 * 864e5).toISOString().slice(0, 10);
    const owned = new Set(films.map((f) => f.key));
    return Object.entries(watchLog).some(([k, v]) => !owned.has(k) && entriesOf(v).some((e) => e.date < cutoff));
  }, [films, watchLog]);
  const years = useMemo(() => [...new Set(allWatches(films, watchLog).map((e) => e.date.slice(0, 4)))].sort().reverse(), [films, watchLog]);
  const [yr, setYr] = useState(() => (years.includes(String(thisYear())) ? String(thisYear()) : years[0] || String(thisYear())));
  const st = useMemo(() => wrapStats(films, watchLog, want, yr), [films, watchLog, want, yr]);
  const [msg, setMsg] = useState("");
  const [sel, setSel] = useState(null);
  const watchArt = useWatchArt(st ? st.fives : []);
  // Draw the card up front so you can see exactly what you're about to share.
  const [cardUrl, setCardUrl] = useState(null);
  const cardRef = useRef(null);
  const [cardLayout, setCardLayout] = usePref("shelf-card-layout", "numbers");
  const [cardLookPref, setCardLook] = usePref("shelf-card-look", "");   // "" = match the app
  const [cardMin, setCardMin] = useState(0);
  const cardLook = cardLookPref || appLookId();
  const wallFilms = useMemo(() => (st ? st.films.filter((f) => !cardMin || (f.best ?? 0) >= cardMin) : []), [st, cardMin]);
  const wallArt = useWatchArt(cardLayout === "wall" ? wallFilms : []);
  const postersFor = (list, art) => list.map((f) => ({ path: (f.film ? f.film.posterPath : art[f.title + "|" + f.year]) || null }));
  const cardOpts = useMemo(() => ({
    look: cardLook, min: cardMin,
    posters: cardLayout === "wall" ? postersFor(wallFilms, wallArt) : cardLayout === "fives" && st ? postersFor(st.fives, watchArt) : [],
  }), [cardLook, cardMin, cardLayout, wallFilms, wallArt, watchArt, st]);
  useEffect(() => {
    if (!st) return;
    let dead = false;
    const t = setTimeout(() => wrapCard(st, yr, { ...cardOpts, layout: cardLayout }).then((blob) => {
      if (dead || !blob) return;
      cardRef.current = blob;
      setCardUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(blob); });
    }).catch(() => {}), 150);
    return () => { dead = true; clearTimeout(t); };
  }, [st, yr, cardOpts, cardLayout]);
  const [cardThumbs, setCardThumbs] = useState({});
  useEffect(() => {
    if (!st) return;
    let dead = false;
    const t = setTimeout(async () => {
      const next = {};
      for (const [k] of CARD_LAYOUTS) {
        const posters = k === "wall" ? postersFor(wallFilms, wallArt) : k === "fives" ? postersFor(st.fives, watchArt) : [];
        try { next[k] = URL.createObjectURL(await wrapCard(st, yr, { ...cardOpts, posters, layout: k, sc: 0.3 })); } catch {}
      }
      if (dead) { Object.values(next).forEach(URL.revokeObjectURL); return; }
      setCardThumbs((old) => { Object.values(old).forEach(URL.revokeObjectURL); return next; });
    }, 500);
    return () => { dead = true; clearTimeout(t); };
  }, [st, yr, cardOpts]);
  const cardPalettes = useMemo(() => Object.fromEntries(COLLAGE_LOOKS.map(([k]) => [k, lookPalette(k)])), []);
  const appLook = appLookId();
  const share = async () => {
    setMsg("Making the card…");
    try {
      const blob = cardRef.current || await wrapCard(st, yr, { ...cardOpts, layout: cardLayout });
      const file = new File([blob], `the-shelf-${yr}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: yr + " in review" }); setMsg(""); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setMsg("Saved the card.");
    } catch (e) { setMsg(e?.name === "AbortError" ? "" : "Couldn't make the card."); }
  };
  const fmt = (d) => new Date(d + "T12:00:00").toLocaleDateString([], { month: "short", day: "numeric" });
  return (
    <div className="page stats wrapped">
      <div className="page-head">
        <h1>{yr} in review</h1>
        {years.length > 1 && (
          <label className="chip chip-x diary-year">{yr}<Icon d={I.down} size={11} sw={2.8} />
            <select value={yr} onChange={(e) => setYr(e.target.value)} aria-label="Year">{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
          </label>
        )}
      </div>
      {!st ? <p className="muted">Nothing logged in {yr} yet.</p> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 26, marginTop: -12 }}>
          {!diaryIn && (
            <div className="wrap-warn">
              <b>This is missing most of your year.</b> Your full Letterboxd diary isn't on this device yet, so it only counts films on your shelf plus your last ~50 Letterboxd entries. Films you watched but don't own are mostly left out, which is why "From your shelf" looks so high.
              <button className="link" onClick={onBackup}>Import your diary.csv</button>
            </div>
          )}
          <div className="wrap-hero"><b className="tnum">{st.watches}</b><span>watches, {st.unique} different films{st.rewatches ? `, ${st.rewatches} rewatches` : ""}.</span></div>
          <div className="strip four">
            <div><b>{st.avg != null ? st.avg.toFixed(1) + "★" : "–"}</b><span>Average</span></div>
            <div><b>{st.fives.length}</b><span>Five stars</span></div>
            <div><b>{st.shelfShare}%</b><span>From your shelf</span></div>
            <div><b>{st.streak}</b><span>Days in a row</span></div>
          </div>
          <p className="stat-lede">
            {st.firsts} first-time watches. Busiest month: <b>{st.busiest.label}</b> ({st.busiest.n}).
            {st.perDay && st.perDay[1] > 1 ? <> Biggest day: <b>{fmt(st.perDay[0])}</b>, {st.perDay[1]} films.</> : null}
            {st.hours ? <> About <b>{st.hours} hours</b> of films from your shelf.</> : null}
            {st.mostRe ? <> Rewatched most: {st.mostRe.film ? <button className="link inline" onClick={() => onOpen(st.mostRe.film)}>{st.mostRe.title}</button> : <b>{st.mostRe.title}</b>} ({st.mostRe.n} times).</> : null}
            {st.bought ? <> You added <b>{st.bought}</b> films to the shelf{st.gotWants ? `, ${st.gotWants} of them off the wishlist` : ""}.</> : null}
          </p>
          <section className="stat-section">
            <div className="stat-head"><h2>Month by month</h2><span className="tnum">{st.months[sel ?? st.months.indexOf(st.busiest)].label} · {st.months[sel ?? st.months.indexOf(st.busiest)].n}</span></div>
            <Bars data={st.months} height={110} sel={sel ?? st.months.indexOf(st.busiest)} setSel={setSel} label="Watches by month" />
          </section>
          {st.fives.length > 0 && (
            <section className="stat-section">
              <div className="stat-head"><h2>Five stars</h2><span className="tnum">{st.fives.length}</span></div>
              <div className="wrap-row">
                {st.fives.map((f) => (
                  <button key={f.id} className="shelf-item" onClick={() => f.film && onOpen(f.film)} disabled={!f.film}>
                    {f.film ? <Poster path={f.film.posterPath} title={f.title} size="w185" />
                      : watchArt[f.title + "|" + f.year] ? <Poster path={watchArt[f.title + "|" + f.year]} title={f.title} size="w185" />
                      : <div className="poster wrap-blank"><span>{f.title}</span></div>}
                    <span className="wrap-cap">{f.title}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          {st.dirs.length > 0 && (
            <section className="stat-section">
              <div className="stat-head"><h2>Directors you kept coming back to</h2></div>
              {st.dirs.map(([n, k]) => <button key={n} className="list-row" onClick={() => onPerson?.(n)} style={{ width: "100%", textAlign: "left" }}><span className="grow">{n}</span><span className="tnum muted">{k}</span></button>)}
              <span className="muted" style={{ fontSize: 13 }}>Counted from films on your shelf.</span>
            </section>
          )}
          <section className="stat-section">
            <div className="stat-head"><h2>Bookends</h2></div>
            {[["First", st.first], ["Latest", st.last]].map(([l, e]) => (
              <button key={l} className="list-row" disabled={!e.film} onClick={() => e.film && onOpen(e.film)} style={{ width: "100%", textAlign: "left", color: "inherit" }}><span className="grow">{l}: {e.title}</span><span className="tnum muted">{fmt(e.date)}</span></button>
            ))}
          </section>
          <section className="stat-section">
            <div className="collage-preview">{cardUrl ? <img src={cardUrl} alt={`Your ${yr} in review card`} /> : <div className="collage-wait muted">Drawing the card…</div>}</div>
            {cardLayout === "wall" && (
              <div className="chips collage-chips" aria-label="Posters on the wall">
                {[[0, "All posters"], [4, "4★ and up"], [5, "5★ only"]].map(([m, l]) => <button key={m} className={"chip" + (cardMin === m ? " on" : "")} onClick={() => setCardMin(m)}>{l}</button>)}
              </div>
            )}
            <div className="section-label caps">Layout</div>
            <div className="collage-layouts three" role="radiogroup" aria-label="Card layout">
              {CARD_LAYOUTS.map(([k, l]) => (
                <button key={k} role="radio" aria-checked={cardLayout === k} className={"collage-thumb" + (cardLayout === k ? " on" : "")} onClick={() => setCardLayout(k)}>
                  <span className="collage-thumb-img">{cardThumbs[k] ? <img src={cardThumbs[k]} alt="" /> : null}</span><span>{l}</span>
                </button>
              ))}
            </div>
            <div className="section-label caps">Look</div>
            <div className="collage-looks" role="radiogroup" aria-label="Card look">
              {COLLAGE_LOOKS.map(([k, l]) => {
                const p = cardPalettes[k];
                return (
                  <button key={k} role="radio" aria-checked={cardLook === k} className={"collage-look" + (cardLook === k ? " on" : "")} onClick={() => setCardLook(k === appLook ? "" : k)}>
                    <span className="collage-swatch" style={{ background: p.bg, color: p.ink, fontFamily: p.disp, boxShadow: `inset 0 0 0 1px ${p.rule}` }}>Aa<i style={{ background: p.accBg }} /></span>
                    <span>{l}</span>{k === appLook && <small>App theme</small>}
                  </button>
                );
              })}
            </div>
            <button className="btn btn-primary" style={{ height: 48 }} onClick={share}>Share your {yr}</button>
            {onCollage && <button className="btn btn-outline" style={{ height: 48 }} onClick={() => onCollage({ range: "year", off: +yr - thisYear() })}>Make a poster collage</button>}
            {msg && <span className="muted" style={{ fontSize: 13 }}>{msg}</span>}
          </section>
        </div>
      )}
    </div>
  );
}

// ─── COLLAGE ────────────────────────────────────────────────────────────
// A poster collage of a week, month or year of watches, drawn onto a 1080x1350 canvas in the current theme.
// One tile per film (a rewatch inside the range counts the film once and says x2); a corner mark for films on your shelf.
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function collageRange(range, off) {
  const now = new Date(); now.setHours(12, 0, 0, 0);
  if (range === "week") {
    const s = new Date(now); s.setDate(s.getDate() - s.getDay() + off * 7);   // weeks run Sunday to Saturday
    const e = new Date(s); e.setDate(e.getDate() + 6);
    const md = (d, withMonth) => d.toLocaleDateString([], withMonth ? { month: "short", day: "numeric" } : { day: "numeric" });
    const label = "Week of " + md(s, true) + "–" + md(e, s.getMonth() !== e.getMonth()) + (s.getFullYear() !== now.getFullYear() ? ", " + e.getFullYear() : "");
    return { start: isoDay(s), end: isoDay(e), label, eyebrow: "MY WEEK IN FILM" };
  }
  if (range === "month") {
    const s = new Date(now.getFullYear(), now.getMonth() + off, 1, 12), e = new Date(s.getFullYear(), s.getMonth() + 1, 0, 12);
    return { start: isoDay(s), end: isoDay(e), label: MONTHS[s.getMonth()] + " " + s.getFullYear(), eyebrow: "MY MONTH IN FILM" };
  }
  const y = now.getFullYear() + off;
  return { start: y + "-01-01", end: y + "-12-31", label: String(y), eyebrow: "MY YEAR IN FILM" };
}
function collageItems(all, start, end, min) {
  const by = new Map(), seenBefore = new Set();
  all.forEach((w) => { const k = w.film ? w.film.key : w.title + "|" + w.year; if (w.date < start) seenBefore.add(k); });
  all.filter((w) => w.date >= start && w.date <= end).sort((a, b) => a.date.localeCompare(b.date)).forEach((w) => {
    const k = w.film ? w.film.key : w.title + "|" + w.year;
    const it = by.get(k) || { key: k, title: w.title, year: w.year, film: w.film, date: w.date, n: 0, rating: null, rated: [], rewatch: seenBefore.has(k) };
    it.n++; if (w.rewatch) it.rewatch = true; if (w.rating != null) { it.rating = Math.max(it.rating ?? 0, w.rating); it.rated.push(w.rating); }
    by.set(k, it);
  });
  return [...by.values()].filter((it) => !min || (it.rating ?? 0) >= min);
}
// Posters the canvas can read: TMDB directly if it allows it, else the same image through this site's /api/img.
const collageImgs = new Map();
function collagePoster(path, size) {
  const k = size + path;
  if (!collageImgs.has(k)) collageImgs.set(k, (async () => {
    if (tmdbCors !== false) {
      try { const im = await loadImg(img(path, size)); tmdbCors = true; return im; } catch { if (tmdbCors === null) tmdbCors = false; }
    }
    try { return await loadImg("/api/img?p=" + encodeURIComponent(path) + "&size=" + size); } catch { return null; }
  })());
  return collageImgs.get(k);
}
function collageLayout(n, bw, bh) {
  let best = null;   // biggest tiles that fit; among equals (capped size), the fewest rows
  for (let c = 1; c <= 40; c++) {
    const gap = c <= 3 ? 22 : c <= 6 ? 14 : c <= 10 ? 8 : 5;
    const w = Math.min(300, (bw - (c - 1) * gap) / c), h = w * 1.5, rows = Math.ceil(n / c);
    if (rows * h + (rows - 1) * gap > bh) continue;
    if (!best || w > best.w + 0.5 || (Math.abs(w - best.w) <= 0.5 && rows < best.rows)) best = { c, w, h, gap, rows };
  }
  if (best) return best;
  const c = 40, gap = 3, rows = Math.ceil(n / c);   // past 40 across it's confetti anyway, but it still has to fit
  const w = Math.min((bw - (c - 1) * gap) / c, (bh - (rows - 1) * gap) / rows / 1.5);
  return { c, w, h: w * 1.5, gap, rows };
}
// The colors and type of a look, read off the stylesheet by switching to it for an instant (no paint happens in between).
// "" is whatever the app is wearing right now; "<look>-dark" is the dark tone of a look that has one (Catalog, Editorial, Video Club, Gallery, Colorfield).
const COLLAGE_LOOKS = Object.entries(LOOKS).flatMap(([k, l]) => {
  const name = l.name.replace(" (original)", "");
  return TONED.has(k) ? [[k, name], [k + "-dark", name + " dark"]] : [[k, name]];
});
function appLookId() {
  const r = document.documentElement.dataset;
  return r.look ? (TONED.has(r.look) && r.tone === "dark" ? r.look + "-dark" : r.look) : "archive";
}
function lookPalette(id) {
  const root = document.documentElement, was = { look: root.dataset.look, tone: root.dataset.tone };
  const [look, tone] = /-dark$/.test(id || "") ? [id.slice(0, -5), "dark"] : [id, null];
  if (look && look !== "archive") root.dataset.look = look; else delete root.dataset.look;
  if (tone) root.dataset.tone = tone; else delete root.dataset.tone;
  const acc = accentOf(look || "archive"), wasAcc = root.dataset.accent;
  if (acc) root.dataset.accent = acc; else delete root.dataset.accent;
  const css = getComputedStyle(root), v = (n, d) => (css.getPropertyValue(n) || "").trim() || d;
  const p = {
    id: id || "archive", bg: v("--bg", "#0a0a0b"), bg2: v("--bg-2", "#1a1a1c"), ink: v("--label", "#f6f4f0"), dim: v("--label-2", "#aaa"),
    acc: v("--accent-text", "#e6c98a"), accBg: v("--accent", "#e6c98a"), rule: v("--rule", "rgba(255,255,255,0.2)"),
    disp: v("--font-display", "") || v("--font", "system-ui"), body: v("--font", "system-ui"),
  };
  if (was.look) root.dataset.look = was.look; else delete root.dataset.look;
  if (was.tone) root.dataset.tone = was.tone; else delete root.dataset.tone;
  if (wasAcc) root.dataset.accent = wasAcc; else delete root.dataset.accent;
  return p;
}
const COLLAGE_LAYOUTS = [["grid", "Grid"], ["calendar", "Calendar"], ["contact", "Contact sheet"], ["billing", "Top billing"]];
const layoutFits = (layout, kind) => layout !== "calendar" || kind !== "year";

// Draws at 1080x1350 (sc scales it down for the picker thumbnails). `items` is one per film, `raw` one per watch.
async function drawCollage({ items, raw, rg, opt, art, layout, look, min = 0, sc = 1 }) {
  const P = lookPalette(look);
  try { await Promise.all([document.fonts.load(`700 40px ${P.disp}`), document.fonts.load(`600 30px ${P.body}`)]); } catch {}
  const W = 1080, H = 1350, M = 60, top = 232, foot = 118;
  const c = document.createElement("canvas"); c.width = Math.round(W * sc); c.height = Math.round(H * sc);
  const g = c.getContext("2d"); g.scale(sc, sc);
  g.fillStyle = P.bg; g.fillRect(0, 0, W, H);
  const id = P.id;
  // A little of each look's personality behind the posters.
  if (id === "videostore") { g.fillStyle = "#1fa39a"; g.fillRect(0, 214, W, 8); }
  if (id === "grindhouse") { g.fillStyle = "#b02616"; g.fillRect(0, 210, W, 6); g.fillStyle = P.accBg; g.fillRect(0, 216, W, 4); }
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const caps = ["terminal", "grindhouse"].includes(id);
  const title = caps ? rg.label.toUpperCase() : rg.label;
  g.textBaseline = "alphabetic";
  g.fillStyle = P.acc; g.font = `600 30px ${P.body}`;
  // Say when it's filtered, so a 5★-only year doesn't pass for the whole year.
  g.fillText("THE SHELF · " + rg.eyebrow + (min === 5 ? " · 5★ ONLY" : min ? " · " + min + "★ AND UP" : ""), M, 100);
  let fs = 84; do { g.font = `800 ${fs}px ${P.disp}`; fs -= 2; } while (g.measureText(title).width > W - 2 * M && fs > 30);
  if (id === "terminal") { g.shadowColor = "rgba(255,176,0,0.6)"; g.shadowBlur = 16; }
  if (id === "grindhouse") { g.fillStyle = "#b02616"; g.fillText(title, M + 4, 194); }
  g.fillStyle = id === "grindhouse" ? P.accBg : P.ink; g.fillText(title, M, 190); g.shadowBlur = 0;

  const bw = W - 2 * M, bh = H - top - foot;
  const posterOf = (x) => (x.film ? x.film.posterPath : art[x.title + "|" + x.year]) || null;
  const loadAll = async (list, w) => {
    const size = w >= 200 ? "w342" : w >= 100 ? "w185" : "w92";
    return pool(list.map((x) => posterOf(x)), 8, async (p) => (p ? collagePoster(p, size) : null));
  };
  // One poster with its overlays. s scales the overlays to the tile.
  const tile = (x0, y0, w, h, it, im, o = {}) => {
    const r = o.square ? 0 : Math.max(2, w * 0.035), s = w / 240;
    g.save(); rr(x0, y0, w, h, r); g.clip();
    if (im) g.drawImage(im, x0, y0, w, h);
    else { g.fillStyle = P.bg2; g.fillRect(x0, y0, w, h); if (w >= 70) { g.fillStyle = P.dim; g.font = `600 ${Math.round(w * 0.11)}px ${P.body}`; wrapText(g, it.title, x0 + w * 0.08, y0 + h * 0.18, w * 0.84, w * 0.14, 5); } }
    if (opt.stars && it.rating != null && w >= 60) {
      const band = Math.max(18, 54 * s), gr = g.createLinearGradient(0, y0 + h - band * 1.6, 0, y0 + h);
      gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,0.85)");
      g.fillStyle = gr; g.fillRect(x0, y0 + h - band * 1.6, w, band * 1.6);
      g.fillStyle = P.acc; g.font = `600 ${Math.max(10, Math.round(30 * s))}px ${P.body}`; g.fillText(stars(it.rating), x0 + 10 * s + 2, y0 + h - 12 * s - 2);
    }
    const pill = (t, px, py) => {
      g.font = `700 ${Math.max(10, Math.round(22 * s))}px ${P.body}`;
      const ph = Math.max(14, 34 * s), pw = g.measureText(t).width + ph * 0.7;
      g.fillStyle = "rgba(0,0,0,0.72)"; rr(px, py, pw, ph, ph / 2); g.fill(); g.fillStyle = "#fff"; g.fillText(t, px + ph * 0.35, py + ph * 0.72);
      return ph;
    };
    let py = y0 + 10 * s + 2;
    if (o.dates && w >= 90) py += pill(new Date(it.date + "T12:00:00").toLocaleDateString([], { month: "short", day: "numeric" }), x0 + 10 * s + 2, py) + 6 * s;
    if (w >= 80 && (it.n > 1 || it.rewatch)) pill(it.n > 1 ? "×" + it.n : "↻", x0 + 10 * s + 2, py);
    if (opt.shelf && it.film) { const t = Math.max(10, 46 * s); g.fillStyle = P.accBg; g.beginPath(); g.moveTo(x0 + w - t, y0); g.lineTo(x0 + w, y0); g.lineTo(x0 + w, y0 + t); g.closePath(); g.fill(); }
    g.restore();
  };

  const shown = layout === "calendar" ? raw : items;
  if (!shown.length) { g.fillStyle = P.dim; g.font = `500 40px ${P.body}`; g.fillText("Nothing watched yet.", M, top + 80); }
  else if (layout === "calendar") {
    const day0 = new Date(rg.start + "T12:00:00"), dEnd = new Date(rg.end + "T12:00:00");
    const days = []; for (let d = new Date(day0); d <= dEnd; d.setDate(d.getDate() + 1)) days.push(isoDay(d));
    const byDay = new Map(); raw.forEach((w) => byDay.set(w.date, [...(byDay.get(w.date) || []), w]));
    const lead = day0.getDay(), rows = Math.ceil((lead + days.length) / 7), gap = 8, headH = 40;
    const cw = (bw - 6 * gap) / 7;
    const ch = rg.kind === "week" ? bh - headH : Math.min(cw * 1.5 + 34, (bh - headH - (rows - 1) * gap) / rows);
    const y0 = top + (bh - headH - rows * ch - (rows - 1) * gap) / 2;
    g.fillStyle = P.dim; g.font = `700 22px ${P.body}`;
    ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].forEach((d, i) => g.fillText(d, M + i * (cw + gap) + 6, y0 + 26));
    const all = days.map((d) => byDay.get(d) || []).flat();
    const ims = new Map((await loadAll(all, cw)).map((im, i) => [all[i], im]));
    days.forEach((d, i) => {
      const k = lead + i, x = M + (k % 7) * (cw + gap), y = y0 + headH + Math.floor(k / 7) * (ch + gap);
      const list = byDay.get(d) || [];
      g.fillStyle = list.length ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.025)"; rr(x, y, cw, ch, 8); g.fill();
      g.fillStyle = list.length ? P.ink : P.dim; g.font = `700 ${rg.kind === "week" ? 30 : 22}px ${P.body}`; g.fillText(String(+d.slice(8)), x + 8, y + (rg.kind === "week" ? 34 : 24));
      if (!list.length) return;
      const top2 = y + (rg.kind === "week" ? 46 : 30), room = ch - (top2 - y) - 4;
      if (rg.kind === "week") {   // a column per day: that day's films stacked
        const pw = cw - 8, ph = Math.min(pw * 1.5, (room - (list.length - 1) * 6) / list.length), w = ph / 1.5;
        list.forEach((it, j) => tile(x + (cw - w) / 2, top2 + j * (ph + 6), w, ph, it, ims.get(it)));
      } else {                    // a square per day: one poster, or two side by side, or two and "+n"
        const many = list.length > 1, pw = many ? (cw - 12) / 2 : cw - 8, ph = Math.min(pw * 1.5, room), w = ph / 1.5;
        list.slice(0, 2).forEach((it, j) => tile(x + (many ? 4 + j * (w + 4) : (cw - w) / 2), top2, w, ph, it, ims.get(it)));
        if (list.length > 2) { g.fillStyle = P.acc; g.font = `700 20px ${P.body}`; const t = "+" + (list.length - 2); g.fillText(t, x + cw - g.measureText(t).width - 8, y + 24); }
      }
    });
  } else if (layout === "contact") {
    // Strips of 35mm: sprockets top and bottom, edge numbers and dates along the edge.
    // Frame size is the smaller of what the width and the height allow, so even a whole year stays inside the card.
    const n = items.length; let L = null;
    for (let cols = 1; cols <= 40; cols++) {
      const rows = Math.ceil(n / cols), sg = rows > 8 ? 6 : 18;
      const byW = Math.min(250, (bw - 40) / cols - 6), byH = (bh - (rows - 1) * sg) / (rows * 1.9);
      const fw = Math.min(byW, byH), fh = fw * 1.5, band = fw * 0.2, sh = fh + band * 2;
      if (!L || fw > L.fw + 0.5 || (Math.abs(fw - L.fw) <= 0.5 && rows < L.rows)) L = { cols, fw, fh, band, sh, rows, sg };
    }
    const ims = await loadAll(items, L.fw);
    const y0 = top + (bh - (L.rows * L.sh + (L.rows - 1) * L.sg)) / 2;
    for (let r = 0; r < L.rows; r++) {
      const inRow = Math.min(L.cols, n - r * L.cols), sw = inRow * (L.fw + 6) + 40, sx = M + (bw - sw) / 2, sy = y0 + r * (L.sh + L.sg);
      g.fillStyle = "#0d0c0b"; g.fillRect(sx, sy, sw, L.sh);
      const hole = L.band * 0.42, step = hole * 2;
      g.fillStyle = P.bg;
      for (let hx = sx + step / 2; hx < sx + sw - hole; hx += step) { rr(hx, sy + (L.band - hole) / 2, hole, hole * 0.8, 2); g.fill(); rr(hx, sy + L.sh - L.band + (L.band - hole) / 2 + 2, hole, hole * 0.8, 2); g.fill(); }
      for (let k = 0; k < inRow; k++) {
        const i = r * L.cols + k, it = items[i], fx = sx + 20 + k * (L.fw + 6), fy = sy + L.band;
        tile(fx, fy, L.fw, L.fh, it, ims[i], { square: true, dates: false });
        if (L.fw >= 70) {
          g.fillStyle = "#e8a33a"; g.font = `600 ${Math.max(10, Math.round(L.band * 0.5))}px ui-monospace, Menlo, monospace`;
          const t = String(i + 1) + "▸" + (opt.dates ? "  " + new Date(it.date + "T12:00:00").toLocaleDateString([], { month: "short", day: "2-digit" }).toUpperCase() : "");
          g.fillText(t, fx + 2, sy + L.sh - L.band * 0.22);
        }
      }
    }
} else if (layout === "billing") {
    // Top billing: the best of the range as a one-sheet, the next four beside it, the rest along the bottom.
    const rank = items.slice().sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.date.localeCompare(a.date));
    const hero = rank[0], next = rank.slice(1, 5), rest = items.filter((it) => it !== hero && !next.includes(it));
    const hw = next.length ? 500 : 560, hh = hw * 1.5, restH = rest.length ? bh - hh - 34 : 0;
    const ims = new Map((await loadAll(rank, 240)).map((im, i) => [rank[i], im]));
    const hx = next.length ? M : M + (bw - hw) / 2, hy = top + (rest.length ? 0 : (bh - hh) / 2);
    tile(hx, hy, hw, hh, hero, ims.get(hero), { dates: opt.dates });
    if (next.length) {
      const nw = (bw - hw - 20 - 14) / 2, nh = nw * 1.5, gy = hy + (hh - (2 * nh + 14)) / 2;
      next.forEach((it, i) => tile(M + hw + 20 + (i % 2) * (nw + 14), gy + Math.floor(i / 2) * (nh + 14), nw, nh, it, ims.get(it), { dates: opt.dates }));
    }
    if (rest.length) {
      const L = collageLayout(rest.length, bw, restH), ry = hy + hh + 34 + (restH - (L.rows * L.h + (L.rows - 1) * L.gap)) / 2;
      rest.forEach((it, i) => {
        const row = Math.floor(i / L.c), col = i % L.c, inRow = Math.min(L.c, rest.length - row * L.c), rowW = inRow * L.w + (inRow - 1) * L.gap;
        tile(M + (bw - rowW) / 2 + col * (L.w + L.gap), ry + row * (L.h + L.gap), L.w, L.h, it, ims.get(it) || null, { dates: false });
      });
    }
  } else {
    const n = items.length, L = collageLayout(n, bw, bh), ims = await loadAll(items, L.w);
    const gridH = L.rows * L.h + (L.rows - 1) * L.gap, y0 = top + Math.max(0, (bh - gridH) / 2);
    items.forEach((it, i) => {
      const row = Math.floor(i / L.c), col = i % L.c, inRow = Math.min(L.c, n - row * L.c), rowW = inRow * L.w + (inRow - 1) * L.gap;
      tile(M + (bw - rowW) / 2 + col * (L.w + L.gap), y0 + row * (L.h + L.gap), L.w, L.h, it, ims[i], { dates: opt.dates });
    });
  }
  if (id === "terminal") { g.fillStyle = "rgba(0,0,0,0.16)"; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 2); }
  // Footer: the numbers, and what the corner mark means.
  const owned = items.filter((it) => it.film).length, rated = items.flatMap((it) => it.rated);
  const cap = [items.length + (items.length === 1 ? " film" : " films"), owned + " from my shelf", rated.length ? "avg " + (rated.reduce((a, b) => a + b, 0) / rated.length).toFixed(1) + "★" : null].filter(Boolean).join("  ·  ");
  g.font = `500 26px ${P.body}`;
  const legendW = opt.shelf && owned ? g.measureText("on my shelf").width + 50 : 0;
  let cf = 34; do { g.font = `600 ${cf}px ${P.body}`; cf -= 1; } while (g.measureText(cap).width > W - 2 * M - legendW - 20 && cf > 18);
  g.fillStyle = P.ink; g.fillText(cap, M, H - 52);
  if (opt.shelf && owned) {
    g.font = `500 26px ${P.body}`; const lw = g.measureText("on my shelf").width, t = 22, lx = W - M - lw;
    g.fillStyle = P.dim; g.fillText("on my shelf", lx, H - 54);
    g.fillStyle = P.accBg; g.beginPath(); g.moveTo(lx - 14 - t, H - 74); g.lineTo(lx - 14, H - 74); g.lineTo(lx - 14, H - 74 + t); g.closePath(); g.fill();
  }
  return new Promise((res) => c.toBlob(res, "image/png"));
}
function wrapText(g, text, x, y, max, lh, maxLines) {
  const words = String(text).split(/\s+/); let line = "", n = 0;
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (g.measureText(t).width > max && line) { g.fillText(line, x, y + n * lh); n++; line = w; if (n >= maxLines) return; } else line = t;
  }
  if (line && n < maxLines) g.fillText(line, x, y + n * lh);
}

function Collage({ films, watchLog, init }) {
  const all = useMemo(() => allWatches(films, watchLog), [films, watchLog]);
  const [range, setRange] = useState(init?.range || "month");
  const [off, setOff] = useState(init?.off || 0);
  const [min, setMin] = useState(init?.range === "year" ? 4 : 0);
  const [opt, setOpt] = useState({ stars: true, dates: init?.range !== "year", shelf: true });
  const [layoutPref, setLayout] = usePref("shelf-collage-layout", "grid");
  const [lookPref, setLook] = usePref("shelf-collage-look", "");   // "" = match the app
  const [showOpts, setShowOpts] = useState(false);
  const rg = useMemo(() => ({ ...collageRange(range, off), kind: range }), [range, off]);
  const layout = layoutFits(layoutPref, range) ? layoutPref : "grid";
  const look = lookPref || appLookId();
  const items = useMemo(() => collageItems(all, rg.start, rg.end, min), [all, rg, min]);
  const raw = useMemo(() => all.filter((w) => w.date >= rg.start && w.date <= rg.end && (!min || (w.rating ?? 0) >= min)).sort((a, b) => a.date.localeCompare(b.date)), [all, rg, min]);
  const art = useWatchArt(items);
  const [url, setUrl] = useState(null);
  const [thumbs, setThumbs] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const blobRef = useRef(null);
  const missingArt = items.some((it) => !it.film && art[it.title + "|" + it.year] === undefined);
  const [waited, setWaited] = useState(false);   // wait for poster lookups, but never more than a few seconds
  useEffect(() => { const t = setTimeout(() => setWaited(true), 3500); return () => clearTimeout(t); }, []);
  const ready = !missingArt || waited;
  useEffect(() => {
    if (!ready) return;
    let dead = false; setBusy(true);
    const t = setTimeout(async () => {
      try {
        const blob = await drawCollage({ items, raw, rg, opt, art, layout, look, min });
        if (dead) return;
        blobRef.current = blob;
        setUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(blob); });
      } catch { if (!dead) setMsg("Couldn't draw the collage."); }
      if (!dead) setBusy(false);
    }, 150);
    return () => { dead = true; clearTimeout(t); };
  }, [items, raw, rg, opt, art, layout, look, min, ready]);
  // Small live previews of each layout, so you're choosing between pictures, not names.
  useEffect(() => {
    if (!ready) return;
    let dead = false;
    const t = setTimeout(async () => {
      const next = {};
      for (const [k] of COLLAGE_LAYOUTS) {
        if (!layoutFits(k, range)) continue;
        try { const b = await drawCollage({ items, raw, rg, opt, art, layout: k, look, min, sc: 0.3 }); next[k] = URL.createObjectURL(b); } catch {}
      }
      if (dead) { Object.values(next).forEach(URL.revokeObjectURL); return; }
      setThumbs((old) => { Object.values(old).forEach(URL.revokeObjectURL); return next; });
    }, 400);
    return () => { dead = true; clearTimeout(t); };
  }, [items, raw, rg, opt, art, look, range, min, ready]);
  const setR = (r) => { setRange(r); setOff(0); setMin(r === "year" ? 4 : 0); setOpt((o) => ({ ...o, dates: r !== "year" })); };
  const usable = COLLAGE_LAYOUTS.filter(([k]) => layoutFits(k, range)).map(([k]) => k);
  const swipe = useRef(null);
  const onDown = (e) => { swipe.current = { x: e.clientX, y: e.clientY }; };
  const onUp = (e) => {
    const s = swipe.current; swipe.current = null; if (!s) return;
    const dx = e.clientX - s.x; if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(e.clientY - s.y)) return;
    const i = usable.indexOf(layout), j = Math.max(0, Math.min(usable.length - 1, i + (dx < 0 ? 1 : -1)));
    if (j !== i) setLayout(usable[j]);
  };
  const share = async () => {
    const blob = blobRef.current; if (!blob) return;
    const name = "the-shelf-" + rg.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".png";
    try {
      const file = new File([blob], name, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: rg.label }); setMsg(""); return; }
      const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(u), 2000); setMsg("Saved the collage.");
    } catch (e) { setMsg(e?.name === "AbortError" ? "" : "Couldn't share it."); }
  };
  const palettes = useMemo(() => Object.fromEntries(COLLAGE_LOOKS.map(([k]) => [k, lookPalette(k)])), []);
  const appLook = appLookId();
  const tog = (k) => setOpt((o) => ({ ...o, [k]: !o[k] }));
  const many = items.length > 120;
  return (
    <div className="page collage">
      <div className="page-head"><h1>Collage</h1></div>
      <div className="seg" role="tablist" aria-label="Range">
        {[["week", "Week"], ["month", "Month"], ["year", "Year"]].map(([k, l]) => <button key={k} role="tab" aria-selected={range === k} className={range === k ? "on" : ""} onClick={() => setR(k)}>{l}</button>)}
      </div>
      <div className="collage-nav">
        <button className="icon-btn" onClick={() => setOff(off - 1)} aria-label="Earlier"><Icon d={I.back} size={18} sw={2.4} /></button>
        <span className="tnum">{rg.label}</span>
        <button className="icon-btn" onClick={() => setOff(off + 1)} disabled={off >= 0} aria-label="Later" style={{ transform: "scaleX(-1)" }}><Icon d={I.back} size={18} sw={2.4} /></button>
      </div>
      <div className="chips collage-chips">
        {[[0, "Everything"], [4, "4★ and up"], [5, "5★ only"]].map(([m, l]) => <button key={m} className={"chip" + (min === m ? " on" : "")} onClick={() => setMin(m)}>{l}</button>)}
        <button className={"chip" + (showOpts ? " on" : "")} aria-expanded={showOpts} onClick={() => setShowOpts(!showOpts)}>Options</button>
      </div>
      {showOpts && (
        <div className="chips collage-chips" aria-label="Show on the posters">
          <span className="muted" style={{ fontSize: 13 }}>Show</span>
          {[["stars", "Stars"], ["dates", "Dates"], ["shelf", "Shelf mark"]].map(([k, l]) => <button key={k} className={"chip" + (opt[k] ? " on" : "")} aria-pressed={opt[k]} onClick={() => tog(k)}>{l}</button>)}
        </div>
      )}
      <div className={"collage-preview" + (busy ? " busy" : "")} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => (swipe.current = null)}>
        {url ? <img src={url} alt={`Collage of ${items.length} films, ${rg.label}`} draggable={false} /> : <div className="collage-wait muted">Finding posters…</div>}
      </div>
      {many && min < 5 && layout !== "calendar" && <p className="muted" style={{ fontSize: 13, margin: 0 }}>{items.length} films is a lot of confetti at phone size. {min ? "“5★ only”" : "“4★ and up”"} makes a better picture.</p>}
      <div className="section-label caps">Layout</div>
      <div className="collage-layouts" role="radiogroup" aria-label="Layout">
        {COLLAGE_LAYOUTS.map(([k, l]) => {
          const ok = layoutFits(k, range);
          return (
            <button key={k} role="radio" aria-checked={layout === k} disabled={!ok} className={"collage-thumb" + (layout === k ? " on" : "")} onClick={() => setLayout(k)}>
              <span className="collage-thumb-img">{ok && thumbs[k] ? <img src={thumbs[k]} alt="" /> : null}</span>
              <span>{l}</span>{!ok && <small>Week &amp; month</small>}
            </button>
          );
        })}
      </div>
      <div className="section-label caps">Look</div>
      <div className="collage-looks" role="radiogroup" aria-label="Look">
        {COLLAGE_LOOKS.map(([k, l]) => {
          const p = palettes[k];
          return (
            <button key={k} role="radio" aria-checked={look === k} className={"collage-look" + (look === k ? " on" : "")} onClick={() => setLook(k === appLook ? "" : k)}>
              <span className="collage-swatch" style={{ background: p.bg, color: p.ink, fontFamily: p.disp, boxShadow: `inset 0 0 0 1px ${p.rule}` }}>
                Aa<i style={{ background: p.accBg }} />
              </span>
              <span>{l}</span>{k === appLook && <small>App theme</small>}
            </button>
          );
        })}
      </div>
      <button className="btn btn-primary" style={{ height: 48 }} disabled={!url || busy || !items.length} onClick={share}>Share collage</button>
      {msg && <span className="muted" style={{ fontSize: 13 }}>{msg}</span>}
    </div>
  );
}

// ─── STORE MODE ─────────────────────────────────────────────────────────
// Scan a disc in a shop: do you own it, which copy, is this one an upgrade, is it on the wishlist? Barcodes go through
// api/upc.js to get the retail title (online only); a barcode you've matched before is remembered, so a second scan
// works offline. Typing a title always works, signal or not.
const UPC_KEY = "shelf-upc";
// Barcode -> { title, format, label, pkg, retail }. Remembered barcodes answer offline; new ones go to api/upc.js.
async function lookupUpc(code) {
  const mem = readJSON(UPC_KEY, {})[code];
  if (mem?.title) return { ...mem, code };
  if (!navigator.onLine) throw new Error("No signal, and this barcode hasn't been scanned before. Type the title instead.");
  const r = await fetch("/api/upc?code=" + code);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Couldn't look that barcode up.");
  const { cleanRetailTitle } = await import("./scan.js");
  return { ...cleanRetailTitle(j.title), retail: j.title, code };
}
function rememberUpc(code, v) {
  if (!code) return;
  const all = readJSON(UPC_KEY, {});
  all[code] = { ...(all[code] || {}), ...v };
  store.set(UPC_KEY, JSON.stringify(all));
}
// The camera viewfinder. Calls onCode once with the first barcode it reads.
function CameraScan({ onCode, onError }) {
  const videoRef = useRef(null);
  useEffect(() => {
    let stop = null, dead = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser can't use the camera here. Type the title instead.");
        const { startScanner } = await import("./scan.js");
        const s = await startScanner(videoRef.current, (code) => { if (!dead) { navigator.vibrate?.(30); onCode(code); } });
        if (dead) s(); else stop = s;
      } catch (e) {
        onError(e?.name === "NotAllowedError" ? "Camera access is off for The Shelf. Allow it in Settings, or type the title." : e.message || "Couldn't start the camera.");
      }
    })();
    return () => { dead = true; stop?.(); };
  }, []);
  return (
    <div className="store-cam">
      <video ref={videoRef} muted playsInline />
      <div className="store-frame" />
      <span className="store-hint">Point at the barcode on the back</span>
    </div>
  );
}
function StoreSheet({ films, wants, onClose, onOpenFilm, onOpenWant, onAddWant, onAddShelf }) {
  const videoRef = useRef(null);
  const stopRef = useRef(null);
  const [mode, setMode] = useState("scan"); // scan | looking | result | error
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [hit, setHit] = useState(null);     // { retail, title, format, label, code, match, guess }
  const [added, setAdded] = useState(false);
  const known = useRef(readJSON(UPC_KEY, {}));
  const remember = (code, v) => { if (!code) return; known.current[code] = v; store.set(UPC_KEY, JSON.stringify(known.current)); };

  const stopCam = () => { stopRef.current?.(); stopRef.current = null; };
  const startCam = async () => {
    setErr("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser can't use the camera here. Type the title instead.");
      const { startScanner } = await import("./scan.js");
      stopRef.current = await startScanner(videoRef.current, onCode);
    } catch (e) {
      setErr(e?.name === "NotAllowedError" ? "Camera access is off for The Shelf. Allow it in Settings, or type the title." : e.message || "Couldn't start the camera.");
    }
  };
  useEffect(() => { if (mode === "scan") startCam(); return stopCam; }, [mode]);

  const resolve = async ({ title, format = "", label = "", retail = "", code = "" }) => {
    const { findOnShelf } = await import("./scan.js");
    const remembered = code && known.current[code];
    let match = null;
    if (remembered) {
      const f = films.find((x) => x.key === remembered.key);
      const w = !f && wants.find((x) => wantId(x) === remembered.key && !x.bought);
      match = f ? { kind: "owned", film: f } : w ? { kind: "want", want: w } : null;
    }
    match = match || findOnShelf(title, films, wants);
    let guess = null;
    if (!match && navigator.onLine) {
      try {
        const r = await tmdb("/search/movie", { query: title, include_adult: "false", language: "en-US" });
        const m = (r.results || [])[0];
        if (m) guess = { name: m.title, year: (m.release_date || "").slice(0, 4), tmdb: m.id, poster: m.poster_path };
        if (guess) { const again = (await import("./scan.js")).findOnShelf(guess.name, films, wants); if (again) match = again; }
      } catch { /* offline or no luck */ }
    }
    if (match && code) remember(code, { key: match.kind === "owned" ? match.film.key : wantId(match.want), title, format, label });
    setHit({ retail, title, format, label, code, match, guess }); setAdded(false); setMode("result");
  };

  const onCode = async (code) => {
    if (navigator.vibrate) navigator.vibrate(30);
    setMode("looking");
    const mem = known.current[code];
    if (mem) return resolve({ ...mem, code });
    if (!navigator.onLine) { setErr("No signal, and this barcode hasn't been scanned before. Type the title instead."); setMode("error"); return; }
    try {
      const r = await fetch("/api/upc?code=" + code);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Couldn't look that barcode up.");
      const { cleanRetailTitle } = await import("./scan.js");
      const c = cleanRetailTitle(j.title);
      remember(code, { key: null, title: c.title, format: c.format, label: c.label });
      resolve({ ...c, retail: j.title, code });
    } catch (e) { setErr(e.message); setMode("error"); }
  };

  const typed = (e) => { e.preventDefault(); if (!q.trim()) return; stopCam(); setMode("looking"); resolve({ title: q.trim() }); };
  const rank = { DVD: 1, "Blu-ray": 2, "4K": 3 };
  const result = () => {
    const { match, guess, format, label, retail } = hit;
    const thisOne = [format, label].filter(Boolean).join(" · ");
    if (match?.kind === "owned") {
      const f = match.film;
      const physical = f.copies.filter((c) => !isDigital(c));
      const best = Math.max(0, ...physical.map((c) => rank[c.format] || 0));
      const sameLabel = label && physical.some((c) => c.label === label);
      // Only call it an upgrade when the copies you've recorded have a known format to compare against.
      const verdict = !format || !best ? "You own this." : (rank[format] || 0) > best ? "You own it, but this would be an upgrade." : sameLabel && physical.some((c) => c.format === format) ? "You own this exact edition." : "You own this already.";
      return (
        <div className="store-hit owned">
          <Poster path={f.posterPath} title={f.name} size="w185" />
          <div>
            <div className="store-verdict">{verdict}</div>
            <div className="store-film">{f.name} <span className="muted tnum">{f.year}</span></div>
            {physical.length > 0 && <div className="muted store-copies">Yours: {physical.map((c) => [c.format, copyLine(c)].filter(Boolean).join(" ")).join(", ")}</div>}
            {thisOne && <div className="muted store-copies">This one: {thisOne}</div>}
            <button className="btn btn-outline" onClick={() => onOpenFilm(f)}>Open film</button>
          </div>
        </div>
      );
    }
    if (match?.kind === "want") {
      const w = match.want;
      return (
        <div className="store-hit want">
          {w.poster ? <Poster path={w.poster} title={w.film} size="w185" /> : <div className="poster empty" />}
          <div>
            <div className="store-verdict">On your wishlist.</div>
            <div className="store-film">{w.film} <span className="muted tnum">{w.year}</span></div>
            {(w.label || w.price != null) && <div className="muted store-copies">You wanted: {[w.label, w.price != null && money(w.price) + (w.store ? " at " + w.store : "")].filter(Boolean).join(" · ")}</div>}
            {thisOne && <div className="muted store-copies">This one: {thisOne}</div>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="btn btn-outline" onClick={() => onOpenWant(w)}>Open in wishlist</button>
              <button className="btn btn-outline" onClick={() => onAddShelf({ name: w.film, year: w.year, label: [label, format].filter(Boolean).join(" ") || w.label, wantId: wantId(w) })}>Bought it</button>
            </div>
          </div>
        </div>
      );
    }
    const name = guess?.name || hit.title;
    return (
      <div className="store-hit none">
        {guess?.poster ? <Poster path={guess.poster} title={name} size="w185" /> : <div className="poster empty" />}
        <div>
          <div className="store-verdict">Not on your shelf.</div>
          <div className="store-film">{name} {guess?.year && <span className="muted tnum">{guess.year}</span>}</div>
          {retail && <div className="muted store-copies">Scanned: {retail}</div>}
          <button className="btn btn-outline" disabled={added} onClick={() => {
            const w = { film: name, year: guess?.year || "", label: thisOne || "", store: "Seen in a store", poster: guess?.poster || undefined, tmdb: guess?.tmdb || undefined };
            onAddWant(w); remember(hit.code, { key: wantId(w), title: hit.title, format, label }); setAdded(true);
          }}>{added ? "On your wishlist" : "Add to wishlist"}</button>
          <button className="btn btn-outline" onClick={() => onAddShelf({ name, year: guess?.year || "", label: thisOne })}>Bought it, add to shelf</button>
        </div>
      </div>
    );
  };

  return (
    <Sheet title="Store mode" onClose={() => { stopCam(); onClose(); }} tall>
      <div className="store">
        {mode === "scan" && (
          <div className="store-cam">
            <video ref={videoRef} muted playsInline />
            <div className="store-frame" />
            {!err && <span className="store-hint">Point at the barcode on the back</span>}
          </div>
        )}
        {mode === "looking" && <div className="muted store-msg">Looking it up…</div>}
        {mode === "error" && <div className="muted store-msg">{err}</div>}
        {mode === "result" && hit && result()}
        {err && mode === "scan" && <div className="muted store-msg">{err}</div>}
        <form onSubmit={typed} className="store-type">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Or type a title" enterKeyHint="search" />
        </form>
        {mode !== "scan" && <button className="btn btn-primary store-again" onClick={() => { setErr(""); setQ(""); setMode("scan"); }}>Scan another</button>}
      </div>
    </Sheet>
  );
}

// ─── LETTERBOXD FEED ────────────────────────────────────────────────────
// New diary entries come in on their own from your public Letterboxd RSS (api/letterboxd.js): checked on launch and
// when the app comes back, at most every 30 minutes. Each entry is brought in once, so a watch you unlog here stays
// unlogged. The feed only holds about the last 50 entries; older history still comes from a diary.csv import.
const LB_SEEN = "shelf-lb-feed";
function useLetterboxdFeed(films, D) {
  const filmsRef = useRef(films); filmsRef.current = films;
  useEffect(() => {
    const check = async () => {
      const st = readJSON(LB_SEEN, { at: 0, ids: [] });
      // v2 builds also bring reviews in: a stamp from an older build doesn't make them wait out its half hour.
      if ((st.v === 2 && Date.now() - st.at < 30 * 60e3) || !navigator.onLine) return;
      try {
        const r = await fetch("/api/letterboxd?user=j_ck");
        if (!r.ok || !(r.headers.get("content-type") || "").includes("json")) return;
        const { entries = [] } = await r.json();
        const seen = new Set(st.ids);
        const fresh = entries.filter((e) => e.id && !seen.has(e.id));
        const byTmdb = new Map(filmsRef.current.filter((f) => f.tmdb).map((f) => [Number(f.tmdb), f.key]));
        const byName = new Map(filmsRef.current.map((f) => [(f.name + "|" + f.year).toLowerCase(), f.key]));
        const keyOf = (e) => (e.tmdb && byTmdb.get(e.tmdb)) || byName.get((e.name + "|" + e.year).toLowerCase()) || e.name + "|" + e.year;
        const keyed = (list) => {
          const byKey = {};
          list.forEach((e) => {
            (byKey[keyOf(e)] ||= []).push({ date: e.date, ...(e.rating != null ? { rating: e.rating } : {}), ...(e.rewatch ? { rewatch: true } : {}) });
          });
          return byKey;
        };
        if (fresh.length) D.importDiary(keyed(fresh));
        if (entries.length) D.reconcileDiary(keyed(entries));
        const reviewed = entries.filter((e) => e.review);
        if (reviewed.length) D.importReviews(reviewed.map((e) => ({
          id: "rss:" + e.id, key: keyOf(e), date: e.date, text: e.review, status: "posted",
          ...(e.rating != null ? { rating: e.rating } : {}), ...(e.rewatch ? { rewatch: true } : {}), ...(e.spoiler ? { spoiler: true } : {}), ...(e.url ? { url: e.url } : {}),
        })));
        const ids = [...new Set([...entries.map((e) => e.id), ...st.ids])].slice(0, 400);
        store.set(LB_SEEN, JSON.stringify({ v: 2, at: Date.now(), ids, last: fresh.length, lastAt: fresh.length ? Date.now() : st.lastAt || null }));
      } catch { /* offline or Letterboxd down: try again next time */ }
    };
    const t = setTimeout(check, 2500);
    const onVis = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", onVis); };
  }, []);
}

// The last 7 days of cloud copies. Restoring asks twice, since it replaces everything on every device.
function DayCopies({ sync, makeSafetyCopy }) {
  const [list, setList] = useState(null);
  const [state, setState] = useState("");
  const [arm, setArm] = useState(null);
  const [safe, setSafe] = useState(false);
  const load = () => { setState("loading"); sync.snapshots().then((l) => { setList(l); setState(""); }).catch((e) => setState(e.message)); };
  const restore = async (day) => {
    if (arm !== day) { setArm(day); setSafe(false); return; }
    if (!safe) return;
    setArm(null); setState("restoring");
    try { await sync.restoreDay(day); setState("Restored the copy from " + fmtDate(day) + ". It's saving to the cloud now."); }
    catch (e) { setState(e.message); }
  };
  return (
    <section className="stat-section">
      <h2>Earlier copies</h2>
      <p className="muted sync-note">The cloud keeps one copy per day for the last 7 days. If something got deleted or a bad import made a mess, put a day back.</p>
      {!list && <button className="btn btn-outline" style={{ height: 46 }} onClick={load} disabled={state === "loading"}>{state === "loading" ? "Loading…" : "Show the last 7 days"}</button>}
      {list && !list.length && <span className="muted" style={{ fontSize: 14 }}>No daily copies yet. The first one is saved with your next change.</span>}
      {list && list.map((c) => (
        <div key={c.day}>
          <div className="list-row">
            <span className="grow">{fmtDate(c.day)} <span className="muted tnum" style={{ fontSize: 13 }}>· {new Date(c.updatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · {Math.max(1, Math.round(c.size / 1024))} KB</span></span>
            <button className="link" style={{ fontSize: 15 }} onClick={() => {
              if (arm === c.day) { setArm(null); setSafe(false); }
              else restore(c.day);
            }}>{arm === c.day ? "Cancel" : "Restore"}</button>
          </div>
          {arm === c.day && <div className="btn-row" style={{ paddingBottom: 10 }}>
            <button className={"btn " + (safe ? "btn-done" : "btn-outline")} onClick={() => { makeSafetyCopy(); setSafe(true); }}>{safe ? "Safety copy requested" : "Download current backup"}</button>
            <button className="btn btn-primary" disabled={!safe} onClick={() => restore(c.day)}>Restore backup</button>
          </div>}
        </div>
      ))}
      {state && state !== "loading" && <span className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>{state === "restoring" ? "Restoring…" : state}</span>}
    </section>
  );
}

// Hidden tabs stay built but skip re-rendering unless their own inputs change.
// ─── CRITIC SCORES ──────────────────────────────────────────────────────
// IMDb, Rotten Tomatoes and Metascore from OMDb, through api/omdb.js. Until OMDB_API_KEY is set in
// Vercel the function answers 503 and every score in the app stays hidden. Cached here for a month.
const scoreCache = readJSON("shelf-scores", {});
const SCORE_TTL = 30 * 864e5;
const scoreState = { off: false, subs: new Set(), inflight: new Map(), saveT: null };
const scoreNotify = () => scoreState.subs.forEach((f) => f());
const scoreSave = () => {
  clearTimeout(scoreState.saveT);
  scoreState.saveT = setTimeout(() => store.set("shelf-scores", JSON.stringify(scoreCache)), 400);
};
const scoreFresh = (id) => { const c = scoreCache[id]; return c && Date.now() - c.at < SCORE_TTL ? c : null; };
function fetchScore(tmdbId) {
  const id = String(tmdbId || "");
  if (!/^\d+$/.test(id) || scoreState.off) return Promise.resolve(null);
  const hit = scoreFresh(id);
  if (hit) return Promise.resolve(hit);
  if (scoreState.inflight.has(id)) return scoreState.inflight.get(id);
  const p = fetch("/api/omdb?tmdb=" + id).then(async (r) => {
    // No key yet (503), or no such function (a local build serving the app shell instead): hide scores.
    if (r.status === 503 || r.status === 404 || !(r.headers.get("content-type") || "").includes("json")) {
      if (!scoreState.off) { scoreState.off = true; scoreNotify(); }
      return null;
    }
    if (!r.ok) return null; // daily limit or a hiccup: try again another time
    const j = await r.json();
    scoreCache[id] = { ...j, at: Date.now() };
    scoreSave(); scoreNotify();
    return scoreCache[id];
  }).catch(() => null).finally(() => scoreState.inflight.delete(id));
  scoreState.inflight.set(id, p);
  return p;
}
// Many at once, a few at a time. Stops early if scores turn out to be off.
async function fetchScores(ids, onProgress) {
  const todo = [...new Set(ids.map(String))].filter((id) => /^\d+$/.test(id) && !scoreFresh(id));
  let done = 0;
  const worker = async () => {
    while (todo.length && !scoreState.off) { await fetchScore(todo.shift()); done++; onProgress?.(done); }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return done;
}
function useScores() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    scoreState.subs.add(f);
    return () => scoreState.subs.delete(f);
  }, []);
  return scoreState.off ? null : scoreCache;
}
function useScore(tmdbId) {
  const all = useScores();
  useEffect(() => { if (tmdbId) fetchScore(tmdbId); }, [tmdbId]);
  const s = all && all[String(tmdbId)];
  return s && s.found ? s : null;
}
const scoreBits = (s) => [
  s.imdb != null && ["IMDb", s.imdb.toFixed(1)],
  s.rt != null && ["RT", s.rt + "%"],
  s.meta != null && ["Metascore", String(s.meta)],
].filter(Boolean);
// Films like this, streaming: on request from a film page (see streamingLike for the ranking).
// "Seen" is your Letterboxd watched list (loaded only when asked) plus anything logged here; "taste" is how you rate
// the directors, cinematographers and composers a candidate shares with films on your shelf.
let seenSet = null;
// Your Letterboxd ratings and diary dates (from the Dec 2026 export), loaded only when a film is added, so a film
// you buy after rating it arrives with your rating and watch history instead of looking unseen.
const normTitle = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, "and").replace(/^(the|a|an) /, "").replace(/[^a-z0-9]+/g, "");
let histIdx = null;
const loadHistory = () => (histIdx ? Promise.resolve(histIdx) : import("./history.json").then((m) => {
  const exact = new Map(), loose = new Map();
  Object.entries(m.default).forEach(([k, v]) => { const i = k.lastIndexOf("|"); exact.set(k, v); loose.set(normTitle(k.slice(0, i)) + "|" + k.slice(i + 1), v); });
  return (histIdx = { exact, loose });
}));
const findHistory = (idx, name, year) => {
  const y = +year;
  for (const yy of [y, y - 1, y + 1]) { const v = idx.exact.get((name + "|" + yy).toLowerCase()) || idx.loose.get(normTitle(name) + "|" + yy); if (v) return v; }
  return null;
};
const loadSeen = () => (seenSet ? Promise.resolve(seenSet) : import("./seen.json").then((m) => {
  seenSet = new Set(m.default);
  Object.keys(readJSON("shelf-watchlog", {})).forEach((k) => seenSet.add(k.toLowerCase()));
  return seenSet;
}));
function tasteModel(films) {
  const per = new Map();
  films.forEach((f) => {
    if (f.rating == null) return;
    const d = f.rating - 3.5;
    [[f.directors, 1], [f.dop, 0.5], [f.music, 0.4]].forEach(([names, w]) => (names || []).forEach((n) => {
      const p = per.get(n) || { s: 0, n: 0, w };
      p.s += d; p.n++; per.set(n, p);
    }));
  });
  // Shrunk toward zero so one rating doesn't swing it: a director you've rated 5 films averaging 4.6 counts; one 5 barely does.
  const lean = (n) => { const p = per.get(n); return p ? (p.s / (p.n + 1)) * p.w * 1.6 : 0; };
  return (film) => [...film.directors, ...film.dop.slice(0, 1), ...film.music.slice(0, 1)].reduce((t, n) => t + lean(n), 0);
}
function StreamingLike({ film, films, ix }) {
  const [services] = useServices();
  const [items, setItems] = useState(() => peekLike(film.tmdb, services));
  const [state, setState] = useState(items ? "done" : "idle");
  const run = async (fresh = false) => {
    setState("loading");
    try {
      const seen = await loadSeen();
      const owned = new Set(films.map((f) => f.tmdb).filter(Boolean));
      const out = await streamingLike({
        tmdb, ix, anchorId: film.tmdb, owned, services, fresh,
        seen: (name, year) => seen.has(name.toLowerCase() + "|" + year), taste: tasteModel(films),
      });
      setItems(out); setState("done");
    } catch { setState("error"); }
  };
  return (
    <section className="like-stream">
      <div className="stat-head" style={{ marginBottom: 4 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Streaming, like this</h2>
        {state === "done" && <button className="link" style={{ fontSize: 14 }} onClick={() => run(true)}>Refresh</button>}
      </div>
      {state === "idle" && (
        <button className="btn btn-outline like-go" onClick={() => run()}>Find films like this you can stream</button>
      )}
      {state === "loading" && <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>Looking through what's streaming{services.length ? " on your services" : ""}…</div>}
      {state === "error" && <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>Couldn't reach TMDB. <button className="link" style={{ fontSize: 14 }} onClick={() => run()}>Try again</button></div>}
      {state === "done" && items && items.length === 0 && (
        <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>Nothing you haven't seen is streaming{services.length ? " on your services" : ""} that's close enough to this one.</div>
      )}
      {state === "done" && items && items.map((x) => (
        <a key={x.key} className="film-row" style={{ padding: "6px 0", textDecoration: "none", color: "inherit" }}
          href={x.stream?.link || `https://www.themoviedb.org/movie/${x.tmdb}/watch`} target="_blank" rel="noopener noreferrer">
          <Poster path={x.posterPath} title={x.name} size="w92" className="thumb" />
          <span className="body">
            <span className="title">{x.name} <span className="muted tnum" style={{ fontSize: 14 }}>{x.year}</span></span>
            <span className="meta"><span className="who">{x.why}{x.liked ? " · your kind of thing" : ""}</span></span>
            <span className="meta accent"><span className="who">{streamLine(x.stream)}</span></span>
          </span>
        </a>
      ))}
    </section>
  );
}

// Trailer: TMDB's video list, best official YouTube trailer first (English before other languages, newest first).
// Looked up once per film and kept, including "none", so a film with no trailer doesn't ask again.
const TRAILER_KEY = "shelf-trailers-2"; // v2: re-picked with the trailer-over-sizzle rule
const trailerCache = readJSON(TRAILER_KEY, {});
const trailerAsks = new Map();
function pickTrailer(videos = []) {
  const yt = videos.filter((v) => v.site === "YouTube" && v.key && (v.type === "Trailer" || v.type === "Teaser"));
  // An actual "Trailer" (by type and by name) beats sizzle reels and teasers; the original release trailer beats re-release ones.
  const score = (v) => (v.type === "Trailer" ? 4 : 0) + (/trailer/i.test(v.name || "") ? 2 : 0) + (/original|theatrical/i.test(v.name || "") ? 1 : 0)
    + (v.official ? 2 : 0) + (v.iso_639_1 === "en" ? 1 : 0) - (/sizzle|recap|featurette|re-?release|anniversary/i.test(v.name || "") ? 3 : 0);
  yt.sort((a, b) => score(b) - score(a) || String(b.published_at || "").localeCompare(String(a.published_at || "")));
  return yt[0]?.key || "";
}
function useTrailer(tmdbId) {
  const id = String(tmdbId || "");
  const [key, setKey] = useState(() => trailerCache[id]);
  useEffect(() => {
    setKey(trailerCache[id]);
    if (!id || trailerCache[id] != null) return;
    let live = true;
    if (!trailerAsks.has(id)) trailerAsks.set(id, tmdb(`/movie/${id}/videos`).then((d) => {
      trailerCache[id] = pickTrailer(d.results);
      store.set(TRAILER_KEY, JSON.stringify(trailerCache));
      return trailerCache[id];
    }).catch(() => { trailerAsks.delete(id); return ""; }));
    trailerAsks.get(id).then((k) => { if (live) setKey(k); });
    return () => { live = false; };
  }, [id]);
  return key || "";
}
function TrailerLink({ tmdbId }) {
  const key = useTrailer(tmdbId);
  if (!key) return null;
  return (
    <a className="trailer-link" href={"https://www.youtube.com/watch?v=" + key} target="_blank" rel="noopener noreferrer">
      <Icon d={I.play} size={12} sw={0} fill="currentColor" />Trailer
    </a>
  );
}

function ScoreLine({ tmdbId, className = "critics" }) {
  const s = useScore(tmdbId);
  if (!s) return null;
  const bits = scoreBits(s);
  if (!bits.length) return null;
  return (
    <div className={className + " tnum"} aria-label="Critic scores">
      {bits.map(([k, v]) => <span key={k}><i>{k}</i> {v}</span>)}
    </div>
  );
}
// One critics number for comparisons: Metascore when there is one, else RT, else IMDb ×10.
const criticOf = (s) => (!s || !s.found ? null : s.meta != null ? { v: s.meta, src: "Metascore" } : s.rt != null ? { v: s.rt, src: "RT" } : s.imdb != null ? { v: Math.round(s.imdb * 10), src: "IMDb" } : null);

// ─── SYNOPSES ───────────────────────────────────────────────────────────
// TMDB's overview for a film, fetched when its page opens and kept on this device. A synopsis you write
// yourself (film.synopsis, stored with the film's other edits) wins over TMDB's; clear it to go back.
// TMDB's blurbs are sometimes blank or marketing sludge, which is what the edit button is for.
const overviewCache = readJSON("shelf-overviews", {});
const OVERVIEW_RETRY = 30 * 864e5; // a blank overview gets another look after a month; real ones stay
const overviewState = { inflight: new Map(), subs: new Set(), saveT: null };
const overviewFresh = (id) => { const c = overviewCache[id]; return c && (c.t || Date.now() - c.at < OVERVIEW_RETRY) ? c : null; };
function fetchOverview(tmdbId) {
  const id = String(tmdbId || "");
  if (!/^\d+$/.test(id)) return Promise.resolve(null);
  const hit = overviewFresh(id);
  if (hit) return Promise.resolve(hit);
  if (overviewState.inflight.has(id)) return overviewState.inflight.get(id);
  const p = tmdb(`/movie/${id}`, { language: "en-US" }).then((d) => {
    overviewCache[id] = { t: (d.overview || "").trim(), at: Date.now() };
    clearTimeout(overviewState.saveT);
    overviewState.saveT = setTimeout(() => store.set("shelf-overviews", JSON.stringify(overviewCache)), 400);
    return overviewCache[id];
  }).catch(() => null).finally(() => {
    // Tell readers on failure too, or a synopsis that never arrives stays on "Loading…".
    overviewState.inflight.delete(id);
    overviewState.subs.forEach((f) => f());
  });
  overviewState.inflight.set(id, p);
  return p;
}

function Synopsis({ film, onUpdate }) {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    overviewState.subs.add(f);
    return () => overviewState.subs.delete(f);
  }, []);
  useEffect(() => { if (film.tmdb) fetchOverview(film.tmdb); }, [film.tmdb]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  useEffect(() => { setOpen(false); setEditing(false); }, [film.key]);

  const fromTmdb = film.tmdb ? overviewFresh(String(film.tmdb))?.t || "" : "";
  const loading = !!film.tmdb && !overviewFresh(String(film.tmdb)) && overviewState.inflight.has(String(film.tmdb));
  const mine = (film.synopsis || "").trim();
  const text = mine || fromTmdb;
  const startEdit = () => { setDraft(text); setEditing(true); };
  const save = () => {
    const v = draft.trim();
    // Saving TMDB's own words back unchanged isn't an override; leave the film on TMDB's.
    onUpdate(film.key, { synopsis: v && v !== fromTmdb ? v : undefined });
    setEditing(false);
  };

  if (editing) {
    return (
      <section>
        <label className="section-label" htmlFor="synopsis">Synopsis</label>
        <textarea id="synopsis" className="notes" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus
          placeholder="What it's about, in your words" />
        <div style={{ display: "flex", gap: 22, alignItems: "center", marginTop: 8 }}>
          <button className="link" onClick={save}>Save</button>
          <button className="link" style={{ color: "var(--label-2)" }} onClick={() => setEditing(false)}>Cancel</button>
          {mine && fromTmdb && <button className="link" style={{ color: "var(--label-2)" }} onClick={() => { onUpdate(film.key, { synopsis: undefined }); setEditing(false); }}>Use TMDB's</button>}
        </div>
      </section>
    );
  }
  if (!text) {
    if (loading) return <div className="muted" style={{ fontSize: 14 }}>Loading synopsis…</div>;
    return (
      <div className="muted" style={{ fontSize: 14 }}>
        No synopsis yet. <button className="link" style={{ fontSize: 14 }} onClick={startEdit}>Write one</button>
      </div>
    );
  }
  const long = text.length > 230;
  return (
    <section>
      <p className={"synopsis" + (long && !open ? " clamp" : "")}>{text}</p>
      <div style={{ display: "flex", gap: 22, alignItems: "center", marginTop: 6 }}>
        {long && <button className="link" style={{ fontSize: 14 }} onClick={() => setOpen(!open)}>{open ? "Less" : "More"}</button>}
        <button className="link" style={{ fontSize: 14, color: "var(--label-2)" }} onClick={startEdit}>{mine ? "Edit your synopsis" : "Edit"}</button>
      </div>
    </section>
  );
}

function CriticsSection({ films }) {
  const all = useScores();
  const [busy, setBusy] = useState(null);
  const rated = useMemo(() => films.filter((f) => f.rating != null && f.tmdb), [films]);
  if (!all) return null;
  const pairs = rated.map((f) => ({ f, c: criticOf(all[String(f.tmdb)]) })).filter((x) => x.c)
    .map((x) => ({ ...x, you: Math.round(x.f.rating * 20), gap: Math.round(x.f.rating * 20) - x.c.v }));
  const missing = rated.filter((f) => !scoreFresh(String(f.tmdb))).length;
  const fetchMore = async () => {
    // The free OMDb key allows about 1,000 lookups a day; take a bite and let the rest wait.
    const batch = rated.filter((f) => !scoreFresh(String(f.tmdb))).slice(0, 300).map((f) => f.tmdb);
    setBusy({ done: 0, of: batch.length });
    await fetchScores(batch, (done) => setBusy({ done, of: batch.length }));
    setBusy(null);
  };
  const avg = (xs) => Math.round(xs.reduce((a, b) => a + b, 0) / (xs.length || 1));
  const kinder = pairs.filter((x) => x.gap > 0).sort((a, b) => b.gap - a.gap).slice(0, 5);
  const harsher = pairs.filter((x) => x.gap < 0).sort((a, b) => a.gap - b.gap).slice(0, 5);
  const close = pairs.filter((x) => Math.abs(x.gap) <= 10).length;
  const row = (x) => (
    <div className="list-row" key={x.f.key}>
      <span className="grow">{x.f.name} <span className="muted tnum">{x.f.year}</span></span>
      <span className="tnum critic-vs"><span className="accent rating">{stars(x.f.rating)}</span><span className="muted"> vs </span>{x.c.v}</span>
    </div>
  );
  return (
    <section className="stat-section" style={{ gap: 0 }}>
      <h2 style={{ marginBottom: 6 }}>You vs the critics</h2>
      {pairs.length >= 5 ? (
        <>
          <div className="list-row"><span className="grow muted">Your average, out of 100</span><span className="tnum accent">{avg(pairs.map((x) => x.you))}</span></div>
          <div className="list-row"><span className="grow muted">Critics' average, same films</span><span className="tnum">{avg(pairs.map((x) => x.c.v))}</span></div>
          <div className="list-row"><span className="grow muted">Within 10 points of them</span><span className="tnum">{Math.round((close / pairs.length) * 100)}%</span></div>
          {kinder.length > 0 && <><div className="section-label caps critic-sub">You like more</div>{kinder.map(row)}</>}
          {harsher.length > 0 && <><div className="section-label caps critic-sub">They like more</div>{harsher.map(row)}</>}
        </>
      ) : (
        <span className="muted" style={{ fontSize: 14, padding: "4px 0 8px" }}>Fetch scores for your rated films to see where you and the critics part ways.</span>
      )}
      {missing > 0 && (
        <div className="list-row">
          <span className="grow muted tnum">{busy ? `Fetching ${busy.done} of ${busy.of}` : `${pairs.length} of ${rated.length} rated films compared`}</span>
          <button className="link" onClick={fetchMore} disabled={!!busy}>{busy ? "Working" : "Fetch scores"}</button>
        </div>
      )}
      <span className="muted" style={{ fontSize: 12, marginTop: 8 }}>Your stars ×20 against Metascore, or Rotten Tomatoes when there's no Metascore.</span>
    </section>
  );
}

// ─── ON DECK ────────────────────────────────────────────────────────────
const dayDiff = (iso) => Math.round((Date.parse(todayISO() + "T12:00:00") - Date.parse(iso + "T12:00:00")) / 864e5);
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const deckAge = (it, days, long) => {
  const d = dayDiff(it.added);
  if (d >= days - 1 && days > 2) return "Leaves tomorrow";
  if (d <= 0) return long ? "Added today" : "Today";
  if (d === 1) return long ? "Added yesterday" : "Yesterday";
  if (d < 7) { const w = WEEKDAYS[new Date(it.added + "T12:00:00").getDay()]; return long ? "Added " + w : w; }
  return long ? `Added ${d} days ago` : d + " days";
};
const deckUntil = (it, days) => {
  const d = new Date(it.added + "T12:00:00"); d.setDate(d.getDate() + days - 1);
  return d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
};
const totalRuntime = (list) => { const m = list.reduce((n, x) => n + (x.f.runtime || 0), 0); return m ? runtimeLabel(m) : null; };
const filmsWord = (n) => n + (n === 1 ? " film" : " films");

// The strongest double feature hiding in the deck, if there is one worth suggesting.
function deckPairOf(ix, list) {
  let best = null;
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const p = scorePair(ix, list[i].f, list[j].f, "build");
    if (p && p.score >= 3 && (!best || p.score > best.score)) best = p;
  }
  return best;
}
function DeckPairCard({ pair, finish, onPair }) {
  if (!pair) return null;
  const plan = nightPlan(pair.a, pair.b, finish, getPref("shelf-break-min", 15));
  const fin = (FINISH.find((x) => x[0] === finish) || [0, "11 PM"])[1];
  return (
    <button className="deck-pair" onClick={() => onPair(pair)}>
      <span className="deck-pair-ic"><Icon d={I.doubles} size={17} sw={2} /></span>
      <span className="grow">
        <b>{pair.a.name}, then {pair.b.name}</b>
        <span className="muted">{reasonLine(pair, 1)}{plan ? ` · start by ${plan.start} to finish by ${fin}` : ""}</span>
      </span>
      <Icon d={I.chev} size={14} sw={2.6} />
    </button>
  );
}

// Press and hold a tile to lift it, slide it along the row, let go to drop it there. The row scrolls itself when
// the tile nears an edge. Touch only (it's a phone app); the global long-press menu skips [data-reorder] rows.
function useDragReorder(row, keys, onReorder) {
  const keysRef = useRef(keys); keysRef.current = keys;
  const cb = useEvent(onReorder);
  useEffect(() => {
    if (!row) return;
    let timer = null, start = null, drag = null, raf = 0;
    const tiles = () => [...row.children];
    const place = () => {
      const { tile, from, step, x, x0, scroll0, ts } = drag;
      const dx = x - x0 + row.scrollLeft - scroll0;
      drag.to = Math.max(0, Math.min(ts.length - 1, from + Math.round(dx / step)));
      ts.forEach((t, i) => {
        if (t === tile) t.style.transform = `translateX(${dx}px)`;
        else t.style.transform = from < i && i <= drag.to ? `translateX(${-step}px)` : drag.to <= i && i < from ? `translateX(${step}px)` : "";
      });
    };
    const edge = () => {   // auto-scroll while the finger rests near either end of the row
      if (!drag) return;
      const r = row.getBoundingClientRect(), zone = 44;
      const v = drag.x < r.left + zone ? -(r.left + zone - drag.x) / 4 : drag.x > r.right - zone ? (drag.x - r.right + zone) / 4 : 0;
      if (v) { row.scrollLeft += v; place(); }
      raf = requestAnimationFrame(edge);
    };
    const lift = (tile) => {
      const ts = tiles();
      const from = ts.indexOf(tile);
      const step = ts.length > 1 ? ts[1].offsetLeft - ts[0].offsetLeft : tile.offsetWidth;
      drag = { tile, ts, from, to: from, step, x: start.x, x0: start.x, scroll0: row.scrollLeft };
      row.classList.add("reordering"); tile.classList.add("lifted");
      navigator.vibrate?.(8);
      raf = requestAnimationFrame(edge);
    };
    const drop = () => {
      cancelAnimationFrame(raf);
      const { ts, from, to, tile } = drag;
      drag = null;
      const order = [...keysRef.current];
      if (to !== from) order.splice(to, 0, order.splice(from, 1)[0]);
      // Commit the new order and clear the offsets in the same frame, so nothing jumps back for a beat.
      if (to !== from) flushSync(() => cb(order));
      row.classList.remove("reordering"); tile.classList.remove("lifted");
      ts.forEach((t) => { t.style.transition = "none"; t.style.transform = ""; });
      requestAnimationFrame(() => ts.forEach((t) => { t.style.transition = ""; }));
    };
    const onStart = (e) => {
      const tile = e.target.closest(".deck-tile");
      if (!tile || e.target.closest(".deck-x") || e.touches.length > 1) return;
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      clearTimeout(timer);
      timer = setTimeout(() => { timer = null; lift(tile); }, 420);
    };
    const onMove = (e) => {
      const p = e.touches[0];
      if (drag) { e.preventDefault(); drag.x = p.clientX; place(); return; }
      if (timer && Math.hypot(p.clientX - start.x, p.clientY - start.y) > 9) { clearTimeout(timer); timer = null; }
    };
    const onEnd = (e) => {
      clearTimeout(timer); timer = null;
      if (!drag) return;
      if (e.cancelable) e.preventDefault();   // no film page opening from the drop
      drop();
    };
    const opts = { passive: false };
    row.addEventListener("touchstart", onStart, { passive: true });
    row.addEventListener("touchmove", onMove, opts);
    row.addEventListener("touchend", onEnd, opts);
    row.addEventListener("touchcancel", onEnd);
    const onCtx = (e) => e.preventDefault();   // no iOS callout under the held finger
    row.addEventListener("contextmenu", onCtx);
    return () => {
      clearTimeout(timer); cancelAnimationFrame(raf);
      row.removeEventListener("touchstart", onStart);
      row.removeEventListener("touchmove", onMove, opts);
      row.removeEventListener("touchend", onEnd, opts);
      row.removeEventListener("touchcancel", onEnd);
      row.removeEventListener("contextmenu", onCtx);
    };
  }, [row]);
}

// On Home the deck's own pair suggestion stays on the On deck page; Double features is right below.
function DeckShelf({ deck, days, onOpen, onRemove, onPick, onSeeAll, onReorder }) {
  const [row, setRow] = useState(null);   // the row only exists while the deck has films
  useDragReorder(row, deck.map((x) => x.key), onReorder);
  return (
    <section className="shelf deck-shelf" aria-label="On deck">
      <div className="shelf-head">
        <div>
          <h2>On deck</h2>
          <p className="tnum">{deck.length ? `${filmsWord(deck.length)} · this week` : "Nothing yet"}</p>
        </div>
        <span className="shelf-links">
          {deck.length > 1 && <button className="link deck-pick" onClick={onPick}><Icon d={I.shuffle} size={15} sw={2.2} />Pick for me</button>}
          <button className="link" onClick={onSeeAll}>See all</button>
        </span>
      </div>
      {deck.length ? (
        <div className="shelf-row" data-reorder ref={setRow}>
          {deck.map((x) => {
            const fading = dayDiff(x.added) >= days - 1 && days > 2;
            return (
              <div key={x.key} className={"deck-tile" + (fading ? " fading" : "") + (x.tonight ? " tonight" : "")}>
                <button className="shelf-item" data-key={x.key} onClick={() => onOpen(x.f)} onPointerDown={() => preloadFilm(x.f)}
                  aria-label={x.f.name + (x.tonight ? ", picked for tonight" : "")}>
                  <Poster path={x.f.posterPath} title={x.f.name} size="w185" />
                  <span className={fading ? "accent" : ""}>{x.tonight ? "Tonight" : deckAge(x, days)}</span>
                </button>
                <button className="deck-x" onClick={() => onRemove(x)} aria-label={"Remove " + x.f.name + " from On deck"}><Icon d={I.close} size={12} sw={3} /></button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="deck-empty">Empty. Toss films in from any film page, or long-press a poster.</p>
      )}
    </section>
  );
}

function DeckPage({ deck, days, pair, finish, onOpen, onPin, onRemove, onKeep, onPick, onAdd, onPair }) {
  const tonight = deck.find((x) => x.tonight);
  const fresh = deck.filter((x) => !(dayDiff(x.added) >= days - 1 && days > 2));
  const fading = deck.filter((x) => !fresh.includes(x));
  const total = totalRuntime(deck);
  const row = (x, leaving) => (
    <div key={x.key} className={"deck-row" + (leaving ? " fading" : "")}>
      <button className="deck-row-main" data-key={x.key} onClick={() => onOpen(x.f)} onPointerDown={() => preloadFilm(x.f)}>
        <span className={"deck-thumb" + (x.tonight ? " on" : "")}><Poster path={x.f.posterPath} title={x.f.name} size="w92" className="thumb" /></span>
        <span className="body">
          <span className="title">{x.f.name} <span className="muted tnum">{x.f.year}</span></span>
          <span className="meta">{[peopleLabel(x.f.directors), runtimeLabel(x.f.runtime)].filter(Boolean).join(" · ")}</span>
          <span className={"meta small" + (leaving ? " accent" : "")}>{deckAge(x, days, true)}</span>
        </span>
      </button>
      {leaving
        ? <button className="deck-keep" onClick={() => onKeep(x)}>Keep</button>
        : <button className={"deck-ib" + (x.tonight ? " on" : "")} onClick={() => onPin(x)} aria-pressed={!!x.tonight} aria-label={(x.tonight ? "Unpin " : "Watch tonight: ") + x.f.name}>
            <Icon d={I.moon} size={20} sw={2} fill={x.tonight ? "currentColor" : "none"} />
          </button>}
      <button className="deck-ib" onClick={() => onRemove(x)} aria-label={"Remove " + x.f.name}><Icon d={I.close} size={16} sw={2.6} /></button>
    </div>
  );
  return (
    <div className="page deck-page">
      <div className="page-head" style={{ flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
        <h1>On deck</h1>
        <span className="muted tnum" style={{ fontSize: 15 }}>{deck.length ? filmsWord(deck.length) + (total ? ` · ${total} of film` : "") : "Nothing on deck"}</span>
      </div>
      <div className="btn-row">
        <button className="btn btn-primary" onClick={onPick} disabled={deck.length < 1}>Pick for me</button>
        <button className="btn btn-outline" onClick={onAdd}><Icon d={I.plus} size={16} sw={2.4} />Add a film</button>
      </div>
      {tonight && (
        <div className="deck-tonight">
          <span className="caps-badge">Tonight</span>
          <span className="grow">{tonight.f.name}</span>
          <button className="link" onClick={() => onPin(tonight)}>Change</button>
        </div>
      )}
      {deck.length === 0 && <div className="empty">Toss films in from any film page, or long-press a poster anywhere. They leave on their own after {days} days, or the moment you log a watch.</div>}
      {fresh.length > 0 && <div><div className="section-label caps deck-sec">This week</div>{fresh.map((x) => row(x, false))}</div>}
      {fading.length > 0 && <div><div className="section-label caps deck-sec">Leaving soon</div>{fading.map((x) => row(x, true))}</div>}
      {pair && <div><div className="section-label caps deck-sec">Makes a night</div><DeckPairCard pair={pair} finish={finish} onPair={onPair} /></div>}
      {deck.length > 0 && <p className="foot">Films leave on their own after {days} days, or the moment you log a watch. Change that in Preferences.</p>}
    </div>
  );
}

// Add to the deck from inside the deck: search the shelf, or take one you haven't watched in ages.
function DeckAddSheet({ films, onDeck, onToggle, onClose }) {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const list = useMemo(() => {
    if (query) return films.filter((f) => f.name.toLowerCase().includes(query) || f.directors.some((d) => d.toLowerCase().includes(query))).slice(0, 40);
    return films.filter((f) => !f.tags.includes("sell")).slice().sort((a, b) => (a.lastWatched || "").localeCompare(b.lastWatched || "")).slice(0, 30);
  }, [films, query]);
  return (
    <Sheet title="Add to On deck" tall onClose={onClose} left={<span />} right={<button className="right" onClick={onClose}>Done</button>}>
      <label className="search" style={{ margin: 0 }}>
        <Icon d={I.search} size={16} sw={2.2} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title or director" aria-label="Search your shelf" />
      </label>
      {!query && <div className="section-label caps" style={{ marginTop: 4 }}>Longest since a watch</div>}
      <div className="deck-add-list">
        {list.map((f) => {
          const on = onDeck.has(f.key);
          return (
            <button key={f.key} className="film-row" onClick={() => onToggle(f)} aria-pressed={on}>
              <Poster path={f.posterPath} title={f.name} size="w92" className="thumb" />
              <span className="body">
                <span className="title">{f.name} <span className="muted tnum">{f.year}</span></span>
                <span className="meta">{f.lastWatched ? "Last watched " + fmtDate(f.lastWatched) : "Never logged"}</span>
              </span>
              <span className={"deck-check" + (on ? " on" : "")}><Icon d={on ? I.check : I.plus} size={16} sw={2.6} /></span>
            </button>
          );
        })}
        {list.length === 0 && <div className="empty">Nothing on your shelf matches "{q.trim()}".</div>}
      </div>
    </Sheet>
  );
}

// Long-press any poster: the film lifts out with a short menu, like iOS.
function PressMenu({ f, inDeck, onDeck, onLog, onDouble, onOpen, onClose }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const item = (label, icon, fn, cls = "") => (
    <button role="menuitem" className={"press-item " + cls} onClick={() => { onClose(); fn(); }}>{label}<Icon d={icon} size={18} sw={2.2} /></button>
  );
  return createPortal(
    <div className="press-scrim" onClick={onClose}>
      <div className="press-box" onClick={(e) => e.stopPropagation()}>
        <div className="press-poster"><Poster path={f.posterPath} title={f.name} size="w342" /></div>
        <div className="press-menu" role="menu" aria-label={f.name}>
          {item(inDeck ? "Remove from On deck" : "Add to On deck", inDeck ? I.close : I.plus, onDeck, "lead")}
          {item("Log a watch", I.calendar, onLog)}
          {item("Double it up", I.doubles, onDouble)}
          {item("Open", I.chev, onOpen)}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Toast({ toast, onAction }) {
  if (!toast) return null;
  return (
    <div className="toast" role="status" key={toast.id}>
      <span className="grow">{toast.text}</span>
      {toast.action && <button className="link" onClick={onAction}>{toast.action}</button>}
    </div>
  );
}

// Hold a finger on anything with a data-key (a film's poster) to open its menu. Cancels if you move,
// and swallows the tap that would otherwise follow. Right-click does the same on a computer.
function useLongPress(onPress) {
  const cb = useEvent(onPress);
  useEffect(() => {
    let timer = null, start = null, fired = false;
    const cancel = () => { clearTimeout(timer); timer = null; };
    const target = (e) => { const t = e.target.closest?.("[data-key]"); return t && !t.closest(".press-scrim, [data-reorder]") ? t : null; };
    const onStart = (e) => {
      fired = false;
      const t = target(e);
      if (!t || e.touches.length > 1) return;
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      cancel();
      timer = setTimeout(() => { timer = null; fired = true; cb(t.dataset.key); }, 460);
    };
    const onMove = (e) => {
      if (!timer) return;
      const p = e.touches[0];
      if (Math.hypot(p.clientX - start.x, p.clientY - start.y) > 9) cancel();
    };
    const onEnd = (e) => { cancel(); if (fired && e.cancelable) e.preventDefault(); };
    const onClick = (e) => { if (fired) { fired = false; e.preventDefault(); e.stopPropagation(); } };
    const onCtx = (e) => { const t = target(e); if (!t) return; e.preventDefault(); cancel(); if (!fired) cb(t.dataset.key); };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: true });
    document.addEventListener("touchend", onEnd, { passive: false });
    document.addEventListener("touchcancel", cancel);
    document.addEventListener("scroll", cancel, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("contextmenu", onCtx);
    return () => {
      cancel();
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", cancel);
      document.removeEventListener("scroll", cancel, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("contextmenu", onCtx);
    };
  }, []);
}

const NO_REVIEWS = [];
// ─── REVIEWS ────────────────────────────────────────────────────────────
// Letterboxd's bit of HTML (<i>, <b>, <blockquote>, links, <br>, <p>) rendered as real formatting; everything else is
// plain text. Never injects HTML.
function ReviewText({ text, className = "review-text" }) {
  const out = [];
  const stack = [{ tag: null, kids: out }];
  const re = /<\s*(\/?)\s*(i|em|b|strong|blockquote|a|br|p)\b[^>]*>/gi;
  let last = 0, m, n = 0;
  const push = (node) => stack[stack.length - 1].kids.push(node);
  const textNode = (t) => t && push(unent(t));
  while ((m = re.exec(text))) {
    textNode(text.slice(last, m.index));
    last = re.lastIndex;
    const tag = m[2].toLowerCase(), close = !!m[1];
    if (tag === "br") { push("\n"); continue; }
    if (tag === "p") { if (close) push("\n\n"); continue; }
    if (!close) { stack.push({ tag, kids: [] }); continue; }
    const i = stack.map((x) => x.tag).lastIndexOf(tag);
    if (i < 1) continue;
    while (stack.length > i) {
      const top = stack.pop();
      const T = { i: "em", em: "em", b: "strong", strong: "strong", blockquote: "blockquote", a: "span" }[top.tag];
      stack[stack.length - 1].kids.push(<T key={n++}>{top.kids}</T>);
    }
  }
  textNode(text.slice(last).replace(/<[^>]*>/g, ""));
  while (stack.length > 1) { const top = stack.pop(); stack[stack.length - 1].kids.push(...top.kids); }
  return <div className={className}>{out}</div>;
}

const ReviewMeta = ({ r, date = true }) => (
  <span className="review-meta tnum">
    {r.status === "draft" && <span className="badge accent-badge">Draft</span>}
    {date && <span>{fmtDate(r.date)}</span>}
    {r.rating != null && <span className="accent">{stars(r.rating)}</span>}
    {r.rewatch && <span>Rewatch</span>}
    {r.spoiler && <span>Spoilers</span>}
  </span>
);
const ReviewBody = ({ r }) => (r.text ? <ReviewText text={r.text} className="review-text clamp" /> : <span className="muted">Empty draft</span>);

// On a film page: your reviews of it, drafts first.
function FilmReviews({ film, reviews, onOpen }) {
  const [all, setAll] = useState(false);
  const shown = all ? reviews : reviews.slice(0, 2);
  return (
    <section className="film-reviews">
      <div className="stat-head" style={{ marginBottom: 8 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Your reviews</h2>
        <button className="link" onClick={() => onOpen(null)}>Write a review</button>
      </div>
      {reviews.length === 0 && <p className="muted" style={{ margin: 0, fontSize: 15 }}>Nothing written about {film.name} yet.</p>}
      {shown.map((r) => (
        <button key={r.id} className="review-card" onClick={() => onOpen(r)}>
          <ReviewMeta r={r} />
          <ReviewBody r={r} />
        </button>
      ))}
      {reviews.length > 2 && <button className="link" style={{ fontSize: 14 }} onClick={() => setAll(!all)}>{all ? "Fewer" : `All ${reviews.length} reviews`}</button>}
    </section>
  );
}

// Writing (or reading) one review. Drafts save as you type. Letterboxd has no way for apps to post, so Copy puts the
// text on the clipboard and opens the film there; once it's posted, mark it, and the real one replaces it when the
// feed brings it in.
function ReviewSheet({ film, review, onSave, onDelete, onClose }) {
  const isPosted = review.status === "posted";
  const [r, setR] = useState(review);
  const [copied, setCopied] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (isPosted) return;
    const t = setTimeout(() => r.text.trim() && onSave(r), 500);
    return () => clearTimeout(t);
  }, [r]);
  const dates = [...new Set([todayISO(), ...film.diary.map((e) => e.date).reverse(), review.date])].filter(Boolean).slice(0, 6);
  const copy = async () => {
    try { await navigator.clipboard.writeText(r.text); setCopied(true); } catch { setCopied(false); }
    onSave(r);
    window.open(lbFilmUrl(film), "_blank", "noopener");
  };
  const close = () => { if (!isPosted && !r.text.trim()) onDelete(r.id); else if (!isPosted) onSave(r); onClose(); };
  const link = lbReviewUrl(r);
  return (
    <Sheet title={isPosted ? "Your review" : "Draft review"} tall onClose={close}
      left={<button className="left" onClick={close}>Done</button>} right={<span />}
      foot={isPosted ? (link && <a className="btn btn-outline" href={link} target="_blank" rel="noopener noreferrer">Open on Letterboxd</a>) : (
        <div className="btn-row">
          <button className="btn btn-primary" onClick={copy} disabled={!r.text.trim()}>{copied ? "Copied · open again" : "Copy & open"}</button>
          <button className="btn btn-outline" onClick={() => { onSave({ ...r, status: "posted" }); onClose(); }} disabled={!r.text.trim()}>Mark posted</button>
        </div>
      )}>
      <div className="muted" style={{ fontSize: 14, marginTop: -4 }}>{film.name} ({film.year})</div>
      {isPosted ? (
        <>
          <span className="review-meta tnum"><span>{fmtDate(r.date)}</span>{r.rating != null && <span className="accent">{stars(r.rating)}</span>}{r.rewatch && <span>Rewatch</span>}{r.tags && <span>{r.tags}</span>}</span>
          <ReviewText text={r.text} />
        </>
      ) : (
        <>
          <div className="tag-row">
            {dates.map((d) => <button key={d} className={"chip" + (r.date === d ? " on" : "")} onClick={() => setR({ ...r, date: d })}>{d === todayISO() ? "Today" : fmtDate(d)}</button>)}
          </div>
          <textarea className="notes review-input" value={r.text} autoFocus={!r.text} placeholder={`What did ${film.name} do to you?`}
            onChange={(e) => setR({ ...r, text: e.target.value })} aria-label="Review" />
          <Switch label="Contains spoilers" on={!!r.spoiler} onChange={(v) => setR({ ...r, spoiler: v })} />
          <span className="muted" style={{ fontSize: 12, lineHeight: 1.45 }}>
            Saved as you type, and synced. Letterboxd doesn't let apps post for you, so Copy puts the text on your clipboard (tags like {"<i>"} carry over) and opens the film there. Paste it in, then come back and mark it posted.
          </span>
          {review.text.trim() && <button className="danger" style={{ alignSelf: "flex-start" }} onClick={() => { onDelete(r.id); onClose(); }}>Delete draft</button>}
        </>
      )}
    </Sheet>
  );
}

// You → Reviews: drafts waiting to be finished, and everything posted.
// A review's film: the one on your shelf, or just its name and year for films you've reviewed but don't own.
const reviewFilm = (key, byKey) => {
  const f = byKey.get(key);
  if (f) return f;
  const i = key.lastIndexOf("|");
  return { key, name: key.slice(0, i), year: key.slice(i + 1), diary: [], notOwned: true };
};

// You → Reviews: drafts waiting to be finished, and everything posted, owned or not.
function ReviewsPage({ reviews, byKey, onOpenReview, onOpenFilm }) {
  const count = (k) => reviews.filter((r) => r.status === k).length;
  const [seg, setSeg] = useState(() => (count("draft") ? "draft" : "posted"));
  const [n, setN] = useState(40);
  const list = useMemo(() => reviews.filter((r) => r.status === seg).sort(reviewOrder), [reviews, seg]);
  const rows = useMemo(() => list.slice(0, n).map((r) => {
    const f = reviewFilm(r.key, byKey);
    return { r, f, film: f.notOwned ? null : f, title: f.name, year: f.year };
  }), [list, n, byKey]);
  const art = useWatchArt(rows);   // posters for films that aren't on the shelf
  return (
    <div className="page reviews-page">
      <div className="page-head"><h1>Reviews</h1></div>
      <div className="seg" role="tablist" aria-label="Show">
        {[["draft", "Drafts"], ["posted", "Posted"]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={seg === k} className={seg === k ? "on" : ""} onClick={() => { setSeg(k); setN(40); }}>
            {l} <span className="tnum seg-n">{count(k)}</span>
          </button>
        ))}
      </div>
      {list.length === 0 && <div className="empty">{seg === "draft" ? "No drafts. Add a few words when you log a watch, or tap Write a review on any film." : "Nothing posted yet."}</div>}
      <div className="review-list">
        {rows.map(({ r, f, film }) => (
          <div key={r.id} className="review-row">
            <button className="review-thumb" onClick={() => (film ? onOpenFilm(film) : onOpenReview(r))} data-key={film ? f.key : undefined} aria-label={film ? "Open " + f.name : f.name + ", not on your shelf"}>
              <Poster path={film ? f.posterPath : art[f.name + "|" + f.year]} title={f.name} size="w92" className="thumb" />
            </button>
            <button className="review-body" onClick={() => onOpenReview(r)}>
              <span className="title">{f.name} <span className="muted tnum">{f.year}</span></span>
              <ReviewMeta r={{ ...r, status: "posted" }} />
              <ReviewBody r={r} />
            </button>
          </div>
        ))}
      </div>
      {list.length > n && <button className="btn btn-outline" onClick={() => setN(n + 60)}>Show more</button>}
    </div>
  );
}

const HomeTab = memo(Home), LibraryTab = memo(Library), YouTab = memo(You);

// ─── ROOT ───────────────────────────────────────────────────────────────
const TABS = [["home", "Home", I.home], ["library", "Library", I.library], ["you", "You", I.you]];
const TAB_NAMES = Object.fromEntries(TABS.map(([k, l]) => [k, l]));

export default function App() {
  useViewportDrift();
  const D = useData();
  const sync = useSync(D);
  const [tab, setTab] = useState("home");
  const [stack, setStack] = useState([]);
  const [extra, setExtra] = useState(null);
  const [adding, setAdding] = useState(null);
  const [picking, setPicking] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [searchFocus, setSearchFocus] = useState(0);
  const [libReset, setLibReset] = useState(0);
  const [restore, setRestore] = useState(null);
  const [filters, setFilters] = useStored("shelf-filters", {});
  const [home, setHome] = useHomeState();
  // Preference: a fresh Home pick every time the app opens, instead of one pick per day.
  useEffect(() => { if (getPref("shelf-random-pick", false)) setHome((h) => ({ ...h, pick: h.pick + 1 + Math.floor(Math.random() * 7), key: null })); }, []);

  const [theme] = usePref("shelf-theme", "mix");
  useEffect(() => {
    document.documentElement.dataset.theme = theme === "champagne" ? "champagne" : "mix";
      }, [theme]);
  const [look] = usePref("shelf-look", "archive");
  const [tone] = usePref("shelf-catalog-tone", "light");
  const [npAccent] = usePref("shelf-np-accent", "green");
  const [accents] = usePref("shelf-accents", "");
  useEffect(() => {   // the look's accent color: Now Playing's own pref, or the per-look choice (empty = the look's own color)
    const a = look === "nowplaying" ? npAccent : accentOf(look, accents);
    if (a) document.documentElement.dataset.accent = a; else delete document.documentElement.dataset.accent;
  }, [look, npAccent, accents]);
  useEffect(() => {
    applyLook(look, tone);
    if (!TONED.has(look) || tone !== "auto" || !darkMQ) return;
    const on = () => applyLook(look, tone);
    darkMQ.addEventListener?.("change", on);
    return () => darkMQ.removeEventListener?.("change", on);
  }, [look, tone]);
  const [hiddenTagsPref] = usePref("shelf-hidden-tags", "");
  const hiddenTags = useMemo(() => hiddenTagsPref.split(",").filter(Boolean), [hiddenTagsPref]);
  const films = useMemo(() => {
    const seedKeys = new Set(SEED_COLLECTION.map(fkey));
    // A removed film (any film: imported or added here) is flagged in its own data, which syncs and can be undone;
    // its watch history stays in the diary.
    return [...SEED_COLLECTION, ...D.added.filter((f) => !seedKeys.has(fkey(f)))]
      .filter((f) => !D.userData[fkey(f)]?.removed)
      .map((f) => deriveFilm(f, D.userData, D.watchLog, hiddenTags, D.feelPrefs.custom || []));
  }, [D.added, D.userData, D.watchLog, hiddenTags, D.feelPrefs.custom]);
  const feels = useMemo(() => feelList(D.feelPrefs), [D.feelPrefs]);
  const seasons = useMemo(() => seasonList(D.seasonPrefs), [D.seasonPrefs]);
  const removedFilms = useMemo(() => {
    const seedKeys = new Set(SEED_COLLECTION.map(fkey));
    return [...SEED_COLLECTION, ...D.added.filter((f) => !seedKeys.has(fkey(f)))]
      .filter((f) => D.userData[fkey(f)]?.removed)
      .map((f) => ({ key: fkey(f), name: f.name, year: f.year, on: D.userData[fkey(f)].removed }))
      .sort((a, b) => b.on.localeCompare(a.on) || a.name.localeCompare(b.name));
  }, [D.added, D.userData]);
  useMemo(() => { [...films].sort((a, b) => b.recency - a.recency).forEach((f, i) => { f.recentRank = i + 1; }); }, [films]);
  const byKey = useMemo(() => new Map(films.map((f) => [f.key, f])), [films]);
  // "The shelf" for counts, Home and Stats: digital-only films join only if you say so in Preferences.
  const [countDigital] = usePref("shelf-count-digital", false);
  const [hideSell] = usePref("shelf-hide-sell", false);
  const shelfFilms = useMemo(() => films.filter((f) => (countDigital || !f.digitalOnly) && (!hideSell || !f.tags.includes("sell"))), [films, countDigital, hideSell]);
  const ix = useMemo(() => pairIndex(films), [films]);
  // Poster colors stay a Library sort, not Home shelves.
  const recipes = useMemo(() => buildRecipes(shelfFilms, D.customTags, D.feelPrefs, D.seasonPrefs, new Date(home.date + "T12:00:00")), [shelfFilms, D.customTags, D.feelPrefs, D.seasonPrefs, home.date]);
  const [wantOpen, setWantOpen] = useState(null); // a want's id, for its sheet
  const [peek, setPeek] = useState(null); // a greyed-out filmography film
  const wanted = useMemo(() => new Set(D.want.filter((w) => !w.bought).map((w) => wantId(w).toLowerCase())), [D.want]);
  // Pull in the Orbit + Amazon wishlists once per device. The import file only loads on a device that hasn't had it
  // (a fresh install), so everyone else stops downloading 1,000 lines of October wishlists on every launch.
  useEffect(() => {
    if (store.get("shelf-import-orbit-amazon-2026-10") && store.get("shelf-import-amazon-full-2026-10-12")) return;
    import("./imports.js").then(({ IMPORTED_WANTS, IMPORT_ID, IMPORT2_ID, IMPORT2_ADD, IMPORT2_PATCH }) => {
      if (!store.get("shelf-import-" + IMPORT_ID)) { D.importWants(IMPORTED_WANTS); store.set("shelf-import-" + IMPORT_ID, "1"); }
      if (!store.get("shelf-import-" + IMPORT2_ID)) {
        D.importWants(IMPORT2_PATCH, { addNew: false }); // fill blanks on wants you already have; never re-add removed ones
        D.importWants(IMPORT2_ADD);
        store.set("shelf-import-" + IMPORT2_ID, "1");
      }
    });
  }, []);
  useLetterboxdFeed(films, D);
  // Digital used to be stored as a copy; fold any such copies into the film's digital setting, once.
  useEffect(() => {
    Object.entries(D.userData).forEach(([k, u]) => {
      if (!(u.copies || []).some(isDigital)) return;
      const qs = u.copies.filter(isDigital).map((c) => c.format.replace(/^Digital\s*/, ""));
      D.updateFilm(k, { copies: u.copies.filter((c) => !isDigital(c)), ...(u.digital === undefined ? { digital: bestDigital(qs) } : {}) });
    });
  }, [D.userData]);
  // Films you add (scanned or typed) pick up your Letterboxd rating and watch dates, once each.
  useEffect(() => {
    const todo = D.added.filter((f) => !f.histChecked);
    if (!todo.length) return;
    loadHistory().then((idx) => todo.forEach((f) => {
      const v = findHistory(idx, f.name, f.year);
      D.patchAdded(fkey(f), {
        ...(v && f.rating == null && v[0] != null ? { rating: v[0] } : {}),
        ...(v && v.length > 1 && !(f.views || []).length ? { views: v.slice(1) } : {}),
        histChecked: true,
      });
      D.adoptLog(fkey(f), f.name, f.year);
    })).catch(() => {});
  }, [D.added]);
  const offlinePosterKey = useMemo(() => films.map((f) => f.posterPath || "").join("\n"), [films]);
  // Offline: once the service worker is running, quietly save a small copy of every owned poster (about 3 MB),
  // so the Library and store mode still have pictures with no signal. Cache Storage, not a fulfilled fetch, is truth.
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("caches" in window)) return;
    let t, running;
    const schedule = () => {
      if (!navigator.serviceWorker.controller || !navigator.onLine || running) return;
      clearTimeout(t);
      t = setTimeout(async () => {
        running = new AbortController();
        try { await warmPosterCache(films.map((f) => f.posterPath), { signal: running.signal }); }
        finally { running = null; }
      }, 12000);
    };
    schedule();
    navigator.serviceWorker.addEventListener("controllerchange", schedule);
    window.addEventListener("online", schedule);
    return () => {
      clearTimeout(t); running?.abort();
      navigator.serviceWorker.removeEventListener("controllerchange", schedule);
      window.removeEventListener("online", schedule);
    };
  }, [offlinePosterKey]);
  const [night, setNight] = useState(null);
  const [finish, setFinish] = useStored("shelf-finishby", 23);
  const defs = useMemo(() => makeFilters(D.customTags, hiddenTags, recipes, feels, seasons), [D.customTags, hiddenTags, recipes, feels, seasons]);
  const themeDefs = useMemo(() => [...THEMES.map(([id, l]) => [id, l]), ...feels], [feels]);
  const allTags = useMemo(() => [...Object.entries(TAGS).filter(([k]) => !hiddenTags.includes(k)), ...D.customTags.map((t) => [t, t])], [D.customTags, hiddenTags]);
  // Label chips for copies: the ones you use most, then ones you've typed, then the usual boutique and studio labels.
  const labels = useMemo(() => {
    const used = new Map();
    films.forEach((f) => f.copies.forEach((c) => c.label && used.set(c.label, (used.get(c.label) || 0) + 1)));
    const byUse = [...used].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((x) => x[0]);
    return [...new Set([...byUse, ...D.labels.map(canonicalLabel), ...KNOWN_LABELS])];
  }, [films, D.labels]);
  const [copyEdit, setCopyEdit] = useState(null);
  const [detailsFor, setDetailsFor] = useState(null);

  // On deck: what's still in the running this week. Films drop off after the chosen number of days.
  const [deckDays] = usePref("shelf-deck-days", 7);
  const deck = useMemo(() => {
    const today = todayISO();
    return D.deck.filter((x) => byKey.has(x.key) && dayDiff(x.added) < deckDays)
      .map((x) => ({ ...x, tonight: x.tonight === today, f: byKey.get(x.key) }));
  }, [D.deck, byKey, deckDays, home.date]);
  useEffect(() => {
    const live = new Set(deck.map((x) => x.key));
    if (D.deck.some((x) => !live.has(x.key))) D.setDeck((d) => d.filter((x) => live.has(x.key)));
  }, [deck]);
  const deckKeys = useMemo(() => new Set(deck.map((x) => x.key)), [deck]);
  const deckPair = useMemo(() => (deck.length > 1 && deck.length <= 30 ? deckPairOf(ix, deck) : null), [deck, ix]);
  const [toast, setToast] = useState(null);
  const toastT = useRef(null);
  const showToast = (t) => {
    clearTimeout(toastT.current);
    setToast({ ...t, id: Date.now() });
    toastT.current = setTimeout(() => setToast(null), 2800);
  };
  const [press, setPress] = useState(null);   // long-pressed film key
  const [logFor, setLogFor] = useState(null); // Log a watch from outside a film page
  const [deckAdd, setDeckAdd] = useState(false);
  const toggleDeck = (f, quiet) => {
    const on = deckKeys.has(f.key);
    D.toggleDeck(f.key);
    if (quiet) return;
    if (on) showToast({ text: f.name + " is off deck" });
    else showToast({ text: `${f.name} is on deck · ${filmsWord(deck.length + 1)} this week`, action: "View", go: "deck" });
  };
  const pinDeck = (x) => D.pinTonight(x.tonight ? null : x.key);
  const pickDeck = () => {
    const pool = deck.filter((x) => !x.tonight);
    if (!pool.length) return;
    D.pinTonight(pool[Math.floor(Math.random() * pool.length)].key);
  };
  const removeFilm = (f) => {
    D.updateFilm(f.key, { removed: todayISO() });
    showToast({ text: f.name + " removed from your collection", action: "Undo", run: () => D.updateFilm(f.key, { removed: undefined }) });
  };
  const restoreFilm = (key) => D.updateFilm(key, { removed: undefined });
  // A few words typed while logging start a review draft for that watch.
  const logFilm = (key, date, rating, words) => {
    D.logWatch(key, date, rating);
    if (rating !== undefined) D.updateFilm(key, { rating });
    if (words?.trim()) {
      const rewatch = !!byKey.get(key)?.diary.some((e) => e.date < date);
      const id = "d:" + newId();
      D.saveReview({ id, key, date, text: words.trim(), status: "draft", ...(rating != null ? { rating } : {}), ...(rewatch ? { rewatch } : {}) });
      showToast({ text: "Review draft saved", action: "Open", run: () => setReviewing({ key, id }) });
    }
  };
  // Reviews: the Letterboxd export arrives once the app is idle; drafts and feed reviews are in D.reviews.
  const [lbReviews, setLbReviews] = useState(null);
  useEffect(() => whenIdle(() => { loadBundledReviews().then(setLbReviews, () => {}); }, 8000), []);
  // Reviews are keyed by Letterboxd's title and year; a film added in the app can carry TMDB's ("Se7en" vs "Seven",
  // a year off), so anything that doesn't hit a shelf key exactly is matched the way watch history is.
  const reviews = useMemo(() => {
    const loose = new Map(films.map((f) => [normTitle(f.name) + "|" + f.year, f.key]));
    const shelfKey = (k) => {
      if (byKey.has(k)) return k;
      const i = k.lastIndexOf("|"), t = normTitle(k.slice(0, i)), y = +k.slice(i + 1);
      return loose.get(t + "|" + y) || loose.get(t + "|" + (y - 1)) || loose.get(t + "|" + (y + 1)) || k;
    };
    return combineReviews(lbReviews || [], D.reviews).map((r) => { const k = shelfKey(r.key); return k === r.key ? r : { ...r, key: k }; });
  }, [lbReviews, D.reviews, films, byKey]);
  const reviewsByKey = useMemo(() => {
    const m = new Map();
    reviews.forEach((r) => (m.get(r.key) || m.set(r.key, []).get(r.key)).push(r));
    m.forEach((list) => list.sort(reviewOrder));
    return m;
  }, [reviews]);
  const [reviewing, setReviewing] = useState(null); // { key, id }, plus fresh: true for one not saved yet
  const reviewOpen = reviewing && (() => {
    const list = reviewsByKey.get(reviewing.key) || [];
    return list.find((r) => r.id === reviewing.id) || (reviewing.fresh ? { id: reviewing.id, key: reviewing.key, date: todayISO(), text: "", status: "draft" } : null);
  })();
  const draftCount = useMemo(() => D.reviews.filter((r) => r.status === "draft" && byKey.has(r.key)).length, [D.reviews, byKey]);
  useLongPress((key) => { if (byKey.has(key)) setPress(key); });

  // Films added by hand in the old app have no TMDB data yet: look them up once.
  const tried = useRef(new Set());
  useEffect(() => {
    D.added.filter((f) => !f.tmdb && !tried.current.has(fkey(f))).forEach(async (f) => {
      tried.current.add(fkey(f));
      try {
        const res = await tmdb("/search/movie", { query: f.name, year: f.year });
        const hit = (res.results || []).find((r) => (r.release_date || "").startsWith(f.year)) || res.results?.[0];
        if (!hit) return;
        const d = await tmdb(`/movie/${hit.id}`, { append_to_response: "credits,images,keywords", include_image_language: "en,null" });
        D.patchAdded(fkey(f), shapeTmdbMovie(d));
      } catch {}
    });
  }, [D.added]);

  // The stack holds film keys (strings) and pushed lists ({ id, kind, label, test }).
  const top = stack.length ? stack[stack.length - 1] : null;
  const entryName = (e) => (typeof e === "string" ? byKey.get(e)?.name || "Back" : e.label);
  const listSeq = useRef(0);
  useBodyLock(!!top || !!wantOpen || !!peek || !!adding || !!picking || showFilters || !!copyEdit || !!detailsFor || !!night || !!press || !!logFor || deckAdd);

  // Film pages use a plain iOS-style push: the page slides in the instant you tap (no screen snapshot
  // to wait for, unlike a view transition) and slides back out to the right.
  const [leaving, setLeaving] = useState(false);
  // The tabs sit "under" the stack: pushed a third of the way left and dimmed while any film is open.
  const covered = stack.length > 1 || (stack.length === 1 && !leaving);
  const openFilm = (f) => {
    setLeaving(false);
    setStack((s) => (s[s.length - 1] === f.key ? s : [...s, f.key]));
  };
  const pushList = (entry) => {
    setLeaving(false);
    setStack((s) => [...s, { ...entry, id: "list:" + ++listSeq.current }]);
  };
  const back = (opts) => {
    if (!stack.length || leaving) return;
    const pop = () => { setStack((s) => s.slice(0, -1)); setLeaving(false); };
    if (opts?.swiped || reduceMotion()) return pop();
    setLeaving(true);
    setTimeout(pop, 330);
  };
  // Each tab remembers where you were for TAB_MEMORY_MS: its open pages (You → Preferences), how far down you
  // were (the page and each open page), and the Library's search and filters (that tab stays mounted).
  // After that it resets to the tab's root.
  const tabMem = useRef({});
  const restoreSeq = useRef(0);
  const leaveTab = () => {
    const pages = [...document.querySelectorAll(".film-page:not(.leaving)")].map((el) => el.scrollTop);
    tabMem.current[tab] = { stack: leaving ? [] : stack, y: stack.length ? lockedY : window.scrollY, pages, at: Date.now() };
  };
  // Land in tab t: what it remembered if that's recent, otherwise its root (and a clean Library).
  const enterTab = (t) => {
    const m = tabMem.current[t];
    delete tabMem.current[t];
    const fresh = !!m && Date.now() - m.at < TAB_MEMORY_MS;
    if (m && !fresh && t === "library") { setExtra(null); setLibReset((n) => n + 1); }
    stillMount = fresh && m.stack.length > 0;
    setStack(fresh ? m.stack : []);
    setTab(t);
    setRestore({ n: ++restoreSeq.current, y: fresh ? m.y : 0, pages: fresh && m.stack.length ? m.pages : [] });
  };
  // After the new tab is on screen: put the scroll back, and bring remembered pages up without sliding in.
  useLayoutEffect(() => {
    if (!restore) return;
    stillMount = false;
    window.scrollTo(0, restore.y);
    setLockedY(restore.y);
    document.querySelectorAll(".film-page").forEach((el, i) => { el.scrollTop = restore.pages[i] || 0; });
  }, [restore]);
  const goTab = (t) => {
    if (t === tab) {
      // Library tab, while in the Library: from a film page, the first tap closes the pages and leaves you exactly
      // where you were (same spot, search and filters). On the Library itself, a tap scrolls to the top; a tap when
      // you're already at the top is the full reset (no search, no filters).
      if (t === "library") {
        if (stack.length) {
          if (leaving) return;
          setStack((s) => s.slice(-1)); setLeaving(true);
          setTimeout(() => { setStack([]); setLeaving(false); }, reduceMotion() ? 0 : 330);
        } else if (window.scrollY > 4) window.scrollTo({ top: 0, behavior: "smooth" });
        else { forgetScroll(); setExtra(null); setLibReset((n) => n + 1); }
        return;
      }
      // Other tabs: pop straight back to the root, animated like iOS; tap again to scroll up.
      if (stack.length) {
        if (leaving) return;
        setStack((s) => s.slice(-1)); setLeaving(true);
        setTimeout(() => { setStack([]); setLeaving(false); }, reduceMotion() ? 0 : 330);
      } else window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    leaveTab();
    forgetScroll();
    // Switching tabs is instant, even with a film open: no slide back underneath.
    document.querySelectorAll(".under, .nav-dim").forEach((e) => { e.style.transition = "none"; });
    requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll(".under, .nav-dim").forEach((e) => { e.style.transition = ""; })));
    transition("tab", () => enterTab(t));
  };
  // From a Home shelf's "See all": the shelf's visible posters fly to their spots in the Library
  // grid and the shelf title becomes the filter chip. Anything that can't be matched just fades.
  const toLibrary = (filter, from) => {
    if (tab !== "library") leaveTab();
    forgetScroll();
    const update = () => { delete tabMem.current.library; setExtra(filter); setStack([]); setTab("library"); setRestore({ n: ++restoreSeq.current, y: 0, pages: [] }); };
    const shelf = from?.closest?.("section.shelf");
    if (!shelf) return update();
    const named = [];
    const name = (el, n) => { el.style.viewTransitionName = n; named.push(el); };
    const clear = () => named.splice(0).forEach((el) => { el.style.viewTransitionName = ""; });
    const items = [...shelf.querySelectorAll("[data-key]")].filter(onScreen).slice(0, 8);
    items.forEach((b, i) => name(b.querySelector(".poster"), "see-" + i));
    const title = shelf.querySelector("h2");
    if (title) name(title, "see-title");
    const t = transition("seeall", () => { clear(); update(); }, () => {
      items.forEach((b, i) => { const el = posterFor(b.dataset.key); if (el) name(el, "see-" + i); });
      const chip = document.querySelector(".lib-filter .chip.on");
      if (chip) name(chip, "see-title");
    });
    if (t) t.finished.finally(clear); else clear();
  };
  const onPerson = (name) => pushList({ kind: "person", label: name, test: (f) => f.directors.includes(name) || f.dop.includes(name) || f.music.includes(name) || f.cast.includes(name) });
  const buildAround = (f) => { setNight(null); pushList({ kind: "doubles", label: "Double features", view: "build", anchor: f.key }); };
  const logBoth = (a, b, program) => {
    D.logWatch(a.key); D.logWatch(b.key);
    if (program) D.saveProgram({ ...program, watched: todayISO() });
  };
  const openFilmE = useEvent(openFilm);
  const onSeeAllE = useEvent((s) => pushList({ kind: "shelf", label: s.title, test: s.test, sort: s.listSort }));
  const onSearchE = useEvent(() => { toLibrary(null); setSearchFocus((n) => n + 1); });
  const [scanning, setScanning] = useState(false);
  const onScanE = useEvent(() => setScanning(true));
  const onFiltersE = useEvent((x) => (x === "reset" ? setFilters({}) : setShowFilters(true)));
  const onOpenWantE = useEvent((w) => setWantOpen(wantId(w)));
  const onNewWantE = useEvent(() => setWantOpen("new"));
  const onAddE = useEvent(() => setAdding({}));
  const onPushE = useEvent(pushList);
  const onFocusedE = useEvent(() => setSearchFocus(0));
  const onPersonE = useEvent(onPerson);
  const onLabelE = useEvent((l) => pushList({ kind: "label", label: l, test: (f) => f.copies.some((c) => c.label === l) }));
  const onDeckPinE = useEvent(pinDeck);
  const onDeckRemoveE = useEvent((x) => D.removeDeck(x.key));
  const onDeckPickE = useEvent(pickDeck);
  const onDeckAllE = useEvent(() => pushList({ kind: "deck", label: "On deck" }));
  const onDeckOrderE = useEvent((keys) => D.orderDeck(keys));

  return (
    <div className="app">
      {/* Everything under the film pages. It slides a third of the way left and dims while a film page
          is on top, like an iOS navigation stack, and glides back when you go back. */}
      <div className={"under" + (covered ? " covered" : "")}>
      <main hidden={tab !== "home"}>
        <HomeTab films={shelfFilms} defs={defs} recipes={recipes} filters={filters} home={home} setHome={setHome} active={tab === "home"}
          onOpen={openFilmE} onSeeAll={onSeeAllE} onSearch={onSearchE} onScan={onScanE} onFilters={onFiltersE}
          deck={deck} deckDays={deckDays} onDeckPin={onDeckPinE} onDeckRemove={onDeckRemoveE} onDeckPick={onDeckPickE} onDeckAll={onDeckAllE} />
      </main>
      {/* Tabs stay built in the background, so switching back is instant and keeps your place. */}
      <main hidden={tab !== "library"}><LibraryTab films={films} customTags={D.customTags} feels={feels} seasons={seasons} extra={extra} setExtra={setExtra} onOpen={openFilmE} onAdd={onAddE} searchFocus={searchFocus} onFocused={onFocusedE} reset={libReset} /></main>
      <main hidden={tab !== "you"}><YouTab films={shelfFilms} watchLog={D.watchLog} want={D.want} programs={D.programs} sync={sync} onOpen={openFilmE} onPush={onPushE} drafts={draftCount} reviewCount={reviews.length}
        deck={deck} deckDays={deckDays} onDeckPin={onDeckPinE} onDeckRemove={onDeckRemoveE} onDeckPick={onDeckPickE} onDeckAll={onDeckAllE} onDeckOrder={onDeckOrderE} /></main>
      </div>
      <div className={"nav-dim" + (covered ? " on" : "")} aria-hidden="true" />
      {tab === "library" && !top && <BackToTop key={tab} />}

      {stack.slice(-2).map((e, i, arr) => {
        const isTop = i === arr.length - 1;
        const depth = stack.length - arr.length + i; // position in the whole stack
        const label = depth > 0 ? entryName(stack[depth - 1]) : TAB_NAMES[tab];
        const nav = isTop && leaving ? "leaving" : "in";
        const below = !isTop && !leaving;
        const page = (children) => <StackPage key={depth + ":" + e.id} nav={nav} below={below} label={e.label} backLabel={label} onBack={back}>{children}</StackPage>;
        if (typeof e !== "string" && e.kind === "deck") return page(<DeckPage deck={deck} days={deckDays} pair={deckPair} finish={finish} onOpen={openFilm} onPin={pinDeck}
          onRemove={(x) => D.removeDeck(x.key)} onKeep={(x) => D.keepDeck(x.key)} onPick={pickDeck} onAdd={() => setDeckAdd(true)} onPair={setNight} />);
        if (typeof e !== "string" && e.kind === "wishlist") return page(<Wishlist want={D.want} films={films} onOpenWant={onOpenWantE} onNew={onNewWantE} />);
        if (typeof e !== "string" && e.kind === "wrapped") return page(<Wrapped films={films} watchLog={D.watchLog} want={D.want} onOpen={openFilm} onPerson={onPerson} onBackup={() => pushList({ kind: "backup", label: "Backup & sync" })} onCollage={(init) => pushList({ kind: "collage", label: "Collage", init })} />);
        if (typeof e !== "string" && e.kind === "collage") return page(<Collage films={films} watchLog={D.watchLog} init={e.init} />);
        if (typeof e !== "string" && e.kind === "reviews") return page(<ReviewsPage reviews={reviews} byKey={byKey} onOpenFilm={openFilm} onOpenReview={(r) => setReviewing({ key: r.key, id: r.id })} />);
        if (typeof e !== "string" && e.kind === "diary") return page(<Diary films={films} watchLog={D.watchLog} onOpen={openFilm} />);
        if (typeof e !== "string" && e.kind === "stats") return page(<Stats films={shelfFilms} onPerson={onPerson} onLabel={onLabelE} onOpen={openFilm} onPeek={setPeek} onCollage={(init) => pushList({ kind: "collage", label: "Collage", init })} />);
        if (typeof e !== "string" && e.kind === "prefs") return page(<Prefs finish={finish} setFinish={setFinish} removed={removedFilms} onRestore={restoreFilm} onThemes={() => pushList({ kind: "themes", label: "Theme" })} />);
        if (typeof e !== "string" && e.kind === "themes") return page(<ThemePage />);
        if (typeof e !== "string" && e.kind === "tags") return page(<TagsView films={films} D={D} />);
        if (typeof e !== "string" && e.kind === "feels") return page(<FeelsView films={films} D={D} onPush={onPushE} />);
        if (typeof e !== "string" && e.kind === "feelpick") return page(<FeelPick id={e.fid} name={e.label} films={films} D={D} />);
        if (typeof e !== "string" && e.kind === "seasons") return page(<SeasonsView films={films} D={D} onPush={onPushE} />);
        if (typeof e !== "string" && e.kind === "seasonpick") return page(<SeasonPick id={e.fid} name={e.label} films={films} D={D} />);
        if (typeof e !== "string" && e.kind === "backup") return page(<div className="page"><div className="page-head"><h1>Backup &amp; sync</h1></div><Backup bare D={D} sync={sync} films={films} /></div>);
        if (typeof e !== "string" && e.kind === "doubles") {
          return <DoublesPage key={depth + ":" + e.id} nav={nav} below={below} entry={e} films={films} ix={ix} programs={D.programs} onNight={setNight} finish={finish} backLabel={label} onBack={back} />;
        }
        if (typeof e !== "string") {
          return <ListPage key={depth + ":" + e.id} nav={nav} below={below} entry={e} films={films} backLabel={label} onBack={back} onOpen={openFilm} />;
        }
        const f = byKey.get(e);
        if (!f) return null;
        return (
          <FilmPage key={depth + ":" + e} nav={nav} below={below} onPeek={setPeek} wanted={wanted}
            deckItem={deck.find((x) => x.key === f.key)} deckDays={deckDays} onDeckToggle={(film) => toggleDeck(film)} film={f} films={films} ix={ix} onNight={setNight} onBuildAround={buildAround} allTags={allTags} onAddTag={D.addTag} onRemoveTag={D.removeTag} themeDefs={themeDefs} onAddFeel={D.addFeel} seasonDefs={seasons} onAddSeason={D.addSeason}
            onEditCopy={(c) => setCopyEdit({ key: f.key, copy: c })} onEditDetails={() => setDetailsFor(f.key)} backLabel={label} onBack={back} onOpen={openFilm} onPerson={onPerson}
            onUpdate={D.updateFilm} onLog={logFilm} onUnlog={D.unlogWatch} onRemove={removeFilm} onPicker={(t) => setPicking({ key: f.key, tab: t })}
            reviews={reviewsByKey.get(f.key) || NO_REVIEWS} onReview={(r) => setReviewing(r ? { key: f.key, id: r.id } : { key: f.key, id: "d:" + newId(), fresh: true })} />
        );
      })}

      <nav className="tabbar" aria-label="Sections">
        <div className="tabbar-inner">
          {TABS.map(([k, l, ic]) => (
            <button key={k} className={"tab" + (tab === k ? " on" : "")} aria-current={tab === k ? "page" : undefined} onClick={() => goTab(k)}>
              <Icon d={ic} size={26} sw={tab === k ? 2 : 1.7} />{l}
            </button>
          ))}
        </div>
      </nav>

      {night && (
        <NightSheet key={night.key} pair={night} programs={D.programs} finish={finish} setFinish={setFinish}
          onSave={D.saveProgram} onDelete={D.removeProgram} onLog={logBoth}
          onOpenFilm={(f) => { setNight(null); openFilm(f); }} onClose={() => setNight(null)} />
      )}
      {copyEdit && byKey.get(copyEdit.key) && (
        <CopySheet film={byKey.get(copyEdit.key)} copy={copyEdit.copy} labels={labels} onNewLabel={D.addLabel} onClose={() => setCopyEdit(null)}
          onSave={(copies) => { const f0 = byKey.get(copyEdit.key); D.updateFilm(copyEdit.key, { copies: copies.filter((c) => !isDigital(c)), ...(f0 ? { digital: f0.digital } : {}) }); setCopyEdit(null); }} />
      )}
      {detailsFor && byKey.get(detailsFor) && <DetailsSheet film={byKey.get(detailsFor)} onUpdate={D.updateFilm} onClose={() => setDetailsFor(null)} />}
      {showFilters && <FilterSheet films={films} defs={defs} filters={filters} setFilters={setFilters} onClose={() => setShowFilters(false)} />}
      {picking && byKey.get(picking.key) && (
        <PosterPicker key={picking.key} film={byKey.get(picking.key)} startTab={picking.tab} onClose={() => setPicking(null)}
          onPick={(kind, v) => {
            if (kind === "pos") return D.updateFilm(picking.key, { backdropPos: v === "center" ? undefined : v });
            if (kind === "logo") return D.updateFilm(picking.key, { logo: v || undefined });
            D.updateFilm(picking.key, kind === "poster" ? { poster: v } : { backdrop: v, backdropPos: undefined });
            if (kind === "poster") setPicking(null);
          }} />
      )}
      {scanning && (
        <StoreSheet films={films} wants={D.want} onClose={() => setScanning(false)}
          onOpenFilm={(f) => { setScanning(false); openFilmE(f); }}
          onOpenWant={(w) => { setScanning(false); setWantOpen(wantId(w)); }}
          onAddWant={(w) => { D.addWant(w); }}
          onAddShelf={(p) => { setScanning(false); if (p.wantId) D.updateWant(p.wantId, { bought: true, boughtAt: todayISO() }); setAdding(p); }} />
      )}
      {wantOpen === "new" && <NewWantSheet onAdd={(w) => { D.addWant(w); setWantOpen(null); }} onClose={() => setWantOpen(null)} />}
      {wantOpen && wantOpen !== "new" && D.want.find((w) => wantId(w) === wantOpen) && (() => {
        const w = D.want.find((x) => wantId(x) === wantOpen);
        return (
          <WantSheet key={wantOpen} w={w} films={films} onUpdate={(patch) => D.updateWant(wantOpen, patch)} onRemove={() => D.removeWant(wantOpen)}
            onGot={() => {
              D.updateWant(wantOpen, { bought: true, boughtAt: todayISO() }); setWantOpen(null);
              const mine = films.find((f) => (f.name + "|" + f.year).toLowerCase() === wantOpen.toLowerCase());
              if (mine) setCopyEdit({ key: mine.key, copy: null }); // an upgrade: log the new copy on the film you have
              else if (!w.set) setAdding({ name: w.film, year: w.year, label: w.label });
            }}
            onOpenFilm={(f) => { setWantOpen(null); openFilm(f); }} onClose={() => setWantOpen(null)} />
        );
      })()}
      {peek && (
        <PeekSheet f={peek} wanted={wanted.has((peek.name + "|" + peek.year).toLowerCase())}
          onWant={() => D.addWant({ film: peek.name, year: peek.year, poster: peek.posterPath || undefined, tmdb: peek.tmdb, store: "", label: "" })}
          onOwn={() => { setPeek(null); setAdding({ name: peek.name, year: peek.year }); }} onClose={() => setPeek(null)} />
      )}
      {deckAdd && <DeckAddSheet films={films} onDeck={deckKeys} onToggle={(f) => toggleDeck(f, true)} onClose={() => setDeckAdd(false)} />}
      {reviewOpen && <ReviewSheet key={reviewOpen.id} film={reviewFilm(reviewing.key, byKey)} review={reviewOpen} onSave={D.saveReview} onDelete={D.removeReview} onClose={() => setReviewing(null)} />}
      {logFor && byKey.get(logFor) && <LogSheet film={byKey.get(logFor)} onLog={logFilm} onUnlog={D.unlogWatch} onClose={() => setLogFor(null)} />}
      {press && byKey.get(press) && (() => {
        const f = byKey.get(press);
        return (
          <PressMenu f={f} inDeck={deckKeys.has(f.key)} onClose={() => setPress(null)} onDeck={() => toggleDeck(f)}
            onLog={() => setLogFor(f.key)} onDouble={() => buildAround(f)} onOpen={() => openFilm(f)} />
        );
      })()}
      <UpdateBar />
      <Toast toast={toast} onAction={() => { const t = toast; setToast(null); t?.run?.(); if (t?.go === "deck" && !(top && top.kind === "deck")) pushList({ kind: "deck", label: "On deck" }); }} />
      {adding && <AddSheet prefill={adding} existing={films} onAdd={(f) => {
        if (D.userData[fkey(f)]?.removed) restoreFilm(fkey(f)); // it was removed earlier: bring it back with its notes and copies
        if (!SEED_COLLECTION.some((x) => fkey(x) === fkey(f)) && !D.added.some((x) => fkey(x) === fkey(f))) D.addFilm({ ...f, addedAt: todayISO() });
        setAdding(null);
      }} onClose={() => setAdding(null)} />}
    </div>
  );
}
