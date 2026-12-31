// The bar that comes up in the laptop's list once films are ticked: change them all at once, and take each change back.
import { useState, useEffect, useRef } from "react";
import { DIGITAL_QUALITIES } from "../data/film.js";
import { FORMATS } from "../data/copies.js";
import { bulkPatches, hasIt } from "../data/bulk.js";
import { filmsWord } from "../lib.js";
import { Icon, I } from "../components/Icon.jsx";

const say = (kind, name, n, off, left) => (LEFT_ALONE[kind]
  ? `${name} on ${filmsWord(n)}.` + (left ? ` ${left} already had a ${kind}, so I left ${left === 1 ? "it" : "them"} alone.` : "")
  : kind === "digital" ? `Digital: ${name} on ${filmsWord(n)}.` : `${name} ${off ? "off" : "on"} ${filmsWord(n)}.`);
const LEFT_ALONE = { format: true, label: true };

// `films`: the ticked ones. `onEdit(patches)` saves and returns what undoes it.
export function BulkBar({ films, hidden, labels, tags, feels, seasons, onEdit, onClear }) {
  const [menu, setMenu] = useState(null);
  const [note, setNote] = useState("");
  const [undos, setUndos] = useState([]);
  const bar = useRef(null);
  useEffect(() => {
    if (!menu) return;
    const key = (e) => { if (e.key === "Escape") { e.preventDefault(); setMenu(null); } }, out = (e) => { if (!bar.current?.contains(e.target)) setMenu(null); };
    window.addEventListener("keydown", key, true); window.addEventListener("pointerdown", out);
    return () => { window.removeEventListener("keydown", key, true); window.removeEventListener("pointerdown", out); };
  }, [menu]);
  useEffect(() => { if (!films.length) setMenu(null); }, [films.length]);
  if (!films.length && !undos.length) return null;
  const pairs = (list) => list.map((x) => [x, x]);
  const MENUS = [["format", "Format", pairs(FORMATS.filter((x) => !/^Digital/.test(x)))], ["label", "Label", pairs(labels)], ["digital", "Digital", [[null, "None"], ...pairs(DIGITAL_QUALITIES)]],
    ["tag", "Tag", tags], ["feel", "Feel", feels], ["season", "Season", seasons]];
  const edit = (kind, value, name) => {
    const { patches, off } = bulkPatches(films, kind, value), n = Object.keys(patches).length;
    if (n) { const undo = onEdit(patches); setUndos((u) => [...u, undo]); }
    setNote(n ? say(kind, name, n, off, films.length - n) : LEFT_ALONE[kind] ? `They all have a ${kind} already. Change one on its own page.` : "They all had that already.");
    setMenu(null);
  };
  const undo = () => { undos.at(-1)(); setUndos(undos.slice(0, -1)); setNote("Undone."); };
  const close = () => { if (films.length) onClear(); else { setUndos([]); setNote(""); } };
  const open = MENUS.find(([k]) => k === menu);
  return (
    <div className="bulk" role="region" aria-label="Edit the selected films" ref={bar}>
      {open && (
        <div className="bulk-menu" role="group" aria-label={open[1]}>
          {open[2].map(([v, l]) => { const on = films.every((f) => hasIt(f, menu, v)); return <button key={v ?? "none"} className={"chip" + (on ? " on" : "")} aria-pressed={on} onClick={() => edit(menu, v, l)}>{l}</button>; })}
          {LEFT_ALONE[menu] && <p className="muted">{`Fills in copies with no ${menu} yet. The rest stay as they are.`}</p>}
        </div>
      )}
      <div className="bulk-row">
        {films.length > 0 && <strong className="tnum">{films.length} selected{hidden > 0 && <span className="muted"> · {hidden} not in view</span>}</strong>}
        {films.length > 0 && MENUS.map(([k, l]) => <button key={k} className={"chip" + (menu === k ? " on" : "")} aria-expanded={menu === k} onClick={() => setMenu(menu === k ? null : k)}>{l}</button>)}
        <button className="icon-btn" onClick={close} aria-label={films.length ? "Clear the selection" : "Close"}><Icon d={I.close} size={16} sw={2.4} /></button>
      </div>
      {note && <div className="bulk-note" role="status"><span>{note}</span>{undos.length > 0 && <button className="link" onClick={undo}>Undo</button>}</div>}
    </div>
  );
}
