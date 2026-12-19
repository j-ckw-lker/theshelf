// Per-film TMDB extras that aren't in the bundled data: synopsis, trailer, director filmography.
import { readJSON, store, tmdb, todayISO } from "../lib.js";
import { useState, useEffect } from "react";

// ─── DIRECTOR ───────────────────────────────────────────────────────────
// Photo, dates and a short bio from TMDB (looked up once per person, then kept on the device),
// plus what your own shelf says about them.
export const peopleCache = readJSON("shelf-people", {});
export const PEOPLE_V = 2;
// bump to refetch cached people (v2 added their filmography)
export function useDirector(film) {
  const name = film.directors[0];
  const [info, setInfo] = useState(() => peopleCache[name] || null);
  useEffect(() => {
    setInfo(peopleCache[name] || null);
    if (peopleCache[name]?.v === PEOPLE_V || !film.tmdb || film.tmdbType === "tv") return;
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
export const TRAILER_KEY = "shelf-trailers-2";
// v2: re-picked with the trailer-over-sizzle rule
export const trailerCache = readJSON(TRAILER_KEY, {});
export const trailerAsks = new Map();
export function pickTrailer(videos = []) {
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
// TMDB's overview for a film, fetched when its page opens and kept on this device. A synopsis you write
// yourself (film.synopsis, stored with the film's other edits) wins over TMDB's; clear it to go back.
// TMDB's blurbs are sometimes blank or marketing sludge, which is what the edit button is for.
export const overviewCache = readJSON("shelf-overviews", {});
export const OVERVIEW_RETRY = 30 * 864e5;
// a blank overview gets another look after a month; real ones stay
export const overviewState = { inflight: new Map(), subs: new Set(), saveT: null };
export const overviewFresh = (id) => { const c = overviewCache[id]; return c && (c.t || Date.now() - c.at < OVERVIEW_RETRY) ? c : null; };
export function fetchOverview(tmdbId) {
  const id = String(tmdbId || "");
  if (!/^\d+$/.test(id)) return Promise.resolve(null);
  const hit = overviewFresh(id);
  if (hit) return Promise.resolve(hit);
  if (overviewState.inflight.has(id)) return overviewState.inflight.get(id);
  const p = tmdb(`/movie/${id}`, { language: "en-US" }).then((d) => {
    overviewCache[id] = { t: (d.overview || "").trim(), at: Date.now() };
    clearTimeout(overviewState.saveT);
    overviewState.saveT = setTimeout(() => store.set("shelf-overviews", JSON.stringify(overviewCache)), 400);
    return overviewCache[id];
  }).catch(() => null).finally(() => {
    // Tell readers on failure too, or a synopsis that never arrives stays on "Loading…".
    overviewState.inflight.delete(id);
    overviewState.subs.forEach((f) => f());
  });
  overviewState.inflight.set(id, p);
  return p;
}
