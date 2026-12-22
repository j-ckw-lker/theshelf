// Background upkeep of your data, run from the app shell. Each job is idempotent: it does nothing once its work is done.
import { useEffect, useMemo, useRef } from "react";
import { fkey } from "../lib.js";
import { isDigital } from "./copies.js";
import { tmdb, shapeTmdbMovie } from "../services/tmdb.js";
import { warmPosterCache } from "../services/offline.js";
import { bestDigital } from "./film.js";
import { loadHistory, findHistory } from "./history.js";

// Device keys nothing reads any more: the wishlist (binned and deleted Dec 2026), its October imports, the old streaming cache.
const RETIRED_KEYS = ["shelf-stream-v1", "shelf-want", "shelf-want-art", "shelf-import-orbit-amazon-2026-10", "shelf-import-amazon-full-2026-10-12"];

const GEMS_DONE = "shelf-gems-2026-12";
const GEMS_2026_12 = new Set([2896, 23761, 16858, 11542, 15383, 34326, 52980, 14580, 20345, 16391, 36095, 31593, 36274, 12516, 11587, 20156,
  36282, 25623, 14776, 1019939, 10835, 466, 2487, 25188, 11657, 1847, 9942, 982, 22171, 32042, 19426, 3763, 11293, 17365, 10227, 26039, 27292,
  19542, 13820, 14534, 38985, 11830, 11524, 9846, 5967, 2171, 64578]);

export function useBackgroundChores(D, films) {
  useEffect(() => { try { RETIRED_KEYS.forEach((k) => localStorage.removeItem(k)); } catch {} }, []);

  // One-time, at Jack's request (Dec 20 2026): tag as Gem every shelf film he rated 4★+ that has under 1,000 TMDB votes
  // (47 films, by TMDB id). Adds the tag only where it's missing, once per device; the tags then sync like any edit.
  useEffect(() => {
    if (!films.length || localStorage.getItem(GEMS_DONE)) return;
    films.filter((f) => GEMS_2026_12.has(Number(f.tmdb)) && !f.rawTags.includes("hidden"))
      .forEach((f) => D.updateFilm(f.key, { tags: [...f.rawTags, "hidden"] }));
    try { localStorage.setItem(GEMS_DONE, "1"); } catch {}
  }, [films]);

  // Digital used to be stored as a copy; fold any such copies into the film's digital setting, once.
  useEffect(() => {
    Object.entries(D.userData).forEach(([k, u]) => {
      if (!(u.copies || []).some(isDigital)) return;
      const qs = u.copies.filter(isDigital).map((c) => c.format.replace(/^Digital\s*/, ""));
      D.updateFilm(k, { copies: u.copies.filter((c) => !isDigital(c)), ...(u.digital === undefined ? { digital: bestDigital(qs) } : {}) });
    });
  }, [D.userData]);

  // Films you add (scanned or typed) pick up your Letterboxd rating and watch dates, once each.
  useEffect(() => {
    const todo = D.added.filter((f) => !f.histChecked);
    if (!todo.length) return;
    loadHistory().then((idx) => todo.forEach((f) => {
      const v = findHistory(idx, f.name, f.year);
      D.patchAdded(fkey(f), {
        ...(v && f.rating == null && v[0] != null ? { rating: v[0] } : {}),
        ...(v && v.length > 1 && !(f.views || []).length ? { views: v.slice(1) } : {}),
        histChecked: true,
      });
      D.adoptLog(fkey(f), f.name, f.year);
    })).catch(() => {});
  }, [D.added]);

  // Offline: once the service worker is running, quietly save a small copy of every owned poster (about 3 MB),
  // so the Library still has pictures with no signal. Cache Storage, not a fulfilled fetch, is truth.
  const offlinePosterKey = useMemo(() => films.map((f) => f.posterPath || "").join("\n"), [films]);
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("caches" in window)) return;
    let t, running;
    const schedule = () => {
      if (!navigator.serviceWorker.controller || !navigator.onLine || running) return;
      clearTimeout(t);
      t = setTimeout(async () => {
        running = new AbortController();
        try { await warmPosterCache(films.map((f) => f.posterPath), { signal: running.signal }); }
        finally { running = null; }
      }, 12000);
    };
    schedule();
    navigator.serviceWorker.addEventListener("controllerchange", schedule);
    window.addEventListener("online", schedule);
    return () => {
      clearTimeout(t); running?.abort();
      navigator.serviceWorker.removeEventListener("controllerchange", schedule);
      window.removeEventListener("online", schedule);
    };
  }, [offlinePosterKey]);

  // Films added by hand in the old app have no TMDB data yet: look them up once.
  const tried = useRef(new Set());
  useEffect(() => {
    D.added.filter((f) => !f.tmdb && !tried.current.has(fkey(f))).forEach(async (f) => {
      tried.current.add(fkey(f));
      try {
        const res = await tmdb("/search/movie", { query: f.name, year: f.year });
        const hit = (res.results || []).find((r) => (r.release_date || "").startsWith(f.year)) || res.results?.[0];
        if (!hit) return;
        const d = await tmdb(`/movie/${hit.id}`, { append_to_response: "credits,images,keywords", include_image_language: "en,null" });
        D.patchAdded(fkey(f), shapeTmdbMovie(d));
      } catch {}
    });
  }, [D.added]);
}
