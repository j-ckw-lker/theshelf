// TMDB movie search as you type, and its result row: Add a film, fixing a film's match, swapping a challenge film.
import { useState, useEffect, useRef } from "react";
import { tmdb } from "../services/tmdb.js";
import { Poster } from "./Poster.jsx";

// Searches 300ms after typing stops, top 8 results. `on` false (or under 2 characters) clears the list.
// onResults runs with each fresh list (Add uses it to auto-pick a scanned title).
export function useMovieSearch(q, on = true, onResults) {
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const then = useRef(onResults); then.current = onResults;
  useEffect(() => {
    if (!on || q.trim().length < 2) { setResults(null); return; }
    let dead = false;
    const t = setTimeout(() => {
      tmdb("/search/movie", { query: q.trim() })
        .then((r) => { if (dead) return; const list = (r.results || []).slice(0, 8); setResults(list); setError(""); then.current?.(list); })
        .catch((e) => !dead && setError(e.message));
    }, 300);
    return () => { dead = true; clearTimeout(t); };
  }, [q, on]);
  return { results, error };
}

export const yearOf = (r) => (r.release_date || "").slice(0, 4);

export const MovieResult = ({ r, note, disabled, onClick }) => (
  <button className="result" disabled={disabled} onClick={onClick}>
    <Poster path={r.poster_path} title={r.title} size="w92" />
    <div style={{ minWidth: 0 }}>
      <div className="t">{r.title}</div>
      <div className="s">{yearOf(r) || "Year unknown"}{note ? " · " + note : ""}</div>
    </div>
  </button>
);
