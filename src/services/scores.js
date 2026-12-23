// Critic scores from /api/omdb, cached a month per film and shared live between every reader.
import { readJSON, store } from "../lib.js";
import { useState, useEffect } from "react";

// Hidden tabs stay built but skip re-rendering unless their own inputs change.
// ─── CRITIC SCORES ──────────────────────────────────────────────────────
// IMDb, Rotten Tomatoes and Metascore from OMDb, through api/omdb.js. Until OMDB_API_KEY is set in
// Vercel the function answers 503 and every score in the app stays hidden. Cached here for a month.
const scoreCache = readJSON("shelf-scores", {});
const SCORE_TTL = 30 * 864e5;
const scoreState = { off: false, subs: new Set(), inflight: new Map(), saveT: null };
const scoreNotify = () => scoreState.subs.forEach((f) => f());
const scoreSave = () => {
  clearTimeout(scoreState.saveT);
  scoreState.saveT = setTimeout(() => store.set("shelf-scores", JSON.stringify(scoreCache)), 400);
};
export const scoreFresh = (id) => { const c = scoreCache[id]; return c && Date.now() - c.at < SCORE_TTL ? c : null; };
function fetchScore(tmdbId) {
  const id = String(tmdbId || "");
  if (!/^\d+$/.test(id) || scoreState.off) return Promise.resolve(null);
  const hit = scoreFresh(id);
  if (hit) return Promise.resolve(hit);
  if (scoreState.inflight.has(id)) return scoreState.inflight.get(id);
  const p = fetch("/api/omdb?tmdb=" + id).then(async (r) => {
    // No key yet (503), or no such function (a local build serving the app shell instead): hide scores.
    if (r.status === 503 || r.status === 404 || !(r.headers.get("content-type") || "").includes("json")) {
      if (!scoreState.off) { scoreState.off = true; scoreNotify(); }
      return null;
    }
    if (!r.ok) return null; // daily limit or a hiccup: try again another time
    const j = await r.json();
    scoreCache[id] = { ...j, at: Date.now() };
    scoreSave(); scoreNotify();
    return scoreCache[id];
  }).catch(() => null).finally(() => scoreState.inflight.delete(id));
  scoreState.inflight.set(id, p);
  return p;
}
// Many at once, a few at a time. Stops early if scores turn out to be off.
export async function fetchScores(ids, onProgress) {
  const todo = [...new Set(ids.map(String))].filter((id) => /^\d+$/.test(id) && !scoreFresh(id));
  let done = 0;
  const worker = async () => {
    while (todo.length && !scoreState.off) { await fetchScore(todo.shift()); done++; onProgress?.(done); }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return done;
}
export function useScores() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    scoreState.subs.add(f);
    return () => scoreState.subs.delete(f);
  }, []);
  return scoreState.off ? null : scoreCache;
}
// One film's scores: null when there are none, undefined while they're still being asked for.
export function useScore(tmdbId) {
  const all = useScores();
  const [asked, setAsked] = useState(null);
  useEffect(() => {
    if (!tmdbId) return;
    let live = true;
    fetchScore(tmdbId).then(() => { if (live) setAsked(tmdbId); });
    return () => { live = false; };
  }, [tmdbId]);
  const s = all && all[String(tmdbId)];
  if (s) return s.found ? s : null;
  return all && tmdbId && asked !== tmdbId ? undefined : null;
}
export const scoreBits = (s) => [
  s.imdb != null && ["IMDb", s.imdb.toFixed(1)],
  s.rt != null && ["RT", s.rt + "%"],
  s.meta != null && ["Metascore", String(s.meta)],
].filter(Boolean);
// One critics number for comparisons: Metascore when there is one, else RT, else IMDb ×10.
export const criticOf = (s) => (!s || !s.found ? null : s.meta != null ? { v: s.meta, src: "Metascore" } : s.rt != null ? { v: s.rt, src: "RT" } : s.imdb != null ? { v: Math.round(s.imdb * 10), src: "IMDb" } : null);
