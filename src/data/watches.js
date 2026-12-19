// Watches across the collection and the diary: every logged watch, month and weekday names.
import { entriesOf } from "../merge.js";

// Every watch: your shelf's history (with rewatches), what you log here, and an imported Letterboxd diary.
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const DOW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
export function allWatches(films, watchLog) {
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
