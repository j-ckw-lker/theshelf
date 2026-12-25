// What Letterboxd knows about films by name: titles matched to your shelf, your exported ratings and dates, the watched list, your taste.
import { splitKey } from "../lib.js";

export const normTitle = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, "and").replace(/^(the|a|an) /, "").replace(/[^a-z0-9]+/g, "");
// A title and year as Letterboxd spells it, resolved to the shelf film it means: exact first, then the loose match
// (case, punctuation, accents, a leading "The", "&" for "and", the year off by one). Unknown keys come back as is.
export function shelfKeyResolver(films) {
  const exact = new Set(films.map((f) => f.key)), lower = new Map(), loose = new Map();
  films.forEach((f) => { lower.set(f.key.toLowerCase(), f.key); loose.set(normTitle(f.name) + "|" + f.year, f.key); });
  return (k) => {
    if (exact.has(k)) return k;
    const [name, year] = splitKey(k), t = normTitle(name), y = +year;
    return lower.get(k.toLowerCase()) || loose.get(t + "|" + y) || loose.get(t + "|" + (y - 1)) || loose.get(t + "|" + (y + 1)) || k;
  };
}
// Your Letterboxd ratings and diary dates (from the Dec 2026 export), loaded only when a film is added, so a film
// you buy after rating it arrives with your rating and watch history instead of looking unseen.
let histIdx = null;
export const loadHistory = () => (histIdx ? Promise.resolve(histIdx) : import("./bundled/history.json").then((m) => {
  const exact = new Map(), loose = new Map();
  Object.entries(m.default).forEach(([k, v]) => { const [name, year] = splitKey(k); exact.set(k, v); loose.set(normTitle(name) + "|" + year, v); });
  return (histIdx = { exact, loose });
}));
export const findHistory = (idx, name, year) => {
  const y = +year;
  for (const yy of [y, y - 1, y + 1]) { const v = idx.exact.get((name + "|" + yy).toLowerCase()) || idx.loose.get(normTitle(name) + "|" + yy); if (v) return v; }
  return null;
};
// Your Letterboxd watched list, loaded only when asked for.
let seenSet = null;
export const loadSeen = () => (seenSet ? Promise.resolve(seenSet) : import("./bundled/seen.json").then((m) => (seenSet = new Set(m.default))));
// seen(name, year) over the watch log as it is now, plus the watched list once it's loaded.
export function seenIn(watchLog, watched) {
  const logged = new Set(Object.keys(watchLog).map((k) => k.toLowerCase()));
  return (name, year) => { const k = name.toLowerCase() + "|" + year; return logged.has(k) || !!watched?.has(k); };
}
// Your taste: how you rate the directors, cinematographers and composers a film shares with your shelf.
export function tasteModel(films) {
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
