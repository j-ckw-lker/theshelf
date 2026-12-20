// Feels, seasons, tags & labels: the editors under You.
import { useState } from "react";
import { Icon, I } from "../components/Icon.jsx";
import { Poster } from "../components/Poster.jsx";
import { toggleThemeOf, toggleSeasonOf } from "./Film.jsx";
import { FEELS, TAGS } from "../data/shelves.js";
import { SEASONS } from "../data/seasons.js";
import { KNOWN_LABELS } from "../data/copies.js";
import { usePref } from "../data/prefs.js";

// Pick films: tick the films that belong to one feel. Same hand-correction as a film page's Edit themes.
export function FeelPick({ id, name, films, D }) {
  const [q, setQ] = useState("");
  const [view, setView] = useState("in");
  const inFeel = films.filter((f) => f.themes.includes(id));
  const query = q.trim().toLowerCase();
  const shown = (query || view === "all" ? films : inFeel)
    .filter((f) => !query || f.name.toLowerCase().includes(query) || f.year === query)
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
          <button className={view === "in" ? "on" : ""} onClick={() => setView("in")}>In this feel · {inFeel.length}</button>
          <button className={view === "all" ? "on" : ""} onClick={() => setView("all")}>All films · {films.length}</button>
        </div>
      )}
      <div className="you-group">
        {shown.length === 0 && <div className="pref-cell muted" style={{ fontSize: 15 }}>{query ? "No film matches." : "Nothing here yet. Switch to All films and tick some."}</div>}
        {shown.map((f) => {
          const on = f.themes.includes(id);
          return (
            <button key={f.key} className="pref-cell" style={{ minHeight: 62 }} role="checkbox" aria-checked={on} onClick={() => toggleThemeOf(f, id, D.updateFilm)}>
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
export function FeelsView({ films, D, onPush }) {
  const [renaming, setRenaming] = useState(null);
  const [newFeel, setNewFeel] = useState(null);
  const cfg = D.feelPrefs;
  const hidden = cfg.hidden || [];
  const count = (id) => films.filter((f) => f.themes.includes(id)).length;
  const clean = (s) => (s || "").trim().replace(/\s+/g, " ");
  const save = (id) => { const to = clean(renaming.to); if (to) D.renameFeel(id, to); setRenaming(null); };
  const row = (id, label, extra) => (
    <div className="pref-cell" key={id}>
      {renaming && renaming.id === id ? (
        <form className="grow" style={{ display: "flex", gap: 8 }} onSubmit={(e) => { e.preventDefault(); save(id); }}>
          <input className="field" style={{ height: 34, fontSize: 15 }} value={renaming.to} onChange={(e) => setRenaming({ id, to: e.target.value })} aria-label={"Rename " + label} autoFocus maxLength={32} />
          <button className="link" type="submit">Save</button>
        </form>
      ) : (
        <>
          <button className="grow" style={{ textAlign: "left", fontSize: 17 }} onClick={() => onPush({ kind: "feelpick", fid: id, label })} aria-label={"Pick films for " + label}>{label} <span className="muted tnum">· {count(id)} ›</span></button>
          <button className="link" style={{ fontSize: 15 }} onClick={() => setRenaming({ id, to: label })}>Rename</button>
          {extra}
        </>
      )}
    </div>
  );
  return (
    <div className="page prefs">
      <div className="page-head"><h1>Feels</h1></div>
      <section>
        <div className="section-label caps pref-sec">Built-in feels</div>
        <div className="you-group">
          {FEELS.filter(([id]) => !hidden.includes(id)).map(([id, t]) => row(id, (cfg.names || {})[id] || t,
            <button style={{ fontSize: 15, color: "var(--danger)", marginLeft: 14 }} onClick={() => D.hideFeel(id)}>Remove</button>))}
          {hidden.length === FEELS.length && <div className="pref-cell muted" style={{ fontSize: 15 }}>All built-in feels removed.</div>}
        </div>
        <p className="foot pref-foot">Removing a feel hides it from filters, Home and film pages. Films keep it quietly, so restoring brings everything back. Tap a feel to pick its films, or use Add feels on a film's page.</p>
        {hidden.length > 0 && (
          <>
            <div className="section-label caps pref-sec" style={{ marginTop: 18 }}>Removed</div>
            <div className="you-group">
              {hidden.filter((id) => FEELS.some((f) => f[0] === id)).map((id) => (
                <div className="pref-cell" key={id}>
                  <span className="grow muted">{(cfg.names || {})[id] || FEELS.find((f) => f[0] === id)[1]} <span className="tnum">· {count(id)}</span></span>
                  <button className="link" style={{ fontSize: 15 }} onClick={() => D.restoreFeel(id)}>Restore</button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
      <section>
        <div className="dir-sub pref-sec"><span className="section-label caps">Your feels</span><button className="link" onClick={() => setNewFeel("")}>New feel</button></div>
        <div className="you-group">
          {newFeel != null && (
            <form className="pref-cell" onSubmit={(e) => { e.preventDefault(); const n = clean(newFeel); if (n) D.addFeel(n); setNewFeel(null); }}>
              <input className="field" style={{ height: 36, fontSize: 16 }} value={newFeel} onChange={(e) => setNewFeel(e.target.value)} autoFocus maxLength={32} placeholder="Feel name" aria-label="New feel name" onBlur={() => { const n = clean(newFeel); if (n) D.addFeel(n); setNewFeel(null); }} />
            </form>
          )}
          {(cfg.custom || []).length === 0 && newFeel == null && <div className="pref-cell muted" style={{ fontSize: 15 }}>None yet. Make one here or from any film's Add feels.</div>}
          {(cfg.custom || []).map((c) => row(c.id, c.name,
            <button style={{ fontSize: 15, color: "var(--danger)", marginLeft: 14 }} onClick={() => D.removeFeel(c.id)}>Remove</button>))}
        </div>
        <p className="foot pref-foot">Removing one of yours takes it off every film.</p>
      </section>
    </div>
  );
}
// Pick films: tick the films that belong to one season. Same hand-correction as a film page's Edit seasons.
export function SeasonPick({ id, name, films, D }) {
  const [q, setQ] = useState("");
  const [view, setView] = useState("in");
  const inSeason = films.filter((f) => (f.seasons || []).includes(id));
  const query = q.trim().toLowerCase();
  const shown = (query || view === "all" ? films : inSeason)
    .filter((f) => !query || f.name.toLowerCase().includes(query) || f.year === query)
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
          <button className={view === "in" ? "on" : ""} onClick={() => setView("in")}>In this season · {inSeason.length}</button>
          <button className={view === "all" ? "on" : ""} onClick={() => setView("all")}>All films · {films.length}</button>
        </div>
      )}
      <div className="you-group">
        {shown.length === 0 && <div className="pref-cell muted" style={{ fontSize: 15 }}>{query ? "No film matches." : "Nothing here yet. Switch to All films and tick some."}</div>}
        {shown.map((f) => {
          const on = (f.seasons || []).includes(id);
          return (
            <button key={f.key} className="pref-cell" style={{ minHeight: 62 }} role="checkbox" aria-checked={on} onClick={() => toggleSeasonOf(f, id, D.updateFilm)}>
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
export function SeasonsView({ films, D, onPush }) {
  const [renaming, setRenaming] = useState(null);
  const [newSeason, setNewSeason] = useState(null);
  const cfg = D.seasonPrefs;
  const hidden = cfg.hidden || [];
  const count = (id) => films.filter((f) => (f.seasons || []).includes(id)).length;
  const clean = (s) => (s || "").trim().replace(/\s+/g, " ");
  const save = (id) => { const to = clean(renaming.to); if (to) D.renameSeason(id, to); setRenaming(null); };
  const row = (id, label, extra) => (
    <div className="pref-cell" key={id}>
      {renaming && renaming.id === id ? (
        <form className="grow" style={{ display: "flex", gap: 8 }} onSubmit={(e) => { e.preventDefault(); save(id); }}>
          <input className="field" style={{ height: 34, fontSize: 15 }} value={renaming.to} onChange={(e) => setRenaming({ id, to: e.target.value })} aria-label={"Rename " + label} autoFocus maxLength={32} />
          <button className="link" type="submit">Save</button>
        </form>
      ) : (
        <>
          <button className="grow" style={{ textAlign: "left", fontSize: 17 }} onClick={() => onPush({ kind: "seasonpick", fid: id, label })} aria-label={"Pick films for " + label}>{label} <span className="muted tnum">· {count(id)} ›</span></button>
          <button className="link" style={{ fontSize: 15 }} onClick={() => setRenaming({ id, to: label })}>Rename</button>
          {extra}
        </>
      )}
    </div>
  );
  return (
    <div className="page prefs">
      <div className="page-head"><h1>Seasons</h1></div>
      <section>
        <div className="section-label caps pref-sec">Built-in seasons</div>
        <div className="you-group">
          {SEASONS.filter(([id]) => !hidden.includes(id)).map(([id, t]) => row(id, (cfg.names || {})[id] || t,
            <button style={{ fontSize: 15, color: "var(--danger)", marginLeft: 14 }} onClick={() => D.hideSeason(id)}>Remove</button>))}
          {hidden.length === SEASONS.length && <div className="pref-cell muted" style={{ fontSize: 15 }}>All built-in seasons removed.</div>}
        </div>
        <p className="foot pref-foot">Removing a season hides it from filters and film pages. Films keep it quietly, so restoring brings everything back. Tap a season to pick its films, or use Add seasons on a film's page.</p>
        {hidden.length > 0 && (
          <>
            <div className="section-label caps pref-sec" style={{ marginTop: 18 }}>Removed</div>
            <div className="you-group">
              {hidden.filter((id) => SEASONS.some((f) => f[0] === id)).map((id) => (
                <div className="pref-cell" key={id}>
                  <span className="grow muted">{(cfg.names || {})[id] || SEASONS.find((f) => f[0] === id)[1]} <span className="tnum">· {count(id)}</span></span>
                  <button className="link" style={{ fontSize: 15 }} onClick={() => D.restoreSeason(id)}>Restore</button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
      <section>
        <div className="dir-sub pref-sec"><span className="section-label caps">Your seasons</span><button className="link" onClick={() => setNewSeason("")}>New season</button></div>
        <div className="you-group">
          {newSeason != null && (
            <form className="pref-cell" onSubmit={(e) => { e.preventDefault(); const n = clean(newSeason); if (n) D.addSeason(n); setNewSeason(null); }}>
              <input className="field" style={{ height: 36, fontSize: 16 }} value={newSeason} onChange={(e) => setNewSeason(e.target.value)} autoFocus maxLength={32} placeholder="Season name" aria-label="New season name" onBlur={() => { const n = clean(newSeason); if (n) D.addSeason(n); setNewSeason(null); }} />
            </form>
          )}
          {(cfg.custom || []).length === 0 && newSeason == null && <div className="pref-cell muted" style={{ fontSize: 15 }}>None yet. Make one here or from any film's Add seasons.</div>}
          {(cfg.custom || []).map((c) => row(c.id, c.name,
            <button style={{ fontSize: 15, color: "var(--danger)", marginLeft: 14 }} onClick={() => D.removeSeason(c.id)}>Remove</button>))}
        </div>
        <p className="foot pref-foot">Removing one of yours takes it off every film.</p>
      </section>
    </div>
  );
}
export function TagsView({ films, D }) {
  const [renaming, setRenaming] = useState(null);
  const [newTag, setNewTag] = useState(null);
  const count = (k) => films.filter((f) => f.rawTags.includes(k)).length;
  const [hiddenTagsPref, setHiddenTags] = usePref("shelf-hidden-tags", "");
  const hidden = hiddenTagsPref.split(",").filter(Boolean);
  const hideTag = (k) => setHiddenTags([...new Set([...hidden, k])].join(","));
  const restoreTag = (k) => setHiddenTags(hidden.filter((x) => x !== k).join(","));
  const typed = D.labels.filter((l) => !KNOWN_LABELS.includes(l));
  const addTag = () => { const t = (newTag || "").trim().replace(/\s+/g, " "); if (t && !TAGS[t]) D.addTag(t); setNewTag(null); };
  return (
    <div className="page prefs">
      <div className="page-head"><h1>Tags &amp; labels</h1></div>
      <section>
        <div className="section-label caps pref-sec">Built-in tags</div>
        <div className="you-group">
          {Object.entries(TAGS).filter(([k]) => !hidden.includes(k)).map(([k, l]) => (
            <div className="pref-cell" key={k}>
              <span className="grow">{l} <span className="muted tnum">· {count(k)}</span></span>
              <button style={{ fontSize: 15, color: "var(--danger)" }} onClick={() => hideTag(k)}>Remove</button>
            </div>
          ))}
          {hidden.length === Object.keys(TAGS).length && <div className="pref-cell muted" style={{ fontSize: 15 }}>All built-in tags removed.</div>}
        </div>
        <p className="foot pref-foot">Removing one hides it everywhere: on films, in filters and its Home shelf{hidden.includes("sell") ? "" : ", and for Sell, the Hide films tagged Sell switch"}. Films keep it quietly, so restoring brings everything back.</p>
        {hidden.length > 0 && (
          <>
            <div className="section-label caps pref-sec" style={{ marginTop: 18 }}>Removed</div>
            <div className="you-group">
              {hidden.filter((k) => TAGS[k]).map((k) => (
                <div className="pref-cell" key={k}>
                  <span className="grow muted">{TAGS[k]} <span className="tnum">· {count(k)}</span></span>
                  <button className="link" style={{ fontSize: 15 }} onClick={() => restoreTag(k)}>Restore</button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
      <section>
        <div className="dir-sub pref-sec"><span className="section-label caps">Your tags</span><button className="link" onClick={() => setNewTag("")}>New tag</button></div>
        <div className="you-group">
          {newTag != null && (
            <form className="pref-cell" onSubmit={(e) => { e.preventDefault(); addTag(); }}>
              <input className="field" style={{ height: 36, fontSize: 16 }} value={newTag} onChange={(e) => setNewTag(e.target.value)} autoFocus maxLength={32} placeholder="Tag name" aria-label="New tag name" onBlur={addTag} />
            </form>
          )}
          {D.customTags.length === 0 && newTag == null && <div className="pref-cell muted" style={{ fontSize: 15 }}>None yet. Make one here or from any film's Tags.</div>}
          {D.customTags.map((t) => (
            <div className="pref-cell" key={t}>
              {renaming && renaming.from === t ? (
                <form className="grow" style={{ display: "flex", gap: 8 }} onSubmit={(e) => {
                  e.preventDefault();
                  const to = renaming.to.trim().replace(/\s+/g, " ");
                  if (to && to !== t && !TAGS[to]) D.renameTag(t, to);
                  setRenaming(null);
                }}>
                  <input className="field" style={{ height: 34, fontSize: 15 }} value={renaming.to} onChange={(e) => setRenaming({ from: t, to: e.target.value })} aria-label={"Rename " + t} autoFocus maxLength={32} />
                  <button className="link" type="submit">Save</button>
                </form>
              ) : (
                <>
                  <span className="grow">{t} <span className="muted tnum">· {count(t)}</span></span>
                  <button className="link" style={{ fontSize: 15 }} onClick={() => setRenaming({ from: t, to: t })}>Rename</button>
                  <button style={{ fontSize: 15, color: "var(--danger)", marginLeft: 14 }} onClick={() => D.removeTag(t)}>Remove</button>
                </>
              )}
            </div>
          ))}
        </div>
        <p className="foot pref-foot">Removing a tag takes it off every film.</p>
      </section>
      <section>
        <div className="section-label caps pref-sec">Labels you've typed</div>
        <div className="you-group">
          {typed.length === 0 && <div className="pref-cell muted" style={{ fontSize: 15 }}>No custom labels. Add one from any copy's label chips.</div>}
          {typed.map((l) => (
            <div className="pref-cell" key={l}>
              <span className="grow">{l} <span className="muted tnum">· {films.filter((f) => f.copies.some((c) => c.label === l)).length}</span></span>
              <button style={{ fontSize: 15, color: "var(--danger)" }} onClick={() => D.removeLabel(l)}>Remove</button>
            </div>
          ))}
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
