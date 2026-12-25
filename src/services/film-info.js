// Per-film TMDB extras that aren't in the bundled data: synopsis, trailer, director filmography.
import { readJSON, store, todayISO } from "../lib.js";
import { tmdb, movieId } from "./tmdb.js";
import { useState, useEffect } from "react";

// ─── DIRECTOR ───────────────────────────────────────────────────────────
// Photo, dates and a short bio from TMDB (looked up once per person, then kept on the device),
// plus what your own shelf says about them.
export const peopleCache = readJSON("shelf-people", {});
const PEOPLE_V = 2;   // bump to refetch cached people (v2 added their filmography)
export function useDirector(film) {
  const name = film.directors[0];
  const [info, setInfo] = useState(() => peopleCache[name] || null);
  useEffect(() => {
    setInfo(peopleCache[name] || null);
    if (peopleCache[name]?.v === PEOPLE_V || !movieId(film)) return;
    let dead = false;
    (async () => {
      try {
        const m = await tmdb(`/movie/${film.tmdb}`, { append_to_response: "credits" });
        const crew = (m.credits?.crew || []).find((c) => c.job === "Director" && c.name === name) || (m.credits?.crew || []).find((c) => c.job === "Director");
        if (!crew) return;
        const p = await tmdb(`/person/${crew.id}`, { append_to_response: "movie_credits" });
        // Everything they directed that's actually out, skipping the obscure shorts and student films.
        const today = todayISO(), ids = new Set();
        const films = (p.movie_credits?.crew || [])
          .filter((c) => c.job === "Director" && c.release_date && c.release_date <= today && (c.vote_count || 0) >= 20 && !ids.has(c.id) && ids.add(c.id))
          .map((c) => ({ id: c.id, title: c.title, year: c.release_date.slice(0, 4), poster: c.poster_path || null }));
        const out = { v: PEOPLE_V, id: crew.id, photo: p.profile_path || crew.profile_path || null, born: p.birthday || null, died: p.deathday || null, place: p.place_of_birth || null, bio: (p.biography || "").trim(), films };
        peopleCache[name] = out;
        store.set("shelf-people", JSON.stringify(peopleCache));
        if (!dead) setInfo(out);
      } catch {}
    })();
    return () => { dead = true; };
  }, [name, film.tmdb]);
  return info;
}
// Trailer: TMDB's video list, best official YouTube trailer first (English before other languages, newest first).
// Looked up once per film and kept, including "none", so a film with no trailer doesn't ask again.
const TRAILER_KEY = "shelf-trailers-2";   // v2: re-picked with the trailer-over-sizzle rule
const trailerCache = readJSON(TRAILER_KEY, {});
const trailerAsks = new Map();
function pickTrailer(videos = []) {
  const yt = videos.filter((v) => v.site === "YouTube" && v.key && (v.type === "Trailer" || v.type === "Teaser"));
  // An actual "Trailer" (by type and by name) beats sizzle reels and teasers; the original release trailer beats re-release ones.
  const score = (v) => (v.type === "Trailer" ? 4 : 0) + (/trailer/i.test(v.name || "") ? 2 : 0) + (/original|theatrical/i.test(v.name || "") ? 1 : 0)
    + (v.official ? 2 : 0) + (v.iso_639_1 === "en" ? 1 : 0) - (/sizzle|recap|featurette|re-?release|anniversary/i.test(v.name || "") ? 3 : 0);
  yt.sort((a, b) => score(b) - score(a) || String(b.published_at || "").localeCompare(String(a.published_at || "")));
  return yt[0]?.key || "";
}
export function useTrailer(tmdbId) {
  const id = String(tmdbId || "");
  const [key, setKey] = useState(() => trailerCache[id]);
  useEffect(() => {
    setKey(trailerCache[id]);
    if (!id || trailerCache[id] != null) return;
    let live = true;
    if (!trailerAsks.has(id)) trailerAsks.set(id, tmdb(`/movie/${id}/videos`).then((d) => {
      trailerCache[id] = pickTrailer(d.results);
      store.set(TRAILER_KEY, JSON.stringify(trailerCache));
      return trailerCache[id];
    }).catch(() => { trailerAsks.delete(id); return ""; }));
    trailerAsks.get(id).then((k) => { if (live) setKey(k); });
    return () => { live = false; };
  }, [id]);
  return key || "";
}
// ─── SYNOPSES ───────────────────────────────────────────────────────────
// TMDB's overview for a film. The bundled collection's come with the app (bundled/overviews.json, loaded once the app is idle), so a page
// has its synopsis from the start; any other film's is fetched when its page opens and kept on this device. A synopsis you write
// yourself (film.synopsis, stored with the film's other edits) wins over TMDB's; clear it to go back.
// TMDB's blurbs are sometimes blank or marketing sludge, which is what the edit button is for.
const overviewCache = readJSON("shelf-overviews", {});
const OVERVIEW_RETRY = 30 * 864e5;   // a blank overview gets another look after a month; real ones stay
const overviewState = { inflight: new Map(), saveT: null };
const overviewId = (film) => (movieId(film) ? String(film.tmdb) : film.tmdb ? "tv/" + film.tmdb : "");
const overviewFresh = (film) => { const id = overviewId(film); const c = overviewCache[id]; return c && (c.t || Date.now() - c.at < OVERVIEW_RETRY) ? c : null; };
let bundled = null, bundledLoad = null;
export const loadOverviews = () => (bundledLoad ||= import("../data/bundled/overviews.json").then((m) => { bundled = m.default; }, () => { bundledLoad = null; }));
const overviewOf = (film) => overviewFresh(film)?.t || bundled?.[overviewId(film)];
async function fetchOverview(film) {
  const id = overviewId(film);
  if (!id || overviewFresh(film)) return;
  await loadOverviews();
  if (bundled?.[id]) return;
  if (overviewState.inflight.has(id)) return overviewState.inflight.get(id);
  const p = tmdb(id.startsWith("tv/") ? "/" + id : "/movie/" + id, { language: "en-US" }).then((d) => {
    overviewCache[id] = { t: (d.overview || "").trim(), at: Date.now() };
    clearTimeout(overviewState.saveT);
    overviewState.saveT = setTimeout(() => store.set("shelf-overviews", JSON.stringify(overviewCache)), 400);
  }).catch(() => {}).finally(() => overviewState.inflight.delete(id));
  overviewState.inflight.set(id, p);
  return p;
}
// TMDB's synopsis for a film: "" when there's none, null while it's still being asked for.
export function useOverview(film) {
  const id = overviewId(film);
  const [asked, setAsked] = useState(null);
  useEffect(() => {
    let live = true;
    fetchOverview(film).then(() => { if (live) setAsked(id); });   // it answers on failure too
    return () => { live = false; };
  }, [id]);
  return overviewOf(film) ?? (id && asked !== id && !overviewFresh(film) ? null : "");
}
