// Cult of Personality 2027 (You → Cult of Personality 2027): 53 slots, one film per person, crossed off in any order.
// Slot data and storage rules live in data/challenge.js; this is the list, its filters and the slot sheet.
import { useMemo, useState, useEffect } from "react";
import { todayISO, fmtDate, stars } from "../lib.js";
import { COP_TAG, COP_NAME, COP_LIST, COP_CREDITS, copSlots, groupByCredit } from "../data/challenge.js";
import { usePref } from "../data/prefs.js";
import { Icon, I } from "../components/Icon.jsx";
import { Poster } from "../components/Poster.jsx";
import { Sheet } from "../components/Sheet.jsx";
import { StarPicker } from "../components/controls.jsx";
import { useMovieSearch, MovieResult, yearOf } from "../components/MovieSearch.jsx";
import { PosterPicker } from "./Film.jsx";

const SEGS = [["all", "All"], ["todo", "To watch"], ["done", "Watched"]];

export function ChallengePage({ cop, films, onUpdate, onOpen }) {
  const slots = useMemo(() => copSlots(cop), [cop]);
  const owned = useMemo(() => new Map(films.filter((f) => f.tmdb).map((f) => [Number(f.tmdb), f])), [films]);
  const [seg, setSeg] = useState("all");
  const [grouped, setGrouped] = usePref("shelf-cop-group", "");
  const [editing, setEditing] = useState(null);
  const done = slots.filter((s) => s.done).length;
  const count = { all: slots.length, todo: slots.length - done, done };
  const shown = slots.filter((s) => seg === "all" || (seg === "done") === s.done);
  const sections = grouped ? groupByCredit(shown) : [[null, shown]];
  const ownedFilm = (s) => owned.get(Number(s.film.tmdb));
  const toggle = (s) => onUpdate(s.id, { date: s.done ? null : todayISO() });
  const slot = editing && slots.find((s) => s.id === editing);
  return (
    <div className="page cop-page">
      <div className="page-head"><h1>{COP_NAME}</h1></div>
      <div className="cop-progress">
        <div className="cop-count"><b className="tnum">{done}</b> of {slots.length} watched</div>
        <div className="cop-bar" role="progressbar" aria-valuemin={0} aria-valuemax={slots.length} aria-valuenow={done}><i style={{ width: (done / slots.length) * 100 + "%" }} /></div>
        <div className="cop-actions">
          <CopyTag />
          <a className="link" href={COP_LIST} target="_blank" rel="noopener noreferrer">List on Letterboxd</a>
        </div>
      </div>
      <div className="cop-tools">
        <div className="seg" role="tablist" aria-label="Show">
          {SEGS.map(([k, l]) => (
            <button key={k} role="tab" aria-selected={seg === k} className={seg === k ? "on" : ""} onClick={() => setSeg(k)}>
              {l} <span className="tnum seg-n">{count[k]}</span>
            </button>
          ))}
        </div>
        <button className={"chip" + (grouped ? " on" : "")} aria-pressed={!!grouped} onClick={() => setGrouped(grouped ? "" : "1")}>By credit</button>
      </div>
      {shown.length === 0 && <div className="empty">{seg === "done" ? "Nothing crossed off yet. Tick a slot when you've watched its film." : "All 53 watched. Cult status achieved."}</div>}
      {sections.map(([g, list]) => (
        <section key={g || "all"} className="cop-section">
          {g && <div className="section-label caps cop-group">{g} <span className="tnum">{list.filter((s) => s.done).length}/{list.length}</span></div>}
          <div className="cop-list">
            {list.map((s) => {
              const f = ownedFilm(s);
              return (
                <div key={s.id} className={"cop-row" + (s.done ? " done" : "")}>
                  <button className={"check cop-check" + (s.done ? " on" : "")} aria-pressed={s.done} aria-label={(s.done ? "Watched: " : "Mark watched: ") + s.person} onClick={() => toggle(s)}>
                    {s.done && <Icon d={I.check} size={15} sw={3} />}
                  </button>
                  <button className="cop-thumb" onClick={() => (f ? onOpen(f) : setEditing(s.id))} aria-label={f ? "Open " + f.name : s.film.title + ", not on your shelf"}>
                    <Poster path={f && !s.customPoster ? f.posterPath : s.film.poster} title={s.film.title} size="w92" className="thumb" />
                  </button>
                  <button className="cop-body" onClick={() => setEditing(s.id)}>
                    <span className="cop-top"><span className="cop-person">{s.person}</span><span className="cop-n tnum">{s.bonus ? "Bonus" : s.n}</span></span>
                    <span className="cop-film">{s.film.title} <span className="muted tnum">{s.film.year}</span></span>
                    <span className="cop-meta">
                      {s.credit}{s.done && <span className="tnum"> · {fmtDate(s.date)}</span>}
                      {s.rating != null && <span className="accent stars-sm"> {stars(s.rating)}</span>}
                    </span>
                    {s.note && <span className="cop-note">{s.note}</span>}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ))}
      {slot && <SlotSheet slot={slot} film={ownedFilm(slot)} onUpdate={(patch) => onUpdate(slot.id, patch)} onOpen={(f) => { setEditing(null); onOpen(f); }} onClose={() => setEditing(null)} />}
    </div>
  );
}

function CopyTag() {
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 1600); return () => clearTimeout(t); }, [copied]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(COP_TAG); setCopied(true); } catch { window.prompt("Copy the tag", COP_TAG); }
  };
  return (
    <button className="btn btn-outline cop-tag" onClick={copy} aria-live="polite">
      <Icon d={copied ? I.check : I.tag} size={16} sw={2} />{copied ? "Copied" : COP_TAG}
    </button>
  );
}

// One slot: its film (open it if you own it, change the poster, swap the film), watched date, rating, credit and a note.
function SlotSheet({ slot, film, onUpdate, onOpen, onClose }) {
  const [mode, setMode] = useState(null); // null | "swap" | "poster"
  const [note, setNote] = useState(slot.note);
  const [credit, setCredit] = useState(slot.credit);
  const s = slot;
  if (mode === "swap") return <SwapSheet slot={s} onPick={(f) => { onUpdate({ film: f, poster: null }); setMode(null); }} onClose={() => setMode(null)} />;
  if (mode === "poster") {
    return (
      <PosterPicker posterOnly film={{ tmdb: s.film.tmdb, name: s.film.title, posterPath: s.film.poster, customPoster: s.customPoster }}
        onPick={(_, v) => { onUpdate({ poster: v }); setMode(null); }} onClose={() => setMode(null)} />
    );
  }
  return (
    <Sheet title={s.person} onClose={onClose} tall
      left={<span />} right={<button className="right" onClick={onClose}>Done</button>}>
      <div className="cop-card">
        <button className="cop-card-poster" onClick={() => setMode("poster")} aria-label="Change poster">
          <Poster path={film && !s.customPoster ? film.posterPath : s.film.poster} title={s.film.title} size="w185" />
        </button>
        <div className="cop-card-body">
          <div className="cop-card-title">{s.film.title} <span className="muted tnum">{s.film.year}</span></div>
          <div className="muted">{s.bonus ? "Bonus slot" : "Slot " + s.n} · {film ? "on your shelf" : "not on your shelf"}</div>
          <div className="cop-card-links">
            {film && <button className="link" onClick={() => onOpen(film)}>Open film page</button>}
            <button className="link" onClick={() => setMode("swap")}>Swap film</button>
            <button className="link" onClick={() => setMode("poster")}>Change poster</button>
            {s.swapped && <button className="link" onClick={() => onUpdate({ film: null, poster: null })}>Back to the original pick</button>}
          </div>
        </div>
      </div>
      <div className="cop-field-row">
        <button className={"check cop-check big" + (s.done ? " on" : "")} aria-pressed={s.done} onClick={() => onUpdate({ date: s.done ? null : todayISO() })}>
          {s.done && <Icon d={I.check} size={17} sw={3} />}
        </button>
        <span className="cop-field-label">{s.done ? "Watched" : "Not watched yet"}</span>
        <input type="date" className="field cop-date" aria-label="Watched date" value={s.date || ""} max="2099-12-31"
          onChange={(e) => onUpdate({ date: e.target.value || null })} />
      </div>
      <div>
        <div className="field-label">Your rating</div>
        <StarPicker value={s.rating} onChange={(v) => onUpdate({ rating: v })} />
      </div>
      <div>
        <label className="field-label" htmlFor="cop-credit">Credit</label>
        <input id="cop-credit" className="field" list="cop-credits" value={credit} onChange={(e) => setCredit(e.target.value)}
          onBlur={() => { const c = credit.trim(); if (!c) setCredit(s.credit); else if (c !== s.credit) onUpdate({ credit: c }); }} />
        <datalist id="cop-credits">{COP_CREDITS.map((c) => <option key={c} value={c} />)}</datalist>
      </div>
      <div>
        <label className="field-label" htmlFor="cop-note">Note</label>
        <textarea id="cop-note" className="field cop-note-input" rows={3} value={note} placeholder="Why this film, where to stream it…"
          onChange={(e) => setNote(e.target.value)} onBlur={() => note.trim() !== s.note && onUpdate({ note: note.trim() })} />
      </div>
    </Sheet>
  );
}

function SwapSheet({ slot, onPick, onClose }) {
  const [q, setQ] = useState("");
  const { results, error } = useMovieSearch(q);
  return (
    <Sheet title={"Swap " + slot.person + "'s film"} onClose={onClose} tall left={<button className="left" onClick={onClose}>Cancel</button>} right={<span />}>
      <div>
        <label className="field-label" htmlFor="cop-q">Search TMDB</label>
        <input id="cop-q" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder={slot.film.title} autoFocus />
      </div>
      <div>
        {results && results.length === 0 && <div className="empty" style={{ padding: "12px 0" }}>No matches on TMDB.</div>}
        {(results || []).map((r) => (
          <MovieResult key={r.id} r={r} note={r.id === Number(slot.film.tmdb) && "current pick"}
            onClick={() => onPick({ tmdb: r.id, title: r.title, year: yearOf(r), poster: r.poster_path || null })} />
        ))}
      </div>
      {error && <div style={{ color: "var(--danger)", fontSize: 14 }}>{error}</div>}
    </Sheet>
  );
}
