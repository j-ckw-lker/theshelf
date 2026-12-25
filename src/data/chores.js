// Background upkeep of your data, run from the app shell. Each job is idempotent: it does nothing once its work is done.
import { useEffect, useMemo, useRef } from "react";
import { fkey } from "../lib.js";
import { isDigital } from "./copies.js";
import { img, tmdb, shapeTmdbMovie } from "../services/tmdb.js";
import { warmImageCache } from "../services/offline.js";
import { logoPng } from "../services/images.js";
import { bestDigital } from "./film.js";
import { loadHistory, findHistory } from "./history.js";
import { pendingRenames } from "./renames.js";

// Device keys nothing reads any more: the wishlist (binned and deleted Dec 2026), its October imports, the old streaming cache,
// the one-time Gem tagging (done and synced; on a new phone it ran before sync and made an empty phone look used).
const RETIRED_KEYS = ["shelf-stream-v1", "shelf-want", "shelf-want-art", "shelf-import-orbit-amazon-2026-10", "shelf-import-amazon-full-2026-10-12",
  "shelf-gems-2026-12"];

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

  // What you saved on a bundled film whose title or year was wrong follows it to the corrected one.
  useEffect(() => { pendingRenames(D).forEach(([from, to]) => D.renameFilm(from, to)); },
    [D.userData, D.added, D.watchLog, D.deck, D.programs, D.reviews]);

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

  // Once the service worker is running, quietly save a small copy of every owned poster (about 3 MB), so the Library still has
  // pictures with no signal, then every title logo at the size the pages show (about 32 MB), so a film's title is there the first
  // time it comes up. Cache Storage, not a fulfilled fetch, is truth.
  const savedArt = useMemo(() => [...films.map((f) => f.posterPath && img(f.posterPath, "w92")), ...films.map((f) => f.logo && img(logoPng(f.logo), "w500"))].filter(Boolean).join("\n"), [films]);
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("caches" in window)) return;
    let t, running;
    const schedule = () => {
      if (!navigator.serviceWorker.controller || !navigator.onLine || running) return;
      clearTimeout(t);
      t = setTimeout(async () => {
        running = new AbortController();
        try { await warmImageCache(savedArt.split("\n"), { signal: running.signal }); }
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
  }, [savedArt]);

  // Films with no TMDB data yet: added by hand, or added when TMDB didn't answer (an id and a poster, no credits). Tried once per launch.
  const tried = useRef(new Set());
  useEffect(() => {
    const bare = (f) => !f.tmdb || !(f.genres || f.directors || f.cast || f.runtime);
    D.added.filter((f) => bare(f) && !tried.current.has(fkey(f))).forEach(async (f) => {
      tried.current.add(fkey(f));
      try {
        let id = f.tmdb;
        if (!id) {
          const found = (await tmdb("/search/movie", { query: f.name, year: f.year })).results || [];
          id = (found.find((r) => (r.release_date || "").startsWith(f.year)) || found[0])?.id;
        }
        if (id) D.patchAdded(fkey(f), shapeTmdbMovie(await tmdb(`/movie/${id}`, { append_to_response: "credits,images,keywords", include_image_language: "en,null" })));
      } catch {}
    });
  }, [D.added]);
}
