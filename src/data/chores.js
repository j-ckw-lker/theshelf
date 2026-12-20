// Background upkeep of your data, run from the app shell. Each job is idempotent: it does nothing once its work is done.
import { useEffect, useMemo, useRef } from "react";
import { fkey } from "../lib.js";
import { isDigital } from "./copies.js";
import { tmdb, shapeTmdbMovie } from "../services/tmdb.js";
import { warmPosterCache } from "../services/offline.js";
import { bestDigital } from "./film.js";
import { loadHistory, findHistory } from "./history.js";

// Device keys of features that are gone (the wishlist, binned and deleted Dec 2026, and its October imports).
const RETIRED_KEYS = ["shelf-want", "shelf-want-art", "shelf-import-orbit-amazon-2026-10", "shelf-import-amazon-full-2026-10-12"];

export function useBackgroundChores(D, films) {
  useEffect(() => { try { RETIRED_KEYS.forEach((k) => localStorage.removeItem(k)); } catch {} }, []);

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
