// Feels, seasons, tags & labels: the editors under You.
import { useState } from "react";
import { Icon, I } from "../components/Icon.jsx";
import { Poster } from "../components/Poster.jsx";
import { toggleThemeOf, toggleSeasonOf } from "./Film.jsx";
import { FEELS, TAGS } from "../data/shelves.js";
import { SEASONS } from "../data/seasons.js";
import { textMatch } from "../lib.js";
import { KNOWN_LABELS } from "../data/copies.js";
import { usePref } from "../data/prefs.js";

// Feels and seasons work the same way (built-ins you can rename or hide, your own on top), so one pair of screens serves both.
const KINDS = {
  feel: {
    title: "Feels", built: FEELS, of: (f) => f.themes, toggle: toggleThemeOf, pick: "feelpick", hiddenFrom: "filters, Home and film pages",
    data: (D) => ({ cfg: D.feelPrefs, add: D.addFeel, rename: D.renameFeel, hide: D.hideFeel, restore: D.restoreFeel, remove: D.removeFeel }),
  },
  season: {
    title: "Seasons", built: SEASONS, of: (f) => f.seasons || [], toggle: toggleSeasonOf, pick: "seasonpick", hiddenFrom: "filters and film pages",
    data: (D) => ({ cfg: D.seasonPrefs, add: D.addSeason, rename: D.renameSeason, hide: D.hideSeason, restore: D.restoreSeason, remove: D.removeSeason }),
  },
};
const clean = (s) => (s || "").trim().replace(/\s+/g, " ");
const Count = ({ n }) => <span className="muted tnum">· {n}</span>;
const RemoveButton = ({ onClick, label }) => <button style={{ fontSize: 15, color: "var(--danger)", marginLeft: 2 }} onClick={onClick} aria-label={"Remove " + label}>Remove</button>;
// Rename and Remove stay out of sight until Edit. Done, or Rename on another row, also saves a name still being typed.
function useEditing(onRename) {
  const [editing, setEditing] = useState(false);
  const [renaming, setRenaming] = useState(null);   // { id, to }
  const save = () => { const to = renaming && clean(renaming.to); if (to) onRename(renaming.id, to); setRenaming(null); };
  const button = <button className="link" onClick={() => { save(); setEditing(!editing); }}>{editing ? "Done" : "Edit"}</button>;
  return { editing, renaming, setRenaming, save, button };
}
// One row while editing: its name with Rename (when it can be) and Remove, or the name being typed.
function EditRow({ id, label, n, edit, canRename = true, onRemove }) {
  const { renaming, setRenaming, save } = edit;
  if (renaming && renaming.id === id) return (
    <form className="pref-cell" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <input className="field grow" style={{ height: 34, fontSize: 15 }} value={renaming.to} onChange={(e) => setRenaming({ id, to: e.target.value })} aria-label={"Rename " + label} autoFocus maxLength={32} />
      <button className="link" type="submit">Save</button>
    </form>
  );
  return (
    <div className="pref-cell">
      <span className="grow">{label} <Count n={n} /></span>
      {canRename && <button className="link" onClick={() => { save(); setRenaming({ id, to: label }); }} aria-label={"Rename " + label}>Rename</button>}
      <RemoveButton onClick={onRemove} label={label} />
    </div>
  );
}
// Built-ins that were removed, each with a way back.
const RemovedList = ({ items, onRestore }) => items.length > 0 && (
  <>
    <div className="section-label caps pref-sec" style={{ marginTop: 18 }}>Removed</div>
    <div className="you-group">
      {items.map(([id, label, n]) => (
        <div className="pref-cell" key={id}>
          <span className="grow muted">{label} <Count n={n} /></span>
          <button className="link" onClick={() => onRestore(id)}>Restore</button>
        </div>
      ))}
    </div>
  </>
);
// The name of a new feel, season or tag, at the top of "Your …".
function NewRow({ what, onAdd, onClose }) {
  const [name, setName] = useState("");
  const done = () => { const n = clean(name); if (n) onAdd(n); onClose(); };
  return (
    <form className="pref-cell" onSubmit={(e) => { e.preventDefault(); done(); }}>
      <input className="field" style={{ height: 36, fontSize: 16 }} value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={32}
        placeholder={what[0].toUpperCase() + what.slice(1) + " name"} aria-label={`New ${what} name`} onBlur={done} />
    </form>
  );
}
const Note = ({ children }) => <div className="pref-cell muted" style={{ fontSize: 15 }}>{children}</div>;

// Pick films: tick the films that belong to one feel or season. Same hand-correction as a film page's Edit themes.
export function GroupPick({ kind, id, name, films, D }) {
  const { of, toggle } = KINDS[kind];
  const [q, setQ] = useState("");
  const [view, setView] = useState("in");
  const inside = films.filter((f) => of(f).includes(id));
  const query = textMatch(q);
  const shown = (query || view === "all" ? films : inside)
    .filter((f) => !query || query(f.name) || f.year === q.trim())
    .slice().sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  return (
    <div className="page prefs">
      <div className="page-head"><h1>{name}</h1></div>
      <label className="search" style={{ margin: "0 0 10px" }}>
        <Icon d={I.search} size={16} sw={2.2} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a film to add or remove" aria-label="Find a film" />
      </label>
      {!query && (
        <div className="seg" style={{ marginBottom: 12 }}>
          <button className={view === "in" ? "on" : ""} onClick={() => setView("in")}>In this {kind} · {inside.length}</button>
          <button className={view === "all" ? "on" : ""} onClick={() => setView("all")}>All films · {films.length}</button>
        </div>
      )}
      <div className="you-group">
        {shown.length === 0 && <Note>{query ? "No film matches." : "Nothing here yet. Switch to All films and tick some."}</Note>}
        {shown.map((f) => {
          const on = of(f).includes(id);
          return (
            <button key={f.key} className="pref-cell" style={{ minHeight: 62 }} role="checkbox" aria-checked={on} onClick={() => toggle(f, id, D.updateFilm)}>
              <div style={{ width: 36, flexShrink: 0, padding: "9px 0" }}><Poster path={f.posterPath} title={f.name} size="w92" /></div>
              <span className="grow">{f.name} <span className="muted tnum">· {f.year}</span></span>
              <span className={"chip" + (on ? " on" : "")} style={{ pointerEvents: "none", minWidth: 40, textAlign: "center" }}>{on ? "✓" : "+"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
export function GroupsView({ kind, films, D, onPush }) {
  const { title, built, of, pick, hiddenFrom, data } = KINDS[kind];
  const { cfg, add, rename, hide, restore, remove } = data(D);
  const edit = useEditing(rename);
  const [adding, setAdding] = useState(false);
  const { hidden = [], names = {}, custom = [] } = cfg;
  const count = (id) => films.filter((f) => of(f).includes(id)).length;
  const builtins = built.map(([id, t]) => [id, names[id] || t, count(id)]);
  const row = (id, label, n, onRemove) => edit.editing
    ? <EditRow key={id} id={id} label={label} n={n} edit={edit} onRemove={onRemove} />
    : (
      <button className="pref-cell" key={id} onClick={() => onPush({ kind: pick, fid: id, label })} aria-label={"Pick films for " + label}>
        <span className="grow">{label}</span>
        <span className="muted tnum" style={{ fontSize: 15 }}>{n}</span>
        <Icon d={I.chev} size={14} sw={2.6} />
      </button>
    );
  return (
    <div className="page prefs">
      <div className="page-head"><h1>{title}</h1>{edit.button}</div>
      <section>
        <div className="section-label caps pref-sec">Built-in {kind}s</div>
        <div className="you-group">
          {builtins.filter(([id]) => !hidden.includes(id)).map(([id, label, n]) => row(id, label, n, () => hide(id)))}
          {hidden.length === built.length && <Note>All built-in {kind}s removed.</Note>}
        </div>
        <p className="foot pref-foot">Tap a {kind} to pick its films, or use Add {kind}s on a film's page. Removing one hides it from {hiddenFrom}. Films keep it quietly, so restoring brings everything back.</p>
        <RemovedList items={builtins.filter(([id]) => hidden.includes(id))} onRestore={restore} />
      </section>
      <section>
        <div className="dir-sub pref-sec"><span className="section-label caps">Your {kind}s</span><button className="link" onClick={() => setAdding(true)}>New {kind}</button></div>
        <div className="you-group">
          {adding && <NewRow what={kind} onAdd={add} onClose={() => setAdding(false)} />}
          {custom.length === 0 && !adding && <Note>None yet. Make one here or from any film's Add {kind}s.</Note>}
          {custom.map((c) => row(c.id, c.name, count(c.id), () => remove(c.id)))}
        </div>
        <p className="foot pref-foot">Removing one of yours takes it off every film.</p>
      </section>
    </div>
  );
}
export function TagsView({ films, D }) {
  const edit = useEditing((from, to) => { if (to !== from && !TAGS[to]) D.renameTag(from, to); });
  const [adding, setAdding] = useState(false);
  const count = (k) => films.filter((f) => f.rawTags.includes(k)).length;
  const [hiddenTagsPref, setHiddenTags] = usePref("shelf-hidden-tags", "");
  const hidden = hiddenTagsPref.split(",").filter(Boolean);
  const typed = D.labels.filter((l) => !KNOWN_LABELS.includes(l));
  const builtins = Object.entries(TAGS).map(([k, l]) => [k, l, count(k)]);
  const row = (id, label, n, onRemove, canRename) => edit.editing
    ? <EditRow key={id} id={id} label={label} n={n} edit={edit} canRename={canRename} onRemove={onRemove} />
    : <div className="pref-cell" key={id}><span className="grow">{label}</span><span className="muted tnum" style={{ fontSize: 15 }}>{n}</span></div>;
  return (
    <div className="page prefs">
      <div className="page-head"><h1>Tags &amp; labels</h1>{edit.button}</div>
      <section>
        <div className="section-label caps pref-sec">Built-in tags</div>
        <div className="you-group">
          {builtins.filter(([k]) => !hidden.includes(k)).map(([k, l, n]) => row(k, l, n, () => setHiddenTags([...hidden, k].join(",")), false))}
          {hidden.length === builtins.length && <Note>All built-in tags removed.</Note>}
        </div>
        <p className="foot pref-foot">Removing one hides it everywhere: on films, in filters and its Home shelf{hidden.includes("sell") ? "" : ", and for Sell, the Hide films tagged Sell switch"}. Films keep it quietly, so restoring brings everything back.</p>
        <RemovedList items={builtins.filter(([k]) => hidden.includes(k))} onRestore={(k) => setHiddenTags(hidden.filter((x) => x !== k).join(","))} />
      </section>
      <section>
        <div className="dir-sub pref-sec"><span className="section-label caps">Your tags</span><button className="link" onClick={() => setAdding(true)}>New tag</button></div>
        <div className="you-group">
          {adding && <NewRow what="tag" onAdd={(t) => { if (!TAGS[t]) D.addTag(t); }} onClose={() => setAdding(false)} />}
          {D.customTags.length === 0 && !adding && <Note>None yet. Make one here or from any film's Tags.</Note>}
          {D.customTags.map((t) => row(t, t, count(t), () => D.removeTag(t), true))}
        </div>
        <p className="foot pref-foot">Removing a tag takes it off every film.</p>
      </section>
      <section>
        <div className="section-label caps pref-sec">Labels you've typed</div>
        <div className="you-group">
          {typed.length === 0 && <Note>No custom labels. Add one from any copy's label chips.</Note>}
          {typed.map((l) => row("label:" + l, l, films.filter((f) => f.copies.some((c) => c.label === l)).length, () => D.removeLabel(l), false))}
        </div>
        <p className="foot pref-foot">Removing a label takes it off the chip list. Copies already using it keep it.</p>
      </section>
      <section>
        <div className="section-label caps pref-sec">Built-in labels</div>
        <div className="tag-row">{KNOWN_LABELS.map((l) => <span key={l} className="chip">{l}</span>)}</div>
        <p className="foot pref-foot">Always offered when you add a copy. Your most-used labels float to the front.</p>
      </section>
    </div>
  );
}
