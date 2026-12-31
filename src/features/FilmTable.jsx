// The Library's list in the wide layout: a table, sorted from its headings.
import { memo } from "react";
import { stars, fmtDate, runtimeLabel, peopleLabel } from "../lib.js";
import { preloadFilm } from "../services/images.js";
import { Poster } from "../components/Poster.jsx";
import { Icon, I } from "../components/Icon.jsx";

const formatsOf = (f) => [...new Set(f.copies.map((c) => c.format).filter(Boolean)), ...(f.digital ? ["Digital"] : [])].join(", ");
// Column: class, heading, the sorts it steps through (the Library's own, up = lowest first), and what it shows.
const COLUMNS = [
  ["title", "Title", [["az", "up"]], (f) => f.name],
  ["year", "Year", [["newest", "down"], ["oldest", "up"]], (f) => f.year],
  ["who", "Director", [], (f) => peopleLabel(f.directors)],
  ["len", "Length", [["long", "down"]], (f) => runtimeLabel(f.runtime)],
  ["fmts", "Format", [], formatsOf],
  ["rated", "Rating", [["rating", "down"]], (f) => (f.rating == null ? "" : stars(f.rating))],
  ["seen", "Last watched", [["watched", "down"], ["overdue", "up"]], (f) => (f.lastWatched ? fmtDate(f.lastWatched) : "Never logged")],
];
const Row = memo(({ f, id, fade, onOpen }) => (
  <button className={"film-line" + (fade == null ? "" : " seen")} style={fade == null ? undefined : { "--fade": Math.max(0.35, fade) }} id={id} data-key={f.key}
    onPointerDown={() => preloadFilm(f)} onClick={(e) => onOpen(f, e)}>
    <Poster path={f.posterPath} title={f.name} size="w92" className="thumb" />
    {COLUMNS.map(([k, , , show]) => <span key={k} className={"c-" + k}>{show(f) || "–"}</span>)}
  </button>
));
export function FilmTable({ sections, split, sort, onSort, seen, onOpen }) {
  return (
    <div className="film-table tnum">
      <div className="film-line heads">
        <span />
        {COLUMNS.map(([k, label, sorts]) => {
          const at = sorts.findIndex(([s]) => s === sort);
          return sorts.length
            ? <button key={k} className={"c-" + k + (at >= 0 ? " on" : "")} aria-label={"Sort by " + label.toLowerCase()} onClick={() => onSort(sorts[(at + 1) % sorts.length][0])}>{label}{at >= 0 && <Icon d={sorts[at][1] === "up" ? I.up : I.arrow} size={12} sw={2.6} />}</button>
            : <span key={k} className={"c-" + k}>{label}</span>;
        })}
      </div>
      {sections.flatMap((g) => g.films.map((f, i) => <Row key={f.key} f={f} id={split && i === 0 ? "L-" + g.id : undefined} fade={seen ? seen(f) : null} onOpen={onOpen} />))}
    </div>
  );
}
