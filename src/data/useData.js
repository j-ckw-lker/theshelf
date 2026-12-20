// The collection and everything you change about it: overrides, copies, watches, wishlist, deck, reviews. One owner of all stored data.
import { fkey, todayISO, newId } from "../lib.js";
import { SEASONS, NO_SEASON_CFG, seasonList } from "../seasons.js";
import { TAGS, FEELS, feelList, NO_FEEL_CFG } from "../shelves.js";
import { entriesOf } from "../merge.js";
import { mergeWishlist, seedWishlist } from "../sync-data.js";
import { validateBackup } from "../backup-data.js";
import { reconcileDiaryLog } from "../diary.js";
import { wantId } from "../wantlist.js";
import { normTitle } from "./history.js";
import { useStored } from "./prefs.js";
import { togglePin } from "./pins.js";

// Watch log: per film, a list of { date, rating? }. Older saves stored a single date string.

export function useData() {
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
  // Pinned chips per screen (shape and defaults in pins.js).
  const [pins, setPins] = useStored("shelf-pins", {});
  const retag = (fn) => setUserData((d) => Object.fromEntries(Object.entries(d).map(([k, u]) => [k, u.tags ? { ...u, tags: fn(u.tags) } : u])));
  return {
    userData, added, want, watchLog, customTags, programs, labels, deck, feelPrefs, seasonPrefs, reviews, pins,
    setDeck,
    togglePin: (surface, key) => setPins((p) => togglePin(p, surface, key)),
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
      if (p.pins) setPins(p.pins);
    },
    exportPayload: () => ({ userData, added, want, watchLog, customTags, programs, labels, deck, feelPrefs, seasonPrefs, reviews, pins }),
  };
}
// Merging lives in merge.js (three-way, so deletions stick).
const unionBy = (a = [], b = [], key) => { const m = new Map(); a.forEach((x) => m.set(key(x), x)); b.forEach((x) => m.set(key(x), x)); return [...m.values()]; };
