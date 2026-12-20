// Artwork looked up for films you don't own: diary watches and reviews.
import { readJSON, store } from "../lib.js";
import { tmdb } from "./tmdb.js";
import { useState, useEffect } from "react";
import { pool } from "./streaming.js";

// Posters for watched films you don't own (they only exist in the diary as a title and year): looked up on TMDB
// the first time they're shown, then remembered, including "none found".
const WATCH_ART = "shelf-watch-art";
export function useWatchArt(items) {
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

// Runtimes for watched films you don't own, for the year's total hours: TMDB search, then the film's details.
// Remembered per title and year (0 = not found), so each film is looked up once, ever.
const WATCH_RUNTIME = "shelf-watch-runtime";
export function useWatchRuntimes(items) {
  const [mins, setMins] = useState(() => readJSON(WATCH_RUNTIME, {}));
  useEffect(() => {
    const todo = items.filter((x) => !x.film && mins[x.title + "|" + x.year] === undefined);
    if (!todo.length || !navigator.onLine) return;
    let dead = false;
    pool(todo, 4, async (x) => {
      try {
        const r = await tmdb("/search/movie", { query: x.title, ...(x.year ? { year: x.year } : {}) });
        const m = (r.results || []).find((m) => (m.release_date || "").startsWith(x.year)) || (r.results || [])[0];
        const d = m ? await tmdb("/movie/" + m.id) : null;
        return [x.title + "|" + x.year, d?.runtime || 0];
      } catch { return null; }
    }).then((got) => {
      if (dead) return;
      setMins((a) => {
        const next = { ...a };
        got.filter(Boolean).forEach(([k, v]) => { next[k] = v; });
        store.set(WATCH_RUNTIME, JSON.stringify(next));
        return next;
      });
    });
    return () => { dead = true; };
  }, [items]);
  return mins;
}
