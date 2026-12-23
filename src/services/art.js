// Artwork looked up for films you don't own: diary watches and reviews.
import { readJSON, store } from "../lib.js";
import { tmdb } from "./tmdb.js";
import { useState, useEffect, useMemo } from "react";
import { pool } from "./streaming.js";
import { normTitle } from "../data/history.js";

// One answer per "title|year", asked four at a time and remembered. Leaving early, or a change to the list, keeps what has
// arrived and stops asking; a lookup that failed is asked again next time.
function useLookup(storeKey, items, look) {
  const [known, setKnown] = useState(() => readJSON(storeKey, {}));
  useEffect(() => {
    const have = readJSON(storeKey, {});
    const todo = items.filter((x) => !x.film && have[x.title + "|" + x.year] === undefined);
    if (!todo.length || !navigator.onLine) return;
    let left = false, got = {};
    const keep = () => {
      if (!Object.keys(got).length) return;
      const next = { ...readJSON(storeKey, {}), ...got };
      got = {};
      store.set(storeKey, JSON.stringify(next));
      setKnown(next);
    };
    pool(todo, 4, async (x) => { if (!left) try { got[x.title + "|" + x.year] = await look(x.title, x.year); } catch {} }).then(keep);
    return () => { left = true; keep(); };
  }, [items]);
  return known;
}

// Posters for watched films you don't own (they only exist in the diary as a title and year): looked up on TMDB
// the first time they're shown, then remembered, including "none found".
const WATCH_ART = "shelf-watch-art";
const findArt = async (title, year) => {
  const found = (await tmdb("/search/movie", { query: title, ...(year ? { year } : {}) })).results || [];
  return found.find((m) => (m.release_date || "").startsWith(year)) || found[0] || {};
};
export const useWatchArt = (items) => useLookup(WATCH_ART, items, async (title, year) => (await findArt(title, year)).poster_path || "");
// The wide picture for one watch or review ({ title, year, film }): the shelf's banner, else TMDB's, else the poster.
export function useWatchBanner(w, poster) {
  const own = w?.film?.backdrop, title = w?.title, year = w?.year;
  const items = useMemo(() => (title && !own ? [{ title, year }] : []), [title, year, own]);
  const known = useLookup("shelf-watch-banner", items, async (title, year) => (await findArt(title, year)).backdrop_path || "");
  return own || known[title + "|" + year] || poster || null;
}

// Runtimes for watched films you don't own, for the year's total hours: TMDB search, then the film's details.
// The search tries the diary's year, then any year, and prefers a result whose title matches; miniseries and shorts
// Letterboxd lists aren't TMDB movies, so those come back 0 ("not found") and the year page names them.
// Remembered per title and year. v2 retries everything v1 couldn't find (it searched one way only).
// v3: fresh lookups. v1/v2 kept matches from looser rules (wrong films, miniseries matched to a random doc), so nothing is carried over.
const WATCH_RUNTIME = "shelf-watch-runtime-v3";
// Minutes for a diary title that isn't on the shelf. Same title (±1 year) as a film first, then as a miniseries
// (Letterboxd lists some, e.g. 11.22.63; counted as all its episodes), and only then any film from that year.
async function findRuntime(title, year) {
  const same = (m) => [m.title, m.original_title, m.name, m.original_name].some((t) => t && normTitle(t) === normTitle(title));
  const near = (m) => Math.abs(parseInt(m.release_date || m.first_air_date) - parseInt(year)) <= 1;
  const search = async (params) => (await tmdb("/search/movie", params)).results || [];
  const byYear = year ? await search({ query: title, year }) : [];
  const film = byYear.find((m) => same(m) && near(m)) || byYear.find(same) || (year && (await search({ query: title })).find(same));
  if (film) return (await tmdb("/movie/" + film.id)).runtime || 0;
  const shows = (await tmdb("/search/tv", { query: title })).results || [];
  const show = shows.find((m) => same(m) && (!year || near(m)));
  if (show) {
    const seasons = ((await tmdb("/tv/" + show.id)).seasons || []).filter((x) => x.season_number > 0);
    const eps = await Promise.all(seasons.map(async (x) => (await tmdb(`/tv/${show.id}/season/${x.season_number}`)).episodes || []));
    return eps.flat().reduce((a, e) => a + (e.runtime || 0), 0);
  }
  const loose = byYear.find(near);
  return loose ? (await tmdb("/movie/" + loose.id)).runtime || 0 : 0;
}
export const useWatchRuntimes = (items) => useLookup(WATCH_RUNTIME, items, findRuntime);
