// The Library's list in the wide layout: a table, sorted from its headings.
import { memo, useRef } from "react";
import { useEvent } from "../hooks.js";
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
const Row = memo(({ f, id, fade, on, onPick, onOpen }) => (
  <div className={"film-pick" + (on ? " on" : "")}>
    <input type="checkbox" checked={on} onChange={(e) => onPick(f.key, e.nativeEvent.shiftKey)} aria-label={"Select " + f.name} />
    <button className={"film-line" + (fade == null ? "" : " seen")} style={fade == null ? undefined : { "--fade": Math.max(0.35, fade) }} id={id} data-key={f.key}
      onPointerDown={() => preloadFilm(f)} onClick={(e) => onOpen(f, e)}>
      <Poster path={f.posterPath} title={f.name} size="w92" className="thumb" />
      {COLUMNS.map(([k, , , show]) => <span key={k} className={"c-" + k}>{show(f) || "–"}</span>)}
    </button>
  </div>
));
// `picked`: the keys ticked (a Set). Shift takes in everything between the last box you ticked and this one; the top box is every film listed.
export function FilmTable({ list, picked, onPicked, sections, split, sort, onSort, seen, onOpen }) {
  const last = useRef(null);
  const onPick = useEvent((key, range) => {
    const next = new Set(picked), on = !picked.has(key), at = list.findIndex((f) => f.key === key), from = range ? list.findIndex((f) => f.key === last.current) : -1;
    const run = from < 0 ? [key] : list.slice(Math.min(at, from), Math.max(at, from) + 1).map((f) => f.key);
    run.forEach((k) => (on ? next.add(k) : next.delete(k)));
    last.current = key;
    onPicked(next);
  });
  const n = picked.size ? list.filter((f) => picked.has(f.key)).length : 0, all = n === list.length;
  const pickAll = () => { const next = new Set(picked); list.forEach((f) => (all ? next.delete(f.key) : next.add(f.key))); onPicked(next); };
  return (
    <div className="film-table tnum">
      <div className="film-pick heads">
        <input type="checkbox" checked={all} ref={(el) => { if (el) el.indeterminate = n > 0 && !all; }} onChange={pickAll} aria-label={all ? "Select none" : "Select every film listed"} />
        <div className="film-line heads">
          <span />
          {COLUMNS.map(([k, label, sorts]) => {
            const at = sorts.findIndex(([s]) => s === sort);
            return sorts.length
              ? <button key={k} className={"c-" + k + (at >= 0 ? " on" : "")} aria-label={"Sort by " + label.toLowerCase()} onClick={() => onSort(sorts[(at + 1) % sorts.length][0])}>{label}{at >= 0 && <Icon d={sorts[at][1] === "up" ? I.up : I.arrow} size={12} sw={2.6} />}</button>
              : <span key={k} className={"c-" + k}>{label}</span>;
          })}
        </div>
      </div>
      {sections.flatMap((g) => g.films.map((f, i) => <Row key={f.key} f={f} id={split && i === 0 ? "L-" + g.id : undefined} fade={seen ? seen(f) : null} on={picked.has(f.key)} onPick={onPick} onOpen={onOpen} />))}
    </div>
  );
}
