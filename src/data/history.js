// Letterboxd export history (ratings, diary dates) and the seen list, loaded on demand, plus the taste model built from them.
import { readJSON } from "../lib.js";

// Films like this, streaming: on request from a film page (see streamingLike for the ranking).
// "Seen" is your Letterboxd watched list (loaded only when asked) plus anything logged here; "taste" is how you rate
// the directors, cinematographers and composers a candidate shares with films on your shelf.
export let seenSet = null;
// Your Letterboxd ratings and diary dates (from the Dec 2026 export), loaded only when a film is added, so a film
// you buy after rating it arrives with your rating and watch history instead of looking unseen.
export const normTitle = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, "and").replace(/^(the|a|an) /, "").replace(/[^a-z0-9]+/g, "");
export let histIdx = null;
export const loadHistory = () => (histIdx ? Promise.resolve(histIdx) : import("../history.json").then((m) => {
  const exact = new Map(), loose = new Map();
  Object.entries(m.default).forEach(([k, v]) => { const i = k.lastIndexOf("|"); exact.set(k, v); loose.set(normTitle(k.slice(0, i)) + "|" + k.slice(i + 1), v); });
  return (histIdx = { exact, loose });
}));
export const findHistory = (idx, name, year) => {
  const y = +year;
  for (const yy of [y, y - 1, y + 1]) { const v = idx.exact.get((name + "|" + yy).toLowerCase()) || idx.loose.get(normTitle(name) + "|" + yy); if (v) return v; }
  return null;
};
export const loadSeen = () => (seenSet ? Promise.resolve(seenSet) : import("../seen.json").then((m) => {
  seenSet = new Set(m.default);
  Object.keys(readJSON("shelf-watchlog", {})).forEach((k) => seenSet.add(k.toLowerCase()));
  return seenSet;
}));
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
