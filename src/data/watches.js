// Watches across the collection and the diary: every logged watch, whether it was a rewatch, and the year in review.
import { splitKey } from "../lib.js";
import { entriesOf } from "./merge.js";
import { shelfKeyResolver } from "./history.js";
import { newestFirst } from "./log-order.js";

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const DOW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const watchKey = (w) => (w.film ? w.film.key : w.title + "|" + w.year);

// Every watch: your shelf's history (with rewatches), what you log here, and an imported Letterboxd diary, newest first
// (within a day too, by `logNos`, log-order.js).
// Diary entries filed under another spelling of a film you own ("Amélie" for the shelf's "Amelie") count as that
// film's watches, so they aren't counted twice or left off the shelf's share.
export function allWatches(films, watchLog, logNos = new Map()) {
  const out = [], byId = new Map(), resolve = shelfKeyResolver(films), owned = new Map(films.map((f) => [f.key, f]));
  const add = (w) => { out.push(w); byId.set(w.id, w); };
  films.forEach((f) => {
    const per = new Map(f.diary.map((e) => [e.date, e.rating])), re = new Set(f.diary.filter((e) => e.rewatch).map((e) => e.date));
    const last = f.views[f.views.length - 1];
    f.views.forEach((d) => add({ id: f.key + "@" + d, date: d, title: f.name, year: f.year, dir: f.directors[0] || "", rating: per.get(d) ?? (d === last ? f.rating : null), film: f, rewatch: re.has(d) }));
  });
  Object.entries(watchLog).forEach(([k, v]) => {
    if (owned.has(k)) return;
    const f = owned.get(resolve(k)), [title, year] = splitKey(k);
    entriesOf(v).forEach((e) => {
      if (f) {
        const had = byId.get(f.key + "@" + e.date);
        if (had) { if (had.rating == null && e.rating != null) had.rating = e.rating; if (e.rewatch) had.rewatch = true; return; }
        return add({ id: f.key + "@" + e.date, date: e.date, title: f.name, year: f.year, dir: f.directors[0] || "", rating: e.rating ?? null, film: f, rewatch: !!e.rewatch });
      }
      add({ id: k + "@" + e.date, date: e.date, title, year, dir: "", rating: e.rating ?? null, film: null, rewatch: !!e.rewatch });
    });
  });
  const newest = newestFirst((w) => w.date, (w) => logNos.get(w.id) ?? Infinity);
  return out.sort((a, b) => newest(a, b) || a.title.localeCompare(b.title));
}

// Each watch marked `re` when you'd seen the film before it: an earlier watch on record, or Letterboxd's rewatch flag
// (which knows about watches from before you logged). Takes allWatches' list, gives it back oldest first. A film first seen in March and again in November
// is one first watch and one rewatch, not two rewatches.
export function withRewatches(watches) {
  const seen = new Set();
  return watches.slice().reverse().map((w) => {
    const k = watchKey(w), re = !!w.rewatch || seen.has(k);
    seen.add(k);
    return { ...w, key: k, re };
  });
}

// The films watched between two dates (inclusive), one entry each, in order of first watch in the range.
// `marked` comes from withRewatches. `re`: the first watch in the range was a rewatch; `again`: any of them was;
// `last`: the latest watch in the range; `at`: where that one falls among them all.
export function filmsIn(marked, start, end) {
  const by = new Map();
  marked.forEach((w, i) => {
    if (w.date < start || w.date > end) return;
    const it = by.get(w.key) || { key: w.key, id: w.id, title: w.title, year: w.year, film: w.film, date: w.date, n: 0, rating: null, rated: [], re: w.re, again: false };
    it.n++; it.last = w.date; it.at = i; if (w.re) it.again = true;
    if (w.rating != null) { it.rating = Math.max(it.rating ?? 0, w.rating); it.rated.push(w.rating); }
    by.set(w.key, it);
  });
  return [...by.values()];
}

// What needs more than the diary knows: `facts` (factKey -> { min, directors, cast }, looked up on TMDB). Shelf films carry their own
// length and directors, but only their top three names, so everyone's cast comes from the facts.
export const factKey = (e) => (e.film?.tmdb ? (e.film.tmdbType === "tv" ? "tv/" : "movie/") + e.film.tmdb : e.title + "|" + e.year);
const factsOf = (e, facts) => facts[factKey(e)];
export const watchHours = (watches, facts = {}) => Math.round(watches.reduce((n, e) => n + ((e.film ? e.film.runtime : factsOf(e, facts)?.min) || 0), 0) / 60);
// The people whose films you saw most of, as { name, films, watches }: each film (an entry of filmsIn) counts once, owned or not,
// for each of the people `namesOf` gives it. Total watches break a tie.
function topPeople(films, namesOf) {
  const by = new Map();
  films.forEach((f) => (namesOf(f) || []).forEach((name) => {
    const d = by.get(name) || { name, films: 0, watches: 0 };
    d.films++; d.watches += f.n;
    by.set(name, d);
  }));
  return [...by.values()].sort((a, b) => b.films - a.films || b.watches - a.watches || a.name.localeCompare(b.name));
}
export const topDirectors = (films, facts = {}) => topPeople(films, (f) => (f.film ? f.film.directors : factsOf(f, facts)?.directors));
export const topActors = (films, facts = {}) => topPeople(films, (f) => factsOf(f, facts)?.cast || f.film?.cast);

// Everything you watched in a year, boiled down. Hours, directors and actors are left to watchHours, topDirectors and topActors,
// once the facts have arrived.
export function wrapStats(films, watchLog, yr, logNos) {
  const marked = withRewatches(allWatches(films, watchLog, logNos));
  const all = marked.filter((e) => e.date.startsWith(yr));
  if (!all.length) return null;
  const list = filmsIn(marked, yr + "-01-01", yr + "-12-31");
  const rated = all.filter((e) => e.rating != null);
  const months = MONTHS.map((m, i) => ({ label: m, short: m[0], n: all.filter((e) => +e.date.slice(5, 7) === i + 1).length }));
  const perDay = {};
  all.forEach((e) => { perDay[e.date] = (perDay[e.date] || 0) + 1; });
  // Longest run of days in a row with a film.
  const days = Object.keys(perDay).sort();
  let run = 1, best = 1;
  for (let i = 1; i < days.length; i++) { run = (Date.parse(days[i]) - Date.parse(days[i - 1])) / 864e5 === 1 ? run + 1 : 1; best = Math.max(best, run); }
  const bought = films.filter((f) => f.userAdded && (f.addedAt || "").startsWith(yr));
  return {
    all, films: list, watches: all.length, unique: list.length,
    rewatches: all.filter((e) => e.re).length, firsts: list.filter((f) => !f.re).length,
    avg: rated.length ? rated.reduce((n, e) => n + e.rating, 0) / rated.length : null,
    shelfShare: Math.round((all.filter((e) => e.film).length / all.length) * 100),
    months, busiest: months.reduce((b, m) => (m.n > b.n ? m : b), months[0]),
    streak: best, perDay: Object.entries(perDay).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0], fives: list.filter((f) => f.rating === 5),
    first: all[0], last: all[all.length - 1],
    mostRe: list.filter((f) => f.n > 1).sort((a, b) => b.n - a.n)[0] || null, bought: bought.length,
  };
}
