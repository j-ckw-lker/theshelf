// Artwork looked up for films you don't own: wishlist entries and diary watches.
import { readJSON, store } from "../lib.js";
import { tmdb } from "./tmdb.js";
import { useState, useEffect } from "react";
import { wantId } from "../wantlist.js";
import { pool } from "./streaming.js";

// ─── WISHLIST ───────────────────────────────────────────────────────────
// Posters for wants are looked up on TMDB once and kept on this device.
export const wantArt = readJSON("shelf-want-art", {});
export function useWantArt(list) {
  const [art, setArt] = useState(wantArt);
  useEffect(() => {
    let dead = false;
    const todo = list.filter((w) => !w.set && !w.poster && !(wantId(w) in wantArt));
    if (!todo.length) return;
    (async () => {
      for (const w of todo) {
        if (dead) return;
        try {
          const res = await tmdb("/search/movie", { query: w.film, ...(w.year ? { year: w.year } : {}) });
          const hit = (res.results || []).find((r) => w.year && (r.release_date || "").startsWith(w.year)) || res.results?.[0];
          wantArt[wantId(w)] = hit ? { poster: hit.poster_path || null, tmdb: hit.id } : null;
        } catch { return; } // offline or TMDB hiccup: try again next time
        store.set("shelf-want-art", JSON.stringify(wantArt));
        if (!dead) setArt({ ...wantArt });
      }
    })();
    return () => { dead = true; };
  }, [list.length]);
  return art;
}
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
