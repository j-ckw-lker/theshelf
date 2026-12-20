// Artwork looked up for films you don't own: diary watches and reviews.
import { readJSON, store } from "../lib.js";
import { tmdb } from "./tmdb.js";
import { useState, useEffect } from "react";
import { pool } from "./streaming.js";
import { normTitle } from "../data/history.js";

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
// The search tries the diary's year, then any year, and prefers a result whose title matches; miniseries and shorts
// Letterboxd lists aren't TMDB movies, so those come back 0 ("not found") and the year page names them.
// Remembered per title and year. v2 retries everything v1 couldn't find (it searched one way only).
const WATCH_RUNTIME = "shelf-watch-runtime-v2";
const readRuntimes = () => {
  const v2 = readJSON(WATCH_RUNTIME, null);
  if (v2) return v2;
  return Object.fromEntries(Object.entries(readJSON("shelf-watch-runtime", {})).filter(([, m]) => m > 0));
};
async function findRuntime(title, year) {
  const same = (m) => [m.title, m.original_title].some((t) => t && normTitle(t) === normTitle(title));
  const near = (m) => Math.abs(parseInt(m.release_date) - parseInt(year)) <= 1;
  let pick = null;
  for (const params of year ? [{ query: title, year }, { query: title }] : [{ query: title }]) {
    const res = (await tmdb("/search/movie", params)).results || [];
    pick = res.find((m) => same(m) && near(m)) || res.find(same) || (params.year ? res.find(near) : null);
    if (pick) break;
  }
  return pick ? (await tmdb("/movie/" + pick.id)).runtime || 0 : 0;
}
export function useWatchRuntimes(items) {
  const [mins, setMins] = useState(readRuntimes);
  useEffect(() => {
    const todo = items.filter((x) => !x.film && mins[x.title + "|" + x.year] === undefined);
    if (!todo.length || !navigator.onLine) return;
    let dead = false;
    pool(todo, 4, async (x) => {
      try { return [x.title + "|" + x.year, await findRuntime(x.title, x.year)]; } catch { return null; }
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
