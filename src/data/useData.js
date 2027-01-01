// The collection and everything you change about it: overrides, copies, watches, deck, reviews. One owner of all stored data.
import { fkey, splitKey, todayISO } from "../lib.js";
import { SEASONS } from "./seasons.js";
import { TAGS, FEELS } from "./shelves.js";
import { groupEdits, NO_GROUP_CFG } from "./groups.js";
import { entriesOf, byDate } from "./merge.js";
import { validateBackup } from "./backup-data.js";
import { reconcileDiaryLog } from "./diary.js";
import { normTitle } from "./history.js";
import { useStored } from "./prefs.js";
import { togglePin, movePins } from "./pins.js";
import { patchCop } from "./challenge.js";
import { deckItem } from "./deck.js";
import { MOVE } from "./renames.js";
import { applyPatches, undoPatches } from "./bulk.js";

const without = (list, x) => (list || []).filter((y) => y !== x);

export function useData() {
  const [userData, setUserData] = useStored("shelf-userdata", {});
  const [added, setAdded] = useStored("shelf-added", []);
  const [watchLog, setWatchLog] = useStored("shelf-watchlog", {});
  const [customTags, setCustomTags] = useStored("shelf-customtags", []);
  const [programs, setPrograms] = useStored("shelf-programs", []);
  const [seasonPrefs, setSeasonPrefs] = useStored("shelf-seasons", NO_GROUP_CFG);
  const [feelPrefs, setFeelPrefs] = useStored("shelf-feels", NO_GROUP_CFG);
  const [labels, setLabels] = useStored("shelf-labels", []); // labels you've typed, offered as chips from then on
  // On deck (shape, and when a film leaves, in deck.js).
  const [deck, setDeck] = useStored("shelf-deck", []);
  // Reviews written here, plus ones the Letterboxd feed brought in (shape in reviews.js).
  const [reviews, setReviews] = useStored("shelf-reviews", []);
  // Pinned chips per screen (shape and defaults in pins.js).
  const [pins, setPins] = useStored("shelf-pins", {});
  // Cult of Personality 2027: your changes to the bundled slots (shape in challenge.js).
  const [cop, setCop] = useStored("shelf-cop", {});
  // Letterboxd feed entries already handled, on any device: { entry id: "film@date" }. One you unlogged stays in here, so no device brings it back.
  const [lbSeen, setLbSeen] = useStored("shelf-lb-seen", {});
  // Everything a backup or the cloud copy holds (BACKUP_FIELDS), and what puts each field back.
  const stored = { userData, added, watchLog, customTags, programs, labels, deck, feelPrefs, seasonPrefs, reviews, pins, cop, lbSeen };
  const SET = { userData: setUserData, added: setAdded, watchLog: setWatchLog, customTags: setCustomTags, programs: setPrograms, labels: setLabels, deck: setDeck,
    feelPrefs: setFeelPrefs, seasonPrefs: setSeasonPrefs, reviews: setReviews, pins: setPins, cop: setCop, lbSeen: setLbSeen };
  const changeAll = (fn) => setUserData((d) => Object.fromEntries(Object.entries(d).map(([k, u]) => [k, fn(u)])));
  const retag = (fn) => changeAll((u) => (u.tags ? { ...u, tags: fn(u.tags) } : u));
  return {
    ...stored,
    setDeck,
    updateCop: (id, patch) => setCop((c) => patchCop(c, id, patch)),
    togglePin: (surface, key) => setPins((p) => togglePin(p, surface, key)),
    movePins: (surface, order) => setPins((p) => movePins(p, surface, order)),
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
    // Edits to your feels and seasons (groups.js).
    feels: groupEdits({ built: FEELS, prefix: "c:", prefs: feelPrefs, setPrefs: setFeelPrefs, forget: (id) => changeAll(
      (u) => (u.themesAdd || u.themesOff) ? { ...u, themesAdd: without(u.themesAdd, id), themesOff: without(u.themesOff, id) } : u) }),
    seasons: groupEdits({ built: SEASONS, prefix: "s:", prefs: seasonPrefs, setPrefs: setSeasonPrefs, forget: (id) => changeAll(
      (u) => Array.isArray(u.seasons) ? { ...u, seasons: without(u.seasons, id) } : u) }),
    toggleDeck: (k, lastWatch) => setDeck((d) => (d.some((x) => x.key === k) ? d.filter((x) => x.key !== k) : [...d, deckItem(k, lastWatch)])),
    // Hand-arranged order: `keys` is the visible deck, front to back; anything not in it keeps its place at the end.
    orderDeck: (keys) => setDeck((d) => {
      const at = new Map(keys.map((k, i) => [k, i]));
      return [...d].sort((a, b) => (at.get(a.key) ?? keys.length) - (at.get(b.key) ?? keys.length));
    }),
    // Only one film is "tonight" at a time; pinning another unpins the first.
    pinTonight: (k) => setDeck((d) => d.map((x) => {
      const { tonight, ...rest } = x;
      return x.key === k ? { ...rest, tonight: todayISO() } : rest;
    })),
    addLabel: (name) => setLabels((l) => (l.includes(name) ? l : [...l, name])),
    removeLabel: (name) => setLabels((l) => without(l, name)),
    setLbSeen,
    // Letterboxd corrects the rating and rewatch mark of watches already here (rules in diary.js).
    reconcileDiary: (byKey) => setWatchLog((w) => reconcileDiaryLog(w, byKey)),
    importDiary: (byKey) => setWatchLog((w) => {
      const next = { ...w };
      Object.entries(byKey).forEach(([k, list]) => {
        next[k] = [...new Map([...list, ...entriesOf(next[k])].map((e) => [e.date, e])).values()].sort(byDate);
      });
      return next;
    }),
    saveProgram: (p) => setPrograms((ps) => (ps.some((x) => x.id === p.id) ? ps.map((x) => (x.id === p.id ? { ...x, ...p } : x)) : [{ created: todayISO(), ...p }, ...ps])),
    removeProgram: (id) => setPrograms((ps) => ps.filter((x) => x.id !== id)),
    addTag: (name) => setCustomTags((t) => (t.includes(name) || TAGS[name] ? t : [...t, name])),
    renameTag: (from, to) => {
      setCustomTags((t) => t.map((x) => (x === from ? to : x)).filter((x, i, a) => a.indexOf(x) === i));
      retag((tags) => [...new Set(tags.map((x) => (x === from ? to : x)))]);
    },
    removeTag: (name) => { setCustomTags((t) => without(t, name)); retag((tags) => without(tags, name)); },
    updateFilm: (k, u) => setUserData((d) => ({ ...d, [k]: { ...(d[k] || {}), ...u } })),
    // Several films at once ({ film key: patch }). Returns what takes it back.
    updateFilms: (patches) => {
      const before = userData;
      setUserData((d) => applyPatches(d, patches));
      return () => setUserData((d) => undoPatches(d, patches, before));
    },
    renameFilm: (from, to) => {
      setUserData((d) => MOVE.userData(d, from, to));
      setWatchLog((w) => MOVE.watchLog(w, from, to));
      setDeck((d) => MOVE.deck(d, from, to));
      setPrograms((p) => MOVE.programs(p, from, to));
      setReviews((r) => MOVE.reviews(r, from, to));
    },
    addFilm: (f) => setAdded((a) => [...a, { addedAt: todayISO(), ...f, userAdded: true }]),
    patchAdded: (k, patch) => setAdded((a) => a.map((f) => (fkey(f) === k ? { ...f, ...patch } : f))),
    // Watches logged before you owned a film can sit under a slightly different title or year (Letterboxd's
    // "Se7en" vs TMDB's "Seven", a year off by one). Fold those into the film you just added.
    adoptLog: (to, name, year) => setWatchLog((w) => {
      const want = normTitle(name), y = +year;
      const from = Object.keys(w).filter((k) => {
        if (k === to) return false;
        const [n, yr] = splitKey(k);
        return normTitle(n) === want && Math.abs(+yr - y) <= 1;
      });
      if (!from.length) return w;
      const next = { ...w }, all = [...entriesOf(w[to])];
      from.forEach((k) => { entriesOf(w[k]).forEach((e) => { if (!all.some((x) => x.date === e.date)) all.push(e); }); delete next[k]; });
      next[to] = all.sort(byDate);
      return next;
    }),
    removeFilm: (k) => setAdded((a) => a.filter((f) => fkey(f) !== k)),
    // Logging a day that's already there updates it: its rewatch mark stays, and so does its rating unless one is given (null clears it).
    logWatch: (k, date = todayISO(), rating) => setWatchLog((w) => {
      const all = entriesOf(w[k]), { rating: had, ...entry } = all.find((e) => e.date === date) || { date };
      const next = rating === undefined ? had : rating;
      return { ...w, [k]: [...all.filter((e) => e.date !== date), next == null ? entry : { ...entry, rating: next }].sort(byDate) };
    }),
    relogWatch: (k, entry) => setWatchLog((w) => ({ ...w, [k]: [...entriesOf(w[k]).filter((e) => e.date !== entry.date), entry].sort(byDate) })),   // one just removed, exactly as it was
    unlogWatch: (k, date) => setWatchLog((w) => {
      const left = date ? entriesOf(w[k]).filter((e) => e.date !== date) : [];
      const { [k]: _, ...rest } = w;
      return left.length ? { ...rest, [k]: left } : rest;
    }),
    importAll: (p) => Object.entries(validateBackup(p)).forEach(([field, v]) => {
      if (v) SET[field](field === "feelPrefs" || field === "seasonPrefs" ? { ...NO_GROUP_CFG, ...v } : v);
    }),
    exportPayload: () => ({ ...stored }),
  };
}
