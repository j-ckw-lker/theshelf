// Letterboxd RSS diary feed through /api/letterboxd.
import { useEffect, useRef } from "react";
import { store, readJSON } from "../lib.js";
import { movieId } from "./tmdb.js";
import { shelfKeyResolver } from "../data/history.js";

// ─── LETTERBOXD FEED ────────────────────────────────────────────────────
// New diary entries come in on their own from your public Letterboxd RSS (api/letterboxd.js): checked on launch and
// when the app comes back, at most every 30 minutes. Each entry is brought in once, so a watch you unlog here stays
// unlogged. The feed only holds about the last 50 entries; older history still comes from a diary.csv import.
export const LB_SEEN = "shelf-lb-feed";
// The watches this device got from the feed ("film@date"), so first connect can tell them from ones you logged.
export const feedWatches = () => new Set(readJSON(LB_SEEN, {}).brought || []);
export function useLetterboxdFeed(films, D) {
  const filmsRef = useRef(films); filmsRef.current = films;
  useEffect(() => {
    const check = async () => {
      const st = readJSON(LB_SEEN, { at: 0, ids: [] });
      // v2 builds also bring reviews in: a stamp from an older build doesn't make them wait out its half hour.
      if ((st.v === 2 && Date.now() - st.at < 30 * 60e3) || !navigator.onLine) return;
      try {
        const r = await fetch("/api/letterboxd?user=j_ck");
        if (!r.ok || !(r.headers.get("content-type") || "").includes("json")) return;
        const { entries = [] } = await r.json();
        const seen = new Set(st.ids);
        const fresh = entries.filter((e) => e.id && !seen.has(e.id));
        const byTmdb = new Map(filmsRef.current.filter(movieId).map((f) => [Number(f.tmdb), f.key]));
        const byName = shelfKeyResolver(filmsRef.current);
        const keyOf = (e) => (e.tmdb && byTmdb.get(e.tmdb)) || byName(e.name + "|" + e.year);
        const keyed = (list) => {
          const byKey = {};
          list.forEach((e) => {
            (byKey[keyOf(e)] ||= []).push({ date: e.date, ...(e.rating != null ? { rating: e.rating } : {}), ...(e.rewatch ? { rewatch: true } : {}) });
          });
          return byKey;
        };
        if (fresh.length) D.importDiary(keyed(fresh));
        const brought = [...new Set([...fresh.map((e) => keyOf(e) + "@" + e.date), ...(st.brought || [])])].slice(0, 400);
        if (entries.length) D.reconcileDiary(keyed(entries));
        const reviewed = entries.filter((e) => e.review);
        if (reviewed.length) D.importReviews(reviewed.map((e) => ({
          id: "rss:" + e.id, key: keyOf(e), date: e.date, text: e.review, status: "posted",
          ...(e.rating != null ? { rating: e.rating } : {}), ...(e.rewatch ? { rewatch: true } : {}), ...(e.spoiler ? { spoiler: true } : {}), ...(e.url ? { url: e.url } : {}),
        })));
        const ids = [...new Set([...entries.map((e) => e.id), ...st.ids])].slice(0, 400);
        store.set(LB_SEEN, JSON.stringify({ v: 2, at: Date.now(), ids, brought, last: fresh.length, lastAt: fresh.length ? Date.now() : st.lastAt || null }));
      } catch { /* offline or Letterboxd down: try again next time */ }
    };
    const t = setTimeout(check, 2500);
    const onVis = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", onVis); };
  }, []);
}
