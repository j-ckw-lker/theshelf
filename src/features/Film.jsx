// The film page and the sheets it opens: log a watch, artwork, copies, details and TMDB re-match.
import { useState, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { stars, peopleLabel, todayISO, fmtDate, runtimeLabel, money, newId } from "../lib.js";
import { copyLine, FORMATS, PACKAGES, pkgsOf, REGIONS, canonicalLabel, isDigital, CODE_QUALITIES } from "../data/copies.js";
import { img, tmdb, shapeTmdbMovie } from "../services/tmdb.js";
import { preloadFilm, logoPng } from "../services/images.js";
import { useDirector, useTrailer, overviewState, overviewFresh, fetchOverview } from "../services/film-info.js";
import { Icon, I } from "../components/Icon.jsx";
import { Poster, Banner } from "../components/Poster.jsx";
import { LogoTitle } from "../components/LogoTitle.jsx";
import COLLECTIONS from "../data/bundled/collections.json";
import { TAGS, THEMES, ALL_THEMES } from "../data/shelves.js";
import { partnersFor, reasonLine } from "../data/pairs.js";
import { DIGITAL_QUALITIES } from "../data/film.js";
import { useSwipeBack } from "../hooks.js";
import { stillMount, Sheet } from "../components/Sheet.jsx";
import { stackClass } from "../components/StackPage.jsx";
import { deckUntil } from "./Deck.jsx";
import { FilmReviews } from "./Reviews.jsx";
import { StarPicker } from "../components/controls.jsx";
import { streamLine, streamingLike, peekLike } from "../services/streaming.js";
import { loadSeen, tasteModel } from "../data/history.js";
import { useServices } from "../data/prefs.js";
import { useScore, scoreBits } from "../services/scores.js";

function DirectorCard({ film, films, onOpen, onPerson, onPeek, wanted }) {
  const name = film.directors[0];
  const info = useDirector(film);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [film.key]);
  const theirs = films.filter((f) => f.directors.includes(name));
  // Their whole filmography in order: what you own, plus everything else greyed out.
  const strip = useMemo(() => {
    const owned = new Set(theirs.map((f) => Number(f.tmdb)).filter(Boolean));
    const missing = (info?.films || []).filter((m) => !owned.has(m.id))
      .map((m) => ({ key: "tmdb:" + m.id, tmdb: m.id, missing: true, name: m.title, year: m.year, yearNum: +m.year, posterPath: m.poster, sortKey: m.title.toLowerCase() }));
    return [...theirs, ...missing].sort((a, b) => a.yearNum - b.yearNum || a.sortKey.localeCompare(b.sortKey));
  }, [films, name, info]);
  const year = (d) => (d ? d.slice(0, 4) : null);
  const dates = info?.born ? (info.died ? `${year(info.born)}–${year(info.died)}` : `Born ${year(info.born)}`) : null;
  const place = info?.place ? info.place.split(",").map((x) => x.trim()).slice(0, 2).join(", ") : null;
  const [photoFailed, setPhotoFailed] = useState(false);
  const bio = info?.bio || "";
  // The strip opens with this film in view, so you see where it sits in their career.
  const row = useRef(null);
  useLayoutEffect(() => {
    const r = row.current, cur = r?.querySelector(".here");
    if (r && cur) r.scrollLeft = Math.max(0, cur.offsetLeft - r.clientWidth / 2 + cur.clientWidth / 2);
  }, [film.key, strip.length]);
  return (
    <section className="director">
      <div className="section-label caps">{film.directors.length > 1 ? "Directors" : "Director"}</div>
      <button className="dir-head" onClick={() => onPerson(name)} aria-label={`${name}: everything on your shelf`}>
        <span className="director-photo">
          {info?.photo && !photoFailed ? <img src={img(info.photo, "w185")} alt="" onError={() => setPhotoFailed(true)} /> : <span>{name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}
        </span>
        <span className="dir-name">
          <strong>{peopleLabel(film.directors)}</strong>
          {(dates || place) && <span className="muted">{[dates, place].filter(Boolean).join(" · ")}</span>}
        </span>
        <Icon d={I.chev} size={16} sw={2.4} />
      </button>
      {bio && (
        <p className={"director-bio" + (open ? " open" : "")} onClick={() => setOpen(!open)}>{bio}</p>
      )}
      {strip.length > 1 && (
        <>
          <div className="dir-sub">
            <span className="section-label caps">Filmography</span>
            <span className="muted tnum">{theirs.length} of {strip.length} on your shelf</span>
          </div>
          <div className="shelf-row dir-films" ref={row}>
            {strip.map((f) => f.key === film.key ? (
              <div key={f.key} className="shelf-item here" aria-current="true">
                <Poster path={f.posterPath} title={f.name} size="w185" />
                <span>{f.year} · <em>This film</em></span>
              </div>
            ) : f.missing ? (
              <button key={f.key} className={"shelf-item missing" + (wanted.has((f.name + "|" + f.year).toLowerCase()) ? " wanted" : "")} onClick={() => onPeek(f)} aria-label={`${f.name} (${f.year}), not on your shelf`}>
                <Poster path={f.posterPath} title={f.name} size="w185" />
                {wanted.has((f.name + "|" + f.year).toLowerCase()) && <i className="want-dot" aria-label="On your wishlist"><Icon d={I.heart} size={12} sw={2.4} /></i>}
                <span>{f.year}</span>
              </button>
            ) : (
              <button key={f.key} data-key={f.key} className="shelf-item" onPointerDown={() => preloadFilm(f)} onClick={() => onOpen(f)}>
                <Poster path={f.posterPath} title={f.name} size="w185" />
                <span>{f.year}{f.rating != null ? " · " + stars(f.rating) : ""}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
// Turning a theme on/off undoes an earlier correction first, so a film can always go back to TMDB's answer.
export const toggleThemeOf = (film, id, onUpdate) => {
  const u = { add: film.themesAdd || [], off: film.themesOff || [] };
  if (film.themes.includes(id)) {
    if (u.add.includes(id)) onUpdate(film.key, { themesAdd: u.add.filter((x) => x !== id) });
    else onUpdate(film.key, { themesOff: [...u.off, id] });
  } else if (u.off.includes(id)) onUpdate(film.key, { themesOff: u.off.filter((x) => x !== id) });
  else onUpdate(film.key, { themesAdd: [...u.add, id] });
};
// Season: write the film's whole list on its first edit, so the seed never comes back over a change.
export const toggleSeasonOf = (film, id, onUpdate) => {
  const cur = film.seasons || [];
  onUpdate(film.key, { seasons: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
};
// The title as the Home picker shows it: the film's own logo over the banner, plain bold type when there isn't one.
function FilmTitle({ film }) {
  return (
    <h1 className="film-title">
      <LogoTitle key={film.key} film={film} />
    </h1>
  );
}
export function FilmPage({ nav = "in", below = false, onPeek, wanted, deckItem, deckDays = 7, onDeckToggle, film, films, ix, onNight, onBuildAround, allTags, backLabel, onBack, onOpen, onPerson, onUpdate, onLog, onUnlog, onRemove, onPicker, onAddTag, onRemoveTag, onEditCopy, onEditDetails, themeDefs = ALL_THEMES, onAddFeel, seasonDefs = [], onAddSeason, reviews = [], onReview }) {
  const [note, setNote] = useState(film.note);
  const [newTag, setNewTag] = useState(null);
  const [editTags, setEditTags] = useState(false);
  const [editThemes, setEditThemes] = useState(false);
  const [editFeels, setEditFeels] = useState(false);
  const [editSeasons, setEditSeasons] = useState(false);
  const [newSeason, setNewSeason] = useState(null);
  const [newFeel, setNewFeel] = useState(null);
  const plainIds = new Set(THEMES.map((d) => d[0]));
  const plainDefs = themeDefs.filter(([id]) => plainIds.has(id));
  const feelDefs = themeDefs.filter(([id]) => !plainIds.has(id));
  const shownThemes = film.themes.filter((id) => plainDefs.some((d) => d[0] === id));
  const shownFeels = film.themes.filter((id) => feelDefs.some((d) => d[0] === id));
  const createFeel = () => {
    const n = (newFeel || "").trim().replace(/\s+/g, " ");
    if (n && onAddFeel) { const id = onAddFeel(n); if (!film.themes.includes(id)) toggleTheme(id); }
    setNewFeel(null);
  };
  const shownSeasons = (film.seasons || []).filter((id) => seasonDefs.some((d) => d[0] === id));
  const createSeason = () => {
    const n = (newSeason || "").trim().replace(/\s+/g, " ");
    if (n && onAddSeason) { const id = onAddSeason(n); if (!(film.seasons || []).includes(id)) toggleSeasonOf(film, id, onUpdate); }
    setNewSeason(null);
  };
  const [logging, setLogging] = useState(false);
  const toggleTheme = (id) => toggleThemeOf(film, id, onUpdate);
  const [doomed, setDoomed] = useState(null);
  const [armRemove, setArmRemove] = useState(false); // removing takes two taps
  useEffect(() => { if (!armRemove) return; const t = setTimeout(() => setArmRemove(false), 4000); return () => clearTimeout(t); }, [armRemove]);
  const ref = useRef(null);
  useEffect(() => { setNote(film.note); setNewTag(null); setEditTags(false); setEditThemes(false); setNewFeel(null); setDoomed(null); ref.current?.scrollTo(0, 0); }, [film.key]);
  const createTag = () => {
    const t = (newTag || "").trim().replace(/\s+/g, " ");
    if (t) { onAddTag(t); if (!film.rawTags.includes(t)) onUpdate(film.key, { tags: [...film.rawTags, t] }); }
    setNewTag(null);
  };
  const [mountedBelow] = useState(below || stillMount); // a page that appears underneath (going back two levels) shouldn't slide in
  useSwipeBack(ref, onBack);
  const confirmCopies = () => onUpdate(film.key, { copies: film.copies.map(({ id, ...c }) => ({ ...c, id: newId() })), digital: film.digital });

  const today = todayISO();
  const loggedToday = film.lastWatched === today;
  // Scoring partners touches the whole shelf; do it right after the page appears, not before.
  const [pairsWith, setPairsWith] = useState([]);
  useEffect(() => {
    setPairsWith([]);
    if (!ix) return;
    const id = setTimeout(() => setPairsWith(partnersFor(ix, film, 3)), 60);
    return () => clearTimeout(id);
  }, [ix, film.key]);
  const owned = useMemo(() => new Set(films.map((f) => f.tmdb)), [films]);
  const coll = film.collection && COLLECTIONS[film.collection];
  const collOwned = coll ? coll.parts.filter((p) => owned.has(p[0])).length : 0;
  const toggleTag = (t) => onUpdate(film.key, { tags: film.rawTags.includes(t) ? film.rawTags.filter((x) => x !== t) : [...film.rawTags, t] });

  return (
    <div className={stackClass(nav, below, mountedBelow)} ref={ref} role="dialog" aria-label={film.name} aria-hidden={below || undefined}>
      <div className="film-inner">
        <div className="film-hero">
          {film.posterPath && <img className="banner-blur" src={img(film.posterPath, "w92")} alt="" aria-hidden="true" />}
          {film.backdrop && <Banner key={film.backdrop} path={film.backdrop} pos={film.backdropPos} />}
          {film.tmdb && <button className="icon-btn glass banner-edit" onClick={() => onPicker("banner")} aria-label="Change banner"><Icon d={I.image} size={17} sw={2} /></button>}
          <button className="back" onClick={onBack}><Icon d={I.back} size={20} sw={2.4} /><span>{backLabel}</span></button>
        </div>

        <div className="film-head">
          <button onClick={() => onPicker("poster")} aria-label="Change poster" disabled={!film.tmdb}>
            <Poster path={film.posterPath} title={film.name} eager low={["w92", "w185"]} />
          </button>
          <div style={{ minWidth: 0, paddingBottom: 2 }}>
            <FilmTitle key={film.key} film={film} />
            {film.directors.length > 0 && (
              <button className="who" onClick={() => onPerson(film.directors[0])}>
                {peopleLabel(film.directors)}<Icon d={I.chev} size={13} sw={2.4} />
              </button>
            )}
            <div className="meta tnum">
              <span>{film.year}</span>
              {film.runtime && <span>{runtimeLabel(film.runtime)}</span>}
              {film.rating != null && <span className="accent rating">{stars(film.rating)}</span>}
            </div>
            <ScoreLine tmdbId={film.tmdb} />
            <TrailerLink tmdbId={film.tmdb} />
          </div>
        </div>

        <div className="film-body">
          <div className="btn-row">
            <button className={"btn " + (loggedToday ? "btn-done" : "btn-primary")} onClick={() => setLogging(true)}>
              {loggedToday ? <><Icon d={I.check} size={16} sw={2.6} />Watched today</> : "Log a watch"}
            </button>
            <button className={"btn " + (deckItem ? "btn-done deck-on" : "btn-outline")} aria-pressed={!!deckItem} onClick={() => onDeckToggle(film)}>
              <Icon d={deckItem ? I.check : I.plus} size={16} sw={2.6} />On deck
            </button>
          </div>
          {deckItem && <div className="deck-hint">{deckItem.tonight ? "Pinned for tonight. " : `On deck until ${deckUntil(deckItem, deckDays)}. `}Tap again to take it off.</div>}

          <Synopsis film={film} onUpdate={onUpdate} />

          <section>
            <div className="stat-head" style={{ marginBottom: 8 }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>On your shelf</h2>
              <button className="link" onClick={() => onEditCopy(null)}>Add a copy</button>
            </div>
            {film.copiesSuggested && (
              <div className="suggest">
                <span>Filled in from your Letterboxd note, “{film.edition.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").trim()}”. Check these, then confirm.</span>
                <button className="link" onClick={confirmCopies}>Looks right</button>
              </div>
            )}
            {film.copies.length === 0 && <div className="muted" style={{ fontSize: 15, padding: "6px 0" }}>No copy details yet. Add the format, label and edition you own.</div>}
            {film.copies.map((c) => (
              <button key={c.id} className="list-row copy-row" onClick={() => onEditCopy(c)}>
                <span className={"fmt" + (c.format ? "" : " unknown")}>{c.format || "Format?"}</span>
                <span className="grow" style={{ whiteSpace: "normal" }}>
                  {copyLine(c)}
                  {(c.note || c.region || c.code || c.price != null || c.purchased) && (
                    <span className="muted" style={{ display: "block", fontSize: 13, marginTop: 2 }}>
                      {[c.note, c.region && "Region " + c.region, c.code && `${c.code} code${c.codeRedeemed ? ", redeemed" : ", not redeemed"}`, c.purchased && fmtDate(c.purchased), c.price != null && c.price !== "" && money(c.price)].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </span>
                <span className="chev"><Icon d={I.chev} size={14} sw={2.4} /></span>
              </button>
            ))}
          </section>

          <div className="digital-row">
            <span className="field-label" style={{ margin: 0 }}>Digital</span>
            <div className="tag-row">
              {[null, ...DIGITAL_QUALITIES].map((q) => (
                <button key={q || "none"} className={"chip" + ((film.digital || null) === q ? " on" : "")} aria-pressed={(film.digital || null) === q}
                  onClick={() => onUpdate(film.key, { digital: q })}>{q || "None"}</button>
              ))}
            </div>
          </div>

          {onReview && <FilmReviews film={film} reviews={reviews} onOpen={onReview} />}

          {film.directors.length > 0 && <DirectorCard film={film} films={films} onOpen={onOpen} onPerson={onPerson} onPeek={onPeek} wanted={wanted} />}

          <dl className="dl">
            <div><dt>Last watched</dt><dd className="tnum">{film.lastWatched ? fmtDate(film.lastWatched) : "Never logged"}</dd></div>
            {film.views.length > 1 && <div><dt>Watched</dt><dd className="tnum">{film.views.length} times</dd></div>}
            {film.dop[0] && <div><dt>Cinematography</dt><dd><button onClick={() => onPerson(film.dop[0])}>{film.dop[0]}</button></dd></div>}
            {film.music.length > 0 && <div><dt>Music</dt><dd><button onClick={() => onPerson(film.music[0])}>{peopleLabel(film.music)}</button></dd></div>}
            {film.cast.length > 0 && <div><dt>Starring</dt><dd>{film.cast.join(", ")}</dd></div>}
            {coll && coll.parts.length > 1 && <div><dt>Series</dt><dd>{coll.name.replace(/ Collection$/, "")} · {collOwned} of {coll.parts.length} owned</dd></div>}
          </dl>

          <div>
            <div className="stat-head" style={{ marginBottom: 8 }}>
              <span className="section-label" style={{ margin: 0 }}>Tags</span>
              {allTags.some(([k]) => !TAGS[k]) && (
                <button className="link" style={{ fontSize: 14 }} onClick={() => { setEditTags(!editTags); setDoomed(null); }}>{editTags ? "Done" : "Edit tags"}</button>
              )}
            </div>
            <div className="tag-row">
              {allTags.map(([k, l]) => {
                const custom = !TAGS[k];
                if (editTags && custom) {
                  const armed = doomed === k;
                  return (
                    <button key={k} className="chip chip-x" style={armed ? { borderColor: "var(--danger)", color: "var(--danger)" } : null}
                      aria-label={armed ? `Delete the tag ${l} from every film` : `Delete the tag ${l}`}
                      onClick={() => (armed ? (onRemoveTag(k), setDoomed(null)) : setDoomed(k))}>
                      {armed ? `Delete "${l}"?` : l}<Icon d={I.close} size={12} sw={2.6} />
                    </button>
                  );
                }
                return <button key={k} className={"chip" + (film.tags.includes(k) ? " on" : "")} aria-pressed={film.tags.includes(k)} onClick={() => toggleTag(k)} disabled={editTags}>{l}</button>;
              })}
              {editTags ? null : newTag == null
                ? <button className="chip chip-x" style={{ color: "var(--accent-text)", borderStyle: "dashed" }} onClick={() => setNewTag("")}><Icon d={I.plus} size={13} sw={2.6} />New tag</button>
                : (
                  <form onSubmit={(e) => { e.preventDefault(); createTag(); }} style={{ display: "flex", gap: 6 }}>
                    <input className="field" style={{ height: 32, width: 170, fontSize: 15 }} value={newTag} onChange={(e) => setNewTag(e.target.value)}
                      onBlur={createTag} placeholder="Watch with Dad" aria-label="New tag name" autoFocus maxLength={32} />
                  </form>
                )}
            </div>
          </div>

          <div>
            <div className="stat-head" style={{ marginBottom: 8 }}>
              <span className="section-label" style={{ margin: 0 }}>Feels</span>
              <button className="link" style={{ fontSize: 14 }} onClick={() => { setEditFeels(!editFeels); setNewFeel(null); }}>{editFeels ? "Done" : shownFeels.length ? "Edit feels" : "Add feels"}</button>
            </div>
            <div className="tag-row">
              {(editFeels ? feelDefs : feelDefs.filter(([id]) => film.themes.includes(id))).map(([id, label]) => {
                const on = film.themes.includes(id);
                return editFeels
                  ? <button key={id} className={"chip" + (on ? " on" : "")} aria-pressed={on} onClick={() => toggleTheme(id)}>{label}</button>
                  : <span key={id} className="chip theme-chip">{label}</span>;
              })}
              {editFeels && onAddFeel && (newFeel == null
                ? <button className="chip" onClick={() => setNewFeel("")}>+ New feel</button>
                : <form style={{ display: "inline-flex" }} onSubmit={(e) => { e.preventDefault(); createFeel(); }}>
                    <input className="field" style={{ height: 34, fontSize: 15, width: 150 }} value={newFeel} onChange={(e) => setNewFeel(e.target.value)} autoFocus maxLength={32} placeholder="Feel name" aria-label="New feel name" onBlur={createFeel} />
                  </form>)}
              {!editFeels && shownFeels.length === 0 && <span className="muted" style={{ fontSize: 14 }}>None yet. Feels feed the Feel filter and Home shelves.</span>}
            </div>
          </div>

          <div>
            <div className="stat-head" style={{ marginBottom: 8 }}>
              <span className="section-label" style={{ margin: 0 }}>Season</span>
              <button className="link" style={{ fontSize: 14 }} onClick={() => { setEditSeasons(!editSeasons); setNewSeason(null); }}>{editSeasons ? "Done" : shownSeasons.length ? "Edit seasons" : "Add seasons"}</button>
            </div>
            <div className="tag-row">
              {(editSeasons ? seasonDefs : seasonDefs.filter(([id]) => (film.seasons || []).includes(id))).map(([id, label]) => {
                const on = (film.seasons || []).includes(id);
                return editSeasons
                  ? <button key={id} className={"chip" + (on ? " on" : "")} aria-pressed={on} onClick={() => toggleSeasonOf(film, id, onUpdate)}>{label}</button>
                  : <span key={id} className="chip theme-chip">{label}</span>;
              })}
              {editSeasons && onAddSeason && (newSeason == null
                ? <button className="chip" onClick={() => setNewSeason("")}>+ New season</button>
                : <form style={{ display: "inline-flex" }} onSubmit={(e) => { e.preventDefault(); createSeason(); }}>
                    <input className="field" style={{ height: 34, fontSize: 15, width: 150 }} value={newSeason} onChange={(e) => setNewSeason(e.target.value)} autoFocus maxLength={32} placeholder="Season name" aria-label="New season name" onBlur={createSeason} />
                  </form>)}
              {!editSeasons && shownSeasons.length === 0 && <span className="muted" style={{ fontSize: 14 }}>None yet. Season is when you want to watch it, and feeds the Season filter.</span>}
            </div>
          </div>

          <div>
            <div className="stat-head" style={{ marginBottom: 8 }}>
              <span className="section-label" style={{ margin: 0 }}>Themes</span>
              <button className="link" style={{ fontSize: 14 }} onClick={() => setEditThemes(!editThemes)}>{editThemes ? "Done" : shownThemes.length ? "Edit themes" : "Add themes"}</button>
            </div>
            <div className="tag-row">
              {(editThemes ? plainDefs : plainDefs.filter(([id]) => film.themes.includes(id))).map(([id, label]) => {
                const on = film.themes.includes(id);
                return editThemes
                  ? <button key={id} className={"chip" + (on ? " on" : "")} aria-pressed={on} onClick={() => toggleTheme(id)}>{label}</button>
                  : <span key={id} className="chip theme-chip">{label}</span>;
              })}
              {!editThemes && shownThemes.length === 0 && <span className="muted" style={{ fontSize: 14 }}>None yet. Themes feed the filters and Home shelves.</span>}
            </div>
          </div>

          <div>
            <label className="section-label" htmlFor="notes">Notes</label>
            <textarea id="notes" className="notes" value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== film.note && onUpdate(film.key, { note })}
              placeholder="Edition details, upgrade plans, who borrowed it" />
          </div>

          {pairsWith.length > 0 && (
            <section>
              <div className="stat-head" style={{ marginBottom: 4 }}>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Double it up</h2>
                <button className="link" style={{ fontSize: 14 }} onClick={() => onBuildAround(film)}>All partners</button>
              </div>
              {pairsWith.map((p) => {
                const other = p.a.key === film.key ? p.b : p.a;
                return (
                  <button key={p.key} className="film-row" style={{ padding: "6px 0" }} onClick={() => onNight(p)}>
                    <Poster path={other.posterPath} title={other.name} size="w92" className="thumb" />
                    <span className="body">
                      <span className="title">{other.name} <span className="muted tnum" style={{ fontSize: 14 }}>{other.year}</span></span>
                      <span className="meta"><span className="who">{reasonLine(p, 2)}</span></span>
                    </span>
                  </button>
                );
              })}
            </section>
          )}

          {film.tmdb && <StreamingLike key={film.key} film={film} films={films} ix={ix} />}

          <div style={{ display: "flex", gap: 22, flexWrap: "wrap", alignItems: "center" }}>
            <button className="link" onClick={onEditDetails}>Edit details</button>
            <button className="danger" onClick={() => (armRemove ? (onRemove(film), onBack()) : setArmRemove(true))}>
              {armRemove ? "Tap again to remove it" : "Remove from collection"}
            </button>
          </div>
        </div>
      </div>
      {logging && <LogSheet film={film} onLog={onLog} onUnlog={onUnlog} onClose={() => setLogging(false)} />}
    </div>
  );
}
export function LogSheet({ film, onLog, onUnlog, onClose }) {
  const today = todayISO();
  const yesterday = new Date(Date.now() - 864e5).toLocaleDateString("en-CA");
  const [date, setDate] = useState(today);
  const [rating, setRating] = useState(film.rating ?? null);
  const [words, setWords] = useState("");
  const watched = film.diary.slice().reverse();
  const already = film.diary.some((e) => e.date === date);
  return (
    <Sheet title="Log a watch" onClose={onClose} left={<button className="left" onClick={onClose}>Cancel</button>} right={<span />}
      foot={<button className="btn btn-primary" onClick={() => { onLog(film.key, date, rating, words); onClose(); }}>{already ? "Update this watch" : "Log watch"}</button>}>
      <div className="muted" style={{ fontSize: 14, marginTop: -4 }}>{film.name} ({film.year})</div>
      <section className="stat-section" style={{ gap: 8 }}>
        <span className="field-label" style={{ margin: 0 }}>Watched on</span>
        <div className="tag-row">
          <button className={"chip" + (date === today ? " on" : "")} onClick={() => setDate(today)}>Today</button>
          <button className={"chip" + (date === yesterday ? " on" : "")} onClick={() => setDate(yesterday)}>Yesterday</button>
          <label className={"chip date-chip" + (date !== today && date !== yesterday ? " on" : "")}>
            {date !== today && date !== yesterday ? fmtDate(date) : "Pick a date"}
            <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Pick a date" />
          </label>
        </div>
      </section>
      <section className="stat-section" style={{ gap: 8 }}>
        <div className="stat-head">
          <span className="field-label" style={{ margin: 0 }}>Rating</span>
          <span className="muted tnum" style={{ fontSize: 13 }}>{rating == null ? "Not rated" : rating + " / 5"}</span>
        </div>
        <StarPicker value={rating} onChange={setRating} />
        <span className="muted" style={{ fontSize: 12 }}>Tap the left or right side of a star for halves. Tap your rating again to clear it. This becomes the film's rating in the app.</span>
      </section>
      <section className="stat-section" style={{ gap: 8 }}>
        <label className="field-label" style={{ margin: 0 }} htmlFor="log-words">A few words</label>
        <textarea id="log-words" className="notes review-input short" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Optional. Saved as a review draft for Letterboxd." />
      </section>
      {watched.length > 0 && (
        <section className="stat-section" style={{ gap: 0 }}>
          <span className="field-label">Logged here</span>
          {watched.map((e) => (
            <div key={e.date} className="list-row">
              <span className="grow tnum">{fmtDate(e.date)}{e.rating != null && <span className="accent"> · {stars(e.rating)}</span>}</span>
              <button style={{ fontSize: 14, color: "var(--danger)" }} onClick={() => onUnlog(film.key, e.date)}>Remove</button>
            </div>
          ))}
        </section>
      )}
    </Sheet>
  );
}
// Poster and banner art from TMDB. Posters: English first, then textless. Banners: textless first.
export function PosterPicker({ film, startTab = "poster", onPick, onClose }) {
  const [tab, setTab] = useState(startTab);
  const [art, setArt] = useState(null);
  const [error, setError] = useState("");
  const [shown, setShown] = useState(32);
  useEffect(() => {
    let dead = false;
    tmdb(`/${film.tmdbType || "movie"}/${film.tmdb}/images`)
      .then((res) => {
        if (dead) return;
        const byVotes = (a, b) => b.vote_average - a.vote_average || b.vote_count - a.vote_count;
        const pRank = (p) => (p.iso_639_1 === "en" ? 0 : p.iso_639_1 == null ? 1 : 2);
        const bRank = (p) => (p.iso_639_1 == null ? 0 : p.iso_639_1 === "en" ? 1 : 2);
        setArt({
          poster: (res.posters || []).slice().sort((a, b) => pRank(a) - pRank(b) || byVotes(a, b)),
          banner: (res.backdrops || []).slice().sort((a, b) => bRank(a) - bRank(b) || byVotes(a, b)),
          logo: (res.logos || []).slice().sort((a, b) => pRank(a) - pRank(b) || byVotes(a, b)),
        });
      })
      .catch((e) => !dead && setError(e.message));
    return () => { dead = true; };
  }, [film.tmdb, film.tmdbType]);
  useEffect(() => setShown(tab === "poster" ? 32 : 16), [tab]);
  const list = art ? art[tab] : null;
  const current = tab === "poster" ? film.posterPath : tab === "logo" ? film.logo : film.backdrop;
  const custom = tab === "poster" ? film.customPoster : tab === "logo" ? film.customLogo : film.customBackdrop;
  const badge = (p) => (p.iso_639_1 == null ? "No text" : p.iso_639_1 === "en" ? null : p.iso_639_1.toUpperCase());
  const noun = tab === "poster" ? "posters" : tab === "logo" ? "title logos" : "banners";

  return (
    <Sheet title={tab === "poster" ? "Choose a poster" : tab === "logo" ? "Choose a title" : "Choose a banner"} onClose={onClose} tall
      left={custom ? <button className="left" onClick={() => onPick(tab, null)}>Use default</button> : null}>
      <div className="seg" role="tablist" aria-label="Artwork">
        {[["poster", "Poster"], ["banner", "Banner"], ["logo", "Title"]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === "banner" && film.backdrop && (
        <div className="banner-preview">
          <img src={img(film.backdrop, "w780")} alt="" style={{ objectPosition: "center " + film.backdropPos }} />
          <div className="seg banner-pos" role="group" aria-label="Banner framing">
            {[["top", "Top"], ["center", "Middle"], ["bottom", "Bottom"]].map(([k, l]) => (
              <button key={k} className={film.backdropPos === k ? "on" : ""} aria-pressed={film.backdropPos === k} onClick={() => onPick("pos", k)}>{l}</button>
            ))}
          </div>
        </div>
      )}
      <div className="muted" style={{ fontSize: 13, marginTop: -4 }}>
        {list ? `${list.length} ${noun} on TMDB. ${tab === "poster" ? "English first, then textless." : tab === "logo" ? "Or skip the logo and show the name as text." : "Textless first, which suits the banner best."}` : error ? "" : "Loading artwork…"}
      </div>
      {error && <div className="empty">Couldn't load artwork: {error}</div>}
      {list && list.length === 0 && <div className="empty">TMDB has no {noun} for this film yet.</div>}
      {list && tab === "logo" && (
        <button className={"picker-item logo-text" + (film.customLogo === "none" ? " on" : "")} aria-pressed={film.customLogo === "none"} onClick={() => onPick("logo", "none")}>
          <span>{film.name}</span><em>Text only</em>
          {film.customLogo === "none" && <span className="picker-check"><Icon d={I.check} size={12} sw={3} /></span>}
        </button>
      )}
      {list && list.length > 0 && (
        <div className={tab === "poster" ? "picker-grid" : "picker-grid wide"}>
          {list.slice(0, shown).map((p) => {
            const on = p.file_path === current;
            return (
              <button key={p.file_path} className={"picker-item" + (on ? " on" : "")} aria-pressed={on} aria-label={tab === "poster" ? "Use this poster" : tab === "logo" ? "Use this title logo" : "Use this banner"} onClick={() => onPick(tab, p.file_path)}>
                {tab === "poster" ? <Poster path={p.file_path} size="w185" />
                  : tab === "logo" ? <span className="logo-thumb"><img src={img(logoPng(p.file_path), "w300")} alt="" loading="lazy" /></span>
                  : <img className="banner-thumb" src={img(p.file_path, "w300")} alt="" loading="lazy" />}
                {badge(p) && <span className="picker-badge">{badge(p)}</span>}
                {on && <span className="picker-check"><Icon d={I.check} size={12} sw={3} /></span>}
              </button>
            );
          })}
        </div>
      )}
      {list && shown < list.length && <button className="btn btn-outline" onClick={() => setShown(shown + (tab === "poster" ? 32 : 16))}>Show more {noun}</button>}
    </Sheet>
  );
}
export function CopySheet({ film, copy, labels, onNewLabel, onSave, onClose }) {
  const [allLabels, setAllLabels] = useState(false);
  const [newLabel, setNewLabel] = useState(null);
  const isNew = !copy;
  const [c, setC] = useState(() => copy ? { ...copy, package: pkgsOf(copy), price: copy.price ?? "" } : { id: newId(), format: "", package: [], label: "", region: "", purchased: "", price: "", note: "" });
  const set = (k, v) => setC((x) => ({ ...x, [k]: v }));
  const clean = (x) => {
    const out = { ...x, id: x.id.startsWith("s") ? newId() : x.id, label: canonicalLabel((x.label || "").trim()), note: (x.note || "").trim() };
    const n = parseFloat(String(x.price).replace(/[$,]/g, ""));
    if (isNaN(n)) delete out.price; else out.price = n;
    if (!out.purchased) delete out.purchased;
    if (!out.region || isDigital(out)) delete out.region;
    if (isDigital(out)) { out.package = []; delete out.code; delete out.codeRedeemed; }
    if (!out.code) { delete out.code; delete out.codeRedeemed; }
    return out;
  };
  const others = film.copies.map((x) => (x.id.startsWith("s") ? { ...x, id: newId() } : x));
  const save = () => {
    const list = isNew ? [...others, clean(c)] : film.copies.map((x) => (x.id === copy.id ? clean(c) : x.id.startsWith("s") ? { ...x, id: newId() } : x));
    onSave(list);
  };
  const remove = () => onSave(film.copies.filter((x) => x.id !== copy.id).map((x) => (x.id.startsWith("s") ? { ...x, id: newId() } : x)));
  const Chips = ({ k, opts, allowNone }) => (
    <div className="tag-row">
      {opts.map((o) => (
        <button key={o} type="button" className={"chip" + (c[k] === o ? " on" : "")} aria-pressed={c[k] === o}
          onClick={() => set(k, c[k] === o && allowNone ? "" : o)}>{o}</button>
      ))}
    </div>
  );
  return (
    <Sheet title={isNew ? "Add a copy" : "Edit copy"} onClose={onClose} tall
      left={<button className="left" onClick={onClose}>Cancel</button>}
      right={<button className="right" onClick={save}>Save</button>}
      foot={!isNew && <button className="btn btn-outline" style={{ color: "var(--danger)" }} onClick={remove}>Delete this copy</button>}>
      <div className="muted" style={{ fontSize: 14, marginTop: -4 }}>{film.name} ({film.year})</div>
      <div><span className="field-label">Format</span><Chips k="format" opts={FORMATS.filter((x) => !/^Digital/.test(x))} allowNone /></div>
      {isDigital(c) ? null : (
        <div>
          <span className="field-label">Package <span className="muted">· pick all that apply</span></span>
          <div className="tag-row">
            {PACKAGES.map((o) => {
              const on = o === "Standard" ? !c.package.length : c.package.includes(o);
              const toggle = () => set("package", o === "Standard" ? [] : PACKAGES.filter((p) => p !== "Standard" && (p === o ? !on : c.package.includes(p))));
              return <button key={o} type="button" className={"chip" + (on ? " on" : "")} aria-pressed={on} onClick={toggle}>{o}</button>;
            })}
          </div>
        </div>
      )}
      <div>
        <span className="field-label">Label or distributor</span>
        <div className="tag-row">
          {(() => {
            const pool = c.label && !labels.includes(c.label) ? [c.label, ...labels] : labels;
            const shown = allLabels ? pool : pool.filter((l, i) => i < 12 || l === c.label);
            return (
              <>
                {shown.map((l) => (
                  <button key={l} type="button" className={"chip" + (c.label === l ? " on" : "")} aria-pressed={c.label === l} onClick={() => set("label", c.label === l ? "" : l)}>{l}</button>
                ))}
                {!allLabels && pool.length > shown.length && <button type="button" className="chip" style={{ color: "var(--accent-text)" }} onClick={() => setAllLabels(true)}>All {pool.length}</button>}
              </>
            );
          })()}
          {newLabel == null ? (
            <button type="button" className="chip chip-x" style={{ color: "var(--accent-text)", borderStyle: "dashed" }} onClick={() => setNewLabel("")}><Icon d={I.plus} size={13} sw={2.6} />New label</button>
          ) : (
            <form style={{ display: "flex" }} onSubmit={(e) => { e.preventDefault(); e.currentTarget.querySelector("input").blur(); }}>
              <input id="copy-label" className="field" style={{ height: 32, width: 190, fontSize: 15 }} value={newLabel} onChange={(e) => setNewLabel(e.target.value)} autoFocus maxLength={40}
                placeholder="e.g. Powerhouse Films" aria-label="New label name"
                onBlur={() => { const n = canonicalLabel(newLabel.trim().replace(/\s+/g, " ")); if (n) { onNewLabel(n); set("label", n); } setNewLabel(null); }} />
            </form>
          )}
        </div>
      </div>
      {isDigital(c) ? null : <div><span className="field-label">Region</span><Chips k="region" opts={REGIONS} allowNone /></div>}
      {c.format && !isDigital(c) && (
        <div>
          <span className="field-label">Digital code in the case</span>
          <div className="tag-row">
            <Chips k="code" opts={CODE_QUALITIES} allowNone />
            {c.code && (
              <button type="button" className={"chip" + (c.codeRedeemed ? " on" : "")} aria-pressed={!!c.codeRedeemed} onClick={() => set("codeRedeemed", !c.codeRedeemed)}>
                {c.codeRedeemed ? "Redeemed" : "Not redeemed"}
              </button>
            )}
          </div>
        </div>
      )}
      <div style={{ display: "flex", gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <label className="field-label" htmlFor="copy-date">Bought on</label>
          <input id="copy-date" className="field" type="date" value={c.purchased || ""} onChange={(e) => set("purchased", e.target.value)} />
        </div>
        <div style={{ width: 120, flexShrink: 0 }}>
          <label className="field-label" htmlFor="copy-price">Price paid</label>
          <input id="copy-price" className="field" inputMode="decimal" value={c.price} onChange={(e) => set("price", e.target.value)} placeholder="$34.99" />
        </div>
      </div>
      <div>
        <label className="field-label" htmlFor="copy-note">Note</label>
        <input id="copy-note" className="field" value={c.note || ""} onChange={(e) => set("note", e.target.value)} placeholder="Spine #1127, slipcover, signed…" />
      </div>
    </Sheet>
  );
}
const MATCH_FIELDS = ["tmdb", "runtime", "genres", "directors", "dop", "music", "cast", "countries", "lang", "keywords", "collection", "poster", "backdrop", "logo"];
export function DetailsSheet({ film, onUpdate, onClose }) {
  const [rating, setRating] = useState(film.ratingSet ? String(film.rating ?? "none") : "lb");
  const [q, setQ] = useState(film.name);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!searching || q.trim().length < 2) return;
    let dead = false;
    const t = setTimeout(() => {
      tmdb("/search/movie", { query: q.trim() }).then((r) => !dead && setResults((r.results || []).slice(0, 8))).catch((e) => !dead && setError(e.message));
    }, 300);
    return () => { dead = true; clearTimeout(t); };
  }, [q, searching]);

  const saveRating = (v) => {
    setRating(v);
    onUpdate(film.key, { rating: v === "lb" ? undefined : v === "none" ? null : parseFloat(v) });
  };
  const pick = async (r) => {
    setBusy(true); setError("");
    try {
      const d = await tmdb(`/movie/${r.id}`, { append_to_response: "credits,images,keywords", include_image_language: "en,null" });
      const shaped = shapeTmdbMovie(d);
      const match = Object.fromEntries(MATCH_FIELDS.map((k) => [k, shaped[k] ?? null]));
      onUpdate(film.key, { match, poster: undefined });
      onClose();
    } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Sheet title="Edit details" onClose={onClose} tall>
      <div>
        <label className="field-label" htmlFor="rating-sel">Your rating</label>
        <select id="rating-sel" className="field" value={rating} onChange={(e) => saveRating(e.target.value)}>
          <option value="lb">{film.lbRating != null ? `From Letterboxd (${film.lbRating} stars)` : "From Letterboxd (not rated)"}</option>
          {[5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5].map((r) => <option key={r} value={String(r)}>{r} stars</option>)}
          <option value="none">Not rated</option>
        </select>
      </div>
      <div>
        <span className="field-label">Film data</span>
        <div className="list-row" style={{ borderTop: "0.5px solid var(--rule)" }}>
          <span className="grow" style={{ whiteSpace: "normal" }}>
            Matched to TMDB #{film.tmdb || "none"}{film.directors[0] ? ` · ${film.directors[0]}` : ""}{film.runtime ? ` · ${runtimeLabel(film.runtime)}` : ""}
          </span>
        </div>
        <div style={{ display: "flex", gap: 18, marginTop: 10 }}>
          {!searching && <button className="link" onClick={() => setSearching(true)}>Wrong film? Fix the match</button>}
          {film.matched && <button className="link" onClick={() => { onUpdate(film.key, { match: undefined, poster: undefined }); onClose(); }}>Undo my fix</button>}
        </div>
      </div>
      {searching && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <input className="field" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search TMDB" autoFocus />
          {(results || []).map((r) => (
            <button key={r.id} className="result" disabled={busy} onClick={() => pick(r)}>
              <Poster path={r.poster_path} title={r.title} size="w92" />
              <div style={{ minWidth: 0 }}>
                <div className="t">{r.title}</div>
                <div className="s">{(r.release_date || "").slice(0, 4) || "Year unknown"}{r.id === film.tmdb ? " · current match" : ""}</div>
              </div>
            </button>
          ))}
          {results && results.length === 0 && <div className="muted" style={{ fontSize: 14 }}>No matches on TMDB.</div>}
        </div>
      )}
      {error && <div style={{ color: "var(--danger)", fontSize: 14 }}>{error}</div>}
      <p className="foot">Your title, year, copies, tags and notes stay as they are. Only the poster, credits and other TMDB data change.</p>
    </Sheet>
  );
}
function StreamingLike({ film, films, ix }) {
  const [services] = useServices();
  const [items, setItems] = useState(() => peekLike(film.tmdb, services));
  const [state, setState] = useState(items ? "done" : "idle");
  const run = async (fresh = false) => {
    setState("loading");
    try {
      const seen = await loadSeen();
      const owned = new Set(films.map((f) => f.tmdb).filter(Boolean));
      const out = await streamingLike({
        tmdb, ix, anchorId: film.tmdb, owned, services, fresh,
        seen: (name, year) => seen.has(name.toLowerCase() + "|" + year), taste: tasteModel(films),
      });
      setItems(out); setState("done");
    } catch { setState("error"); }
  };
  return (
    <section className="like-stream">
      <div className="stat-head" style={{ marginBottom: 4 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Streaming, like this</h2>
        {state === "done" && <button className="link" style={{ fontSize: 14 }} onClick={() => run(true)}>Refresh</button>}
      </div>
      {state === "idle" && (
        <button className="btn btn-outline like-go" onClick={() => run()}>Find films like this you can stream</button>
      )}
      {state === "loading" && <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>Looking through what's streaming{services.length ? " on your services" : ""}…</div>}
      {state === "error" && <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>Couldn't reach TMDB. <button className="link" style={{ fontSize: 14 }} onClick={() => run()}>Try again</button></div>}
      {state === "done" && items && items.length === 0 && (
        <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>Nothing you haven't seen is streaming{services.length ? " on your services" : ""} that's close enough to this one.</div>
      )}
      {state === "done" && items && items.map((x) => (
        <a key={x.key} className="film-row" style={{ padding: "6px 0", textDecoration: "none", color: "inherit" }}
          href={x.stream?.link || `https://www.themoviedb.org/movie/${x.tmdb}/watch`} target="_blank" rel="noopener noreferrer">
          <Poster path={x.posterPath} title={x.name} size="w92" className="thumb" />
          <span className="body">
            <span className="title">{x.name} <span className="muted tnum" style={{ fontSize: 14 }}>{x.year}</span></span>
            <span className="meta"><span className="who">{x.why}{x.liked ? " · your kind of thing" : ""}</span></span>
            <span className="meta accent"><span className="who">{streamLine(x.stream)}</span></span>
          </span>
        </a>
      ))}
    </section>
  );
}
function TrailerLink({ tmdbId }) {
  const key = useTrailer(tmdbId);
  if (!key) return null;
  return (
    <a className="trailer-link" href={"https://www.youtube.com/watch?v=" + key} target="_blank" rel="noopener noreferrer">
      <Icon d={I.play} size={12} sw={0} fill="currentColor" />Trailer
    </a>
  );
}
export function ScoreLine({ tmdbId, className = "critics" }) {
  const s = useScore(tmdbId);
  if (!s) return null;
  const bits = scoreBits(s);
  if (!bits.length) return null;
  return (
    <div className={className + " tnum"} aria-label="Critic scores">
      {bits.map(([k, v]) => <span key={k}><i>{k}</i> {v}</span>)}
    </div>
  );
}
function Synopsis({ film, onUpdate }) {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    overviewState.subs.add(f);
    return () => overviewState.subs.delete(f);
  }, []);
  useEffect(() => { if (film.tmdb) fetchOverview(film.tmdb); }, [film.tmdb]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  useEffect(() => { setOpen(false); setEditing(false); }, [film.key]);

  const fromTmdb = film.tmdb ? overviewFresh(String(film.tmdb))?.t || "" : "";
  const loading = !!film.tmdb && !overviewFresh(String(film.tmdb)) && overviewState.inflight.has(String(film.tmdb));
  const mine = (film.synopsis || "").trim();
  const text = mine || fromTmdb;
  const startEdit = () => { setDraft(text); setEditing(true); };
  const save = () => {
    const v = draft.trim();
    // Saving TMDB's own words back unchanged isn't an override; leave the film on TMDB's.
    onUpdate(film.key, { synopsis: v && v !== fromTmdb ? v : undefined });
    setEditing(false);
  };

  if (editing) {
    return (
      <section>
        <label className="section-label" htmlFor="synopsis">Synopsis</label>
        <textarea id="synopsis" className="notes" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus
          placeholder="What it's about, in your words" />
        <div style={{ display: "flex", gap: 22, alignItems: "center", marginTop: 8 }}>
          <button className="link" onClick={save}>Save</button>
          <button className="link" style={{ color: "var(--label-2)" }} onClick={() => setEditing(false)}>Cancel</button>
          {mine && fromTmdb && <button className="link" style={{ color: "var(--label-2)" }} onClick={() => { onUpdate(film.key, { synopsis: undefined }); setEditing(false); }}>Use TMDB's</button>}
        </div>
      </section>
    );
  }
  if (!text) {
    if (loading) return <div className="muted" style={{ fontSize: 14 }}>Loading synopsis…</div>;
    return (
      <div className="muted" style={{ fontSize: 14 }}>
        No synopsis yet. <button className="link" style={{ fontSize: 14 }} onClick={startEdit}>Write one</button>
      </div>
    );
  }
  const long = text.length > 230;
  return (
    <section>
      <p className={"synopsis" + (long && !open ? " clamp" : "")}>{text}</p>
      <div style={{ display: "flex", gap: 22, alignItems: "center", marginTop: 6 }}>
        {long && <button className="link" style={{ fontSize: 14 }} onClick={() => setOpen(!open)}>{open ? "Less" : "More"}</button>}
        <button className="link" style={{ fontSize: 14, color: "var(--label-2)" }} onClick={startEdit}>{mine ? "Edit your synopsis" : "Edit"}</button>
      </div>
    </section>
  );
}
