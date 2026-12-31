// Artwork looked up for films you don't own: diary watches and reviews.
import { pool, readJSON, store } from "../lib.js";
import { tmdb, findMovie, shapeTmdbMovie } from "./tmdb.js";
import { useState, useEffect, useMemo } from "react";
import { normTitle } from "../data/history.js";
import { factKey } from "../data/watches.js";

const watchId = (w) => w.title + "|" + w.year;
const notOwned = (w) => !w.film;
// One answer per item, asked four at a time and remembered: by "title|year" and only for films you don't own, unless `keyOf` and
// `wants` say otherwise. Leaving early, or a change to the list, keeps what has arrived and stops asking; a lookup that failed is
// asked again next time.
function useLookup(storeKey, items, look, { keyOf = watchId, wants = notOwned } = {}) {
  const [known, setKnown] = useState(() => readJSON(storeKey, {}));
  useEffect(() => {
    const have = readJSON(storeKey, {});
    // Another list on the page may have found these already (the year's wall asks for every film the card can shuffle to).
    setKnown((k) => (items.some((x) => wants(x) && have[keyOf(x)] !== k[keyOf(x)]) ? have : k));
    const todo = items.filter((x) => wants(x) && have[keyOf(x)] === undefined);
    if (!todo.length || !navigator.onLine) return;
    let left = false, got = {};
    const keep = () => {
      if (!Object.keys(got).length) return;
      const next = { ...readJSON(storeKey, {}), ...got };
      got = {};
      store.set(storeKey, JSON.stringify(next));
      setKnown(next);
    };
    pool(todo, 4, async (x) => { if (!left) try { got[keyOf(x)] = await look(x); } catch {} }).then(keep);
    return () => { left = true; keep(); };
  }, [items]);
  return known;
}

// Posters for watched films you don't own (they only exist in the diary as a title and year): looked up on TMDB
// the first time they're shown, then remembered, including "none found".
const WATCH_ART = "shelf-watch-art";
export const useWatchArt = (items) => useLookup(WATCH_ART, items, async ({ title, year }) => (await findMovie(title, year))?.poster_path || "");
// A watch's poster: the shelf film's, else the one looked up ("" = TMDB has none, undefined = not looked up yet).
export const watchPoster = (w, art) => (w.film ? w.film.posterPath : art[watchId(w)]);
// The wide picture for one watch or review ({ title, year, film }): the shelf's banner, else TMDB's, else the poster.
export function useWatchBanner(w, poster) {
  const own = w?.film?.backdrop, title = w?.title, year = w?.year;
  const items = useMemo(() => (title && !own ? [{ title, year }] : []), [title, year, own]);
  const known = useLookup("shelf-watch-banner", items, async ({ title, year }) => (await findMovie(title, year))?.backdrop_path || "");
  return own || (w && known[watchId(w)]) || poster || null;
}

// Length, directors and cast of watched films, for the year in review. Shelf films know their TMDB number (and need only the
// cast); the rest take a search, then the film's details. The search tries the diary's year, then any year, and prefers a result
// whose title matches; miniseries and shorts Letterboxd lists aren't TMDB movies, so those come back with 0 minutes ("not found")
// and the year page names them.
// Remembered per factKey as { min, directors, cast }.
const WATCH_FACTS = "shelf-watch-facts-v2";
const BILLED = 20;   // deep enough for Matt Damon in Interstellar (14th), short of uncredited walk-ons and narrators
const castOf = (d) => [...new Set((d.credits?.cast || []).slice(0, BILLED).map((c) => c.name))];
const movieFacts = async ({ tmdb: id, tmdbType }) => {
  const d = await tmdb((tmdbType === "tv" ? "/tv/" : "/movie/") + id, { append_to_response: "credits" });
  return { min: d.runtime || 0, directors: shapeTmdbMovie(d).directors || [], cast: castOf(d) };
};
// The facts for a diary title that isn't on the shelf. Same title (±1 year) as a film first, then as a miniseries
// (Letterboxd lists some, e.g. 11.22.63; counted as all its episodes), and only then any film from that year.
async function findFacts(title, year) {
  const same = (m) => [m.title, m.original_title, m.name, m.original_name].some((t) => t && normTitle(t) === normTitle(title));
  const near = (m) => Math.abs(parseInt(m.release_date || m.first_air_date) - parseInt(year)) <= 1;
  const search = async (params) => (await tmdb("/search/movie", params)).results || [];
  const byYear = year ? await search({ query: title, year }) : [];
  const film = byYear.find((m) => same(m) && near(m)) || byYear.find(same) || (year && (await search({ query: title })).find(same));
  if (film) return movieFacts({ tmdb: film.id });
  const shows = (await tmdb("/search/tv", { query: title })).results || [];
  const show = shows.find((m) => same(m) && (!year || near(m)));
  if (show) {
    const d = await tmdb("/tv/" + show.id, { append_to_response: "credits" }), seasons = (d.seasons || []).filter((x) => x.season_number > 0);
    const eps = await Promise.all(seasons.map(async (x) => (await tmdb(`/tv/${show.id}/season/${x.season_number}`)).episodes || []));
    return { min: eps.flat().reduce((a, e) => a + (e.runtime || 0), 0), directors: [], cast: castOf(d) };
  }
  const loose = byYear.find(near);
  return loose ? movieFacts({ tmdb: loose.id }) : { min: 0, directors: [], cast: [] };
}
export const useWatchFacts = (items) => useLookup(WATCH_FACTS, items,
  ({ film, title, year }) => (film?.tmdb ? movieFacts(film) : findFacts(title, year)), { keyOf: factKey, wants: () => true });
