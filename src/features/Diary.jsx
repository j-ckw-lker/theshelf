// Diary: every watch by month, from Letterboxd and logged here.
import { useState, useMemo } from "react";
import { thisYear, stars } from "../lib.js";
import { preloadFilm } from "../services/images.js";
import { useWatchArt } from "../services/art.js";
import { usePref } from "../data/prefs.js";
import { Icon, I } from "../components/Icon.jsx";
import { Poster } from "../components/Poster.jsx";
import { allWatches, MONTHS, DOW } from "../data/watches.js";

export function Diary({ films, watchLog, onOpen }) {
  const entries = useMemo(() => allWatches(films, watchLog), [films, watchLog]);
  const years = useMemo(() => [...new Set(entries.map((e) => e.date.slice(0, 4)))], [entries]);
  const [year, setYear] = useState(() => years[0] || String(thisYear()));
  const [view, setView] = usePref("shelf-diaryview", "list");
  const shown = useMemo(() => entries.filter((e) => e.date.startsWith(year)), [entries, year]);
  const art = useWatchArt(shown);   // posters for films that aren't on the shelf
  const artFor = (e) => art[e.title + "|" + e.year];
  const r = shown.filter((e) => e.rating != null);
  const avg = r.length ? r.reduce((n, e) => n + e.rating, 0) / r.length : null;
  const months = [];
  shown.forEach((e) => { const m = e.date.slice(0, 7); const g = months[months.length - 1]; if (g && g.m === m) g.list.push(e); else months.push({ m, list: [e] }); });
  const day = (d) => new Date(d + "T12:00:00");
  return (
    <div className="page diary">
      <div className="page-head">
        <h1>Diary</h1>
        <label className="chip chip-x diary-year">
          {year}<Icon d={I.down} size={11} sw={2.8} />
          <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Year">
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>
      <div className="lib-bar">
        <span className="lib-count tnum muted">{shown.length} {shown.length === 1 ? "watch" : "watches"}{avg != null ? ` · ${avg.toFixed(1)}★ average` : ""}</span>
        <div className="seg diary-seg" role="group" aria-label="View">
          <button className={view === "list" ? "on" : ""} aria-pressed={view === "list"} onClick={() => setView("list")}>List</button>
          <button className={view === "grid" ? "on" : ""} aria-pressed={view === "grid"} onClick={() => setView("grid")}>Posters</button>
        </div>
      </div>
      {shown.length === 0 && <div className="empty">Nothing logged in {year}.</div>}
      <div className="diary-months">
        {months.map(({ m, list }) => (
          <section key={m}>
            <div className="letter diary-month">{MONTHS[+m.slice(5) - 1]} {m.slice(0, 4)}</div>
            {view === "list" ? list.map((e) => {
              const Tag = e.film ? "button" : "div";
              return (
                <Tag key={e.id} className={"diary-row" + (e.film ? "" : " unowned")} {...(e.film ? { "data-key": e.film.key, onClick: () => onOpen(e.film), onPointerDown: () => preloadFilm(e.film) } : {})}>
                  <span className="diary-day"><b className="tnum">{+e.date.slice(8)}</b><i>{DOW[day(e.date).getDay()]}</i></span>
                  {e.film ? <Poster path={e.film.posterPath} title={e.title} size="w92" className="thumb" /> : artFor(e) ? <Poster path={artFor(e)} title={e.title} size="w92" className="thumb" /> : <span className="thumb poster-empty" aria-hidden="true" />}
                  <span className="body">
                    <span className="title">{e.title} <span className="muted tnum">{e.year}</span>{e.rewatch && <span className="muted" aria-label="rewatch" title="Rewatch"> ↻</span>}</span>
                    <span className="meta"><span className="who">{e.film ? e.dir : "Not on your shelf"}</span>{e.rating != null && <span className="accent stars-sm rating" style={{ marginLeft: "auto" }}>{stars(e.rating)}</span>}</span>
                  </span>
                </Tag>
              );
            }) : (
              <div className="wall diary-wall" style={{ "--cols": 4 }}>
                {list.map((e) => e.film ? (
                  <button key={e.id} data-key={e.film.key} onClick={() => onOpen(e.film)} onPointerDown={() => preloadFilm(e.film)} aria-label={`${e.title}, ${e.date}`}>
                    <Poster path={e.film.posterPath} title={e.title} size="w185" />
                    <span className="diary-badge tnum">{+e.date.slice(8)}</span>
                  </button>
                ) : (
                  <div key={e.id} className={artFor(e) ? "diary-tile-art" : "diary-tile-unowned"} aria-label={`${e.title}, ${e.date}, not on your shelf`}>
                    {artFor(e) ? <Poster path={artFor(e)} title={e.title} size="w185" /> : <span>{e.title}</span>}
                    <span className="diary-badge tnum">{+e.date.slice(8)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
