// The Library: the poster wall, search, sort, filters, fade-watched, and person/label lists.
import { yearsSince, thisYear, dayDiff, stars, store, textMatch, closest } from "../lib.js";
import { FORMATS, PACKAGES, pkgsOf } from "../data/copies.js";
import { seasonOptions } from "../data/seasons.js";
import { THEMES, feelOptions } from "../data/shelves.js";
import { countryName } from "../data/countries.js";
import { usePref, useStored, useHiddenTags } from "../data/prefs.js";
import { useShelfTest } from "../data/collection.js";
import { pinsFor, pinKey, pinnedOptions } from "../data/pins.js";
import { byColor, usePosterColors } from "../services/poster-colors.js";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { preloadFilm } from "../services/images.js";
import { Icon, I } from "../components/Icon.jsx";
import { Poster, Banner, PersonPhoto } from "../components/Poster.jsx";
import { PinRow } from "../components/PinRow.jsx";
import { JumpNav } from "../components/controls.jsx";
import { useBodyLock, Sheet, stillMount } from "../components/Sheet.jsx";
import { peopleCache } from "../services/film-info.js";
import { Flow } from "./Flow.jsx";
import { createPortal } from "react-dom";
import { FilmTable } from "./FilmTable.jsx";
import { BulkBar } from "./BulkBar.jsx";
import { useSwipeBack, useWide } from "../hooks.js";
import { stackClass, BackBar } from "../components/StackPage.jsx";

// One filter model: OR within a group (except Feel, which is AND), AND across groups. The chip row only shows shortcuts into it.
const byCount = (lists) => {
  const m = new Map();
  lists.forEach((l) => [...new Set(l)].forEach((v) => m.set(v, (m.get(v) || 0) + 1)));
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((x) => x[0]);
};
const GENRE_NAMES = { "Science Fiction": "Sci-fi" };
// Groups that get long show their biggest few, with an "All N" to open the rest.
const GROUP_CAP = { label: 10, genre: 12, theme: 10, feel: 8, season: 8, country: 8, director: 10 };
const libGroups = (films, hiddenTags, feels, seasons) => {
  const has = (fn) => (f) => f.copies.some(fn);
  const formats = FORMATS.filter((x) => films.some(has((c) => c.format === x)));
  const pkgs = PACKAGES.filter((x) => x !== "Standard" && films.some(has((c) => pkgsOf(c).includes(x))));
  const labels = byCount(films.map((f) => f.copies.map((c) => c.label).filter(Boolean)));
  const atLeast = (n, lists) => { const all = byCount(lists); return all.filter((v) => lists.filter((l) => l.includes(v)).length >= n); };
  const decades = [...new Set(films.map((f) => Math.floor(f.yearNum / 10) * 10).filter(Boolean))].sort((a, b) => b - a);
  const genres = atLeast(2, films.map((f) => f.genres));
  const countries = atLeast(2, films.map((f) => f.countries));
  const directors = atLeast(2, films.map((f) => f.directors));
  return [
    ["format", "Format", [
      ...formats.map((x) => [x, x, has((c) => c.format === x)]),
      ...(films.some((f) => f.digital) ? [["digital", "Digital", (f) => !!f.digital]] : []),
      ...(films.some((f) => f.unredeemed) ? [["unredeemed", "Unredeemed code", (f) => f.unredeemed]] : []),
      ["none", "Not filled in", (f) => !f.copies.some((c) => c.format) && !f.digital],
    ]],
    ["package", "Packaging", pkgs.map((x) => [x, x, has((c) => pkgsOf(c).includes(x))])],
    ["label", "Distributor", labels.map((x) => [x, x, has((c) => c.label === x)])],
    ["decade", "Decade", decades.map((d) => [String(d), d + "s", (f) => f.yearNum >= d && f.yearNum < d + 10])],
    ["genre", "Genre", genres.map((g) => [g, GENRE_NAMES[g] || g, (f) => f.genres.includes(g)])],
    ["theme", "Theme", THEMES.map(([k, l]) => [k, l, (f) => f.themes.includes(k), films.filter((f) => f.themes.includes(k)).length]).filter((o) => o[3] > 0).sort((a, b) => b[3] - a[3]).map(([k, l, t]) => [k, l, t])],
    ["feel", "Feel", feelOptions(feels, (t) => films.some(t))],
    ["season", "Season", seasonOptions(seasons, (t) => films.some(t))],
    ["country", "Country & language", [
      ...countries.map((c) => [c, countryName(c), (f) => f.countries.includes(c)]),
      ["foreign", "Not in English", (f) => f.lang && f.lang !== "en"],
    ]],
    ["director", "Director", directors.map((d) => [d, d, (f) => f.directors.includes(d)])],
    ["shelf", "Collection", [
      ["recent", "Recently added", (f) => f.recentRank <= 30],
      ["special", "Special editions", (f) => f.special],
      ["multi", "More than one copy", (f) => f.copies.length > 1],
      ["added", "Added in the app", (f) => !!f.userAdded],
      ...(hiddenTags.includes("sell") ? [] : [["sell", "Marked to sell", (f) => f.tags.includes("sell")]]),
    ]],
    ["watch", "Watching", [
      ["five", "5 stars", (f) => f.rating === 5],
      ["four", "4 stars and up", (f) => (f.rating ?? 0) >= 4],
      ...(hiddenTags.includes("comfort") ? [] : [["comfort", "Comfort", (f) => f.tags.includes("comfort")]]),
      ...(hiddenTags.includes("hidden") ? [] : [["gem", "Gem", (f) => f.tags.includes("hidden")]]),
      ["never", "Never logged", (f) => !f.lastWatched],
      ["dusty", "Not seen in 2+ years", (f) => f.lastWatched && yearsSince(f.lastWatched) > 2],
    ]],
    ["length", "Runtime", [
      ["u100", "Under 100 min", (f) => f.runtime && f.runtime < 100],
      ["u120", "Under 2 hours", (f) => f.runtime && f.runtime < 120],
      ["epic", "2½ hours+", (f) => f.runtime >= 150],
    ]],
  ].filter((g) => g[2].length);
};
// Selected options that still exist (a deleted tag or label quietly drops out).
const activeOpts = (groups, sel) => groups.map(([g, name, opts]) => [g, name, opts.filter((o) => (sel[g] || []).includes(o[0]))]).filter((x) => x[2].length);
// Feel is the one group that narrows: pick Dialogue and Dread and you get films with both. Every other group widens (any of).
const selTest = (active, skip) => (f) => active.every(([g, , opts]) => g === skip || (g === "feel" ? opts.every((o) => o[2](f)) : opts.some((o) => o[2](f))));
// Fade watched: posters dim by how recently you've watched them, so what's due a watch stands out.
// "recent" (the default) is a gradient: last month nearly gone, two years+ or never at full strength.
// "ever" and "year" are the blunt Letterboxd-style versions. The eye button in the Library flips it on/off.
export const FADE_MODES = [["off", "Off"], ["recent", "By how recently"], ["ever", "Watched ever"], ["year", "Watched this year"]];
const FADE_DUE = { recent: "due", ever: "unseen", year: "to go" };
export function useFade() {
  const [fade, setFade] = usePref("shelf-fade", "off");
  const [lastMode, setLastMode] = usePref("shelf-fade-mode", "recent");
  const yr = String(thisYear());
  // Returns how visible a poster should be (null = full strength, not faded).
  const level = fade === "ever" ? (f) => (f.lastWatched ? 0.26 : null)
    : fade === "year" ? (f) => (f.views.some((v) => v.startsWith(yr)) || (f.lastWatched || "").startsWith(yr) ? 0.26 : null)
    : fade === "recent" ? (f) => {
      if (!f.lastWatched) return null;
      const d = dayDiff(f.lastWatched);
      return d <= 30 ? 0.18 : d <= 90 ? 0.3 : d <= 180 ? 0.45 : d <= 365 ? 0.65 : d <= 730 ? 0.85 : null;
    }
    : null;
  const toggle = () => (fade === "off" ? setFade(lastMode) : setFade("off"));
  const choose = (m) => { setFade(m); if (m !== "off") setLastMode(m); };
  return { fade, seen: level, due: FADE_DUE[fade], toggle, choose };
}
const fadeProps = (seen, f) => { const v = seen && seen(f); return v == null || v === false ? {} : { className: "seen", style: { "--fade": v } }; };
export const SORTS = {
  az: ["Title A–Z", (a, b) => a.sortKey.localeCompare(b.sortKey)],
  newest: ["Newest", (a, b) => b.yearNum - a.yearNum || a.sortKey.localeCompare(b.sortKey)],
  oldest: ["Oldest", (a, b) => a.yearNum - b.yearNum || a.sortKey.localeCompare(b.sortKey)],
  rating: ["Top rated", (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || a.sortKey.localeCompare(b.sortKey)],
  recent: ["Recently added", (a, b) => b.recency - a.recency],
  long: ["Longest runtime", (a, b) => (b.runtime || 0) - (a.runtime || 0)],
  // Watch order: most recent first (never-watched last), or the reverse for what's gone longest without a watch.
  watched: ["Recently watched", (a, b) => (b.lastWatched || "").localeCompare(a.lastWatched || "") || a.sortKey.localeCompare(b.sortKey), "Recent watches"],
  overdue: ["Longest since watched", (a, b) => (a.lastWatched ? 1 : 0) - (b.lastWatched ? 1 : 0) || (a.lastWatched || "").localeCompare(b.lastWatched || "") || a.sortKey.localeCompare(b.sortKey), "Longest since"],
  color: ["Color: warm to cool", byColor(1), "Warm to cool"],
  colorcool: ["Color: cool to warm", byColor(-1), "Cool to warm"],
};
// Sorts that split into sections, for the jump rail and the list's headings: a section's id, its name on the rail, its heading, and how it's read out.
const SECTIONS = {
  az: { of: (f) => f.letter, rail: (l) => l, head: (l) => l, say: (l) => l },
  rating: { roomy: true, of: (f) => f.rating || 0, rail: (r) => (r ? (r >= 1 ? Math.floor(r) : "") + (r % 1 ? "½" : "") + "★" : "–"), head: (r) => (r ? stars(r) : "Unrated"), say: (r) => (r ? `${r} star${r === 1 ? "" : "s"}` : "unrated") },
};
// Cover Flow has the room for decades too.
const decade = (f) => Math.floor(f.yearNum / 10) * 10, byDecade = { of: decade, rail: (d) => "’" + String(d).slice(2) };
const FLOW_SECTIONS = { ...SECTIONS, newest: byDecade, oldest: byDecade };
// The Library's views: id, name (also in Preferences), icon.
export const LIBRARY_VIEWS = [["wall", "Poster wall", I.wall], ["list", "List", I.list], ["flow", "Cover Flow", I.flow]];
// The sort menu, labelled with the order the list is in now (`shown`, when that isn't the one you chose).
const SortPick = ({ value, shown = value, onChange }) => (
  <label className="sort">
    {SORTS[shown][2] || SORTS[shown][0]}<Icon d={I.down} size={12} sw={2.6} />
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Sort by">
      {Object.entries(SORTS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
    </select>
  </label>
);
const isColorSort = (k) => k === "color" || k === "colorcool";
export function Library({ films: allFilms, pins: allPins, onPin, onPinOrder, feels, seasons, onOpen, onAdd, searchFocus, onFocused, reset, searchSlot, filterSlot, onTyping, labels, tags, onBulk }) {
  const wide = useWide();
  // Preferences: digital-only films and films tagged Sell can stay out of the Library unless you go looking.
  const counts = useShelfTest();
  const [sel, setSel] = useState({});
  const wantsDigital = (sel.format || []).includes("digital");
  const wantsSell = (sel.shelf || []).includes("sell");
  const onShow = useCallback((digital, sell) => allFilms.filter((f) => counts(f, digital, sell)), [allFilms, counts]);
  const films = useMemo(() => onShow(wantsDigital, wantsSell), [onShow, wantsDigital, wantsSell]);
  // What the wall would hold with one more filter on: picking Digital or Sell is what brings those films out.
  const withOption = useCallback((g, k) => (g === "format" && k === "digital" ? onShow(true, wantsSell) : g === "shelf" && k === "sell" ? onShow(wantsDigital, true) : films), [onShow, films, wantsDigital, wantsSell]);
  const [hiddenTags] = useHiddenTags();
  const groups = useMemo(() => libGroups(allFilms, hiddenTags, feels, seasons), [allFilms, hiddenTags, feels, seasons]);
  const active = useMemo(() => activeOpts(groups, sel), [groups, sel]);
  const nActive = active.reduce((n, g) => n + g[2].length, 0);
  const toggle = (g, k) => setSel((s) => {
    const cur = s[g] || [];
    return { ...s, [g]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k] };
  });
  const isOn = (g, k) => (sel[g] || []).includes(k);
  const pinned = useMemo(() => pinnedOptions("library", groups, allPins), [groups, allPins]);
  const [filtering, setFiltering] = useState(false);
  useBodyLock(filtering);
  const [q, setQ] = useState("");
  const byRecent = isOn("shelf", "recent");
  const [sortPref, setSort] = usePref("shelf-sort", "az");
  const sort = SORTS[sortPref] ? sortPref : "az";
  const [view, changeView] = usePref("shelf-libview", "wall");
  const [cols, setCols] = usePref("shelf-wallcols", 4);
  const flowing = view === "flow";
  const changeCols = (n) => setCols(Math.max(2, Math.min(6, n)));
  const pinch = useRef(null);
  const onTouchStart = (e) => {
    if (e.touches.length === 2) pinch.current = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  };
  const onTouchMove = (e) => {
    if (pinch.current == null || e.touches.length !== 2) return;
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    if (d / pinch.current > 1.25) { changeCols(cols - 1); pinch.current = d; }
    else if (d / pinch.current < 0.8) { changeCols(cols + 1); pinch.current = d; }
  };
  const onTouchEnd = (e) => { if (e.touches.length < 2) pinch.current = null; };
  const listTop = useRef(null);
  const inputRef = useRef(null);
  // Films ticked in the laptop's list. They stay ticked when a filter hides them: filling in a format takes a film out of "Not filled in".
  const [picked, setPicked] = useState(() => new Set());
  const pickedFilms = useMemo(() => (picked.size ? allFilms.filter((f) => picked.has(f.key)) : []), [allFilms, picked]);
  const table = view === "list" && wide;
  useEffect(() => { if (searchFocus) { inputRef.current?.focus(); onFocused(); } }, [searchFocus]);
  // On a laptop "/" goes to the search box, from any tab.
  useEffect(() => {
    if (!wide) return;
    const on = (e) => { if (e.key === "/" && !e.target.closest("input, textarea, select") && !document.querySelector(".scrim, .press-scrim")) { e.preventDefault(); inputRef.current?.select(); } };
    document.addEventListener("keydown", on);
    return () => document.removeEventListener("keydown", on);
  }, [wide]);
  // Library tab tapped while open: back to the untouched Library.
  useEffect(() => { if (reset) { setQ(""); setSel({}); setFiltering(false); setPicked(new Set()); inputRef.current?.blur(); } }, [reset]);

  const colorProgress = usePosterColors(films, isColorSort(sort) && !byRecent);
  const { seen, due, toggle: toggleFade } = useFade();
  // Nothing on the whole shelf matches what you typed: the closest spellings instead.
  const [found, near] = useMemo(() => {
    const query = textMatch(q);
    if (!query) return [films, false];
    const names = (f) => [f.name, ...f.directors, ...f.cast, ...f.dop, ...f.music];
    const hits = films.filter((f) => f.year === q.trim() || query(...names(f)));
    return hits.length ? [hits, false] : [closest(films, q, names), true];
  }, [films, q]);
  const list = useMemo(() => found.filter(selTest(active)).sort(SORTS[byRecent ? "recent" : sort][1]), [found, active, sort, byRecent, colorProgress]);
  const split = byRecent ? null : SECTIONS[sort];
  const sections = useMemo(() => {
    if (!split) return [{ id: "all", films: list }];
    const out = [];
    list.forEach((f) => {
      const id = split.of(f), g = out[out.length - 1];
      if (g && g.id === id) g.films.push(f); else out.push({ id, films: [f] });
    });
    return out;
  }, [list, split]);

  const search = (
    <label className={"search" + (!wide && flowing && !q ? " tucked" : "")}>
      <Icon d={I.search} size={16} sw={2.2} />
      <input ref={inputRef} type="search" value={q} onChange={(e) => { setQ(e.target.value); if (wide) onTyping(); }} placeholder={wide ? "Search the library" : "Title, year or anyone in the credits"} aria-label="Search the library" />
      {q && <button onClick={() => setQ("")} aria-label="Clear search" style={{ color: "var(--label-2)", display: "grid" }}><Icon d={I.close} size={14} sw={2.4} /></button>}
      {wide && !q && <kbd>/</kbd>}
    </label>
  );
  return (
    <>
      {searchSlot && createPortal(search, searchSlot)}
      {filterSlot && createPortal(<SideFilters films={films} withOption={withOption} groups={groups} isOn={isOn} active={active} onToggle={toggle} onReset={() => setSel({})} />, filterSlot)}
      <div className="page lib-page">
        <div className="page-head">
          <h1>Library</h1>
          <div style={{ display: "flex", gap: 4 }}>
            {flowing
              ? !wide && <button className="icon-btn" onClick={() => inputRef.current.focus()} aria-label="Search"><Icon d={I.search} size={22} sw={1.9} /></button>
              : (
                <button className={"icon-btn fade-btn" + (seen ? " on" : "")} onClick={toggleFade} aria-pressed={!!seen}
                  aria-label={seen ? "Stop fading watched films" : "Fade watched films"}>
                  <Icon d={I.eye} size={22} sw={1.9} />
                </button>
              )}
            <span className="density views" role="group" aria-label="View">
              {LIBRARY_VIEWS.map(([k, l, ic]) => (
                <button key={k} className={view === k ? "on" : ""} aria-pressed={view === k} onClick={() => changeView(k)} aria-label={"Show as " + (k === "flow" ? l : l.toLowerCase())}><Icon d={ic} size={19} sw={1.9} /></button>
              ))}
            </span>
            <button className="icon-btn" onClick={onAdd} aria-label="Add a film"><Icon d={I.plus} size={24} sw={2.2} /></button>
          </div>
        </div>
        {!wide && search}
        {!wide && <PinRow surface="library" label="Pinned filters" groups={groups} pinned={pinned} isOn={isOn} onToggle={toggle} onPin={onPin} onPinOrder={onPinOrder} />}
        <div className="lib-bar">
          {!wide && <button className={"chip chip-x filter-btn" + (nActive ? " active" : "")} onClick={() => setFiltering(true)} aria-label={nActive ? `Filter, ${nActive} on` : "Filter"}>
            <Icon d={I.sliders} size={15} sw={2} />Filter{nActive > 0 && <span className="count tnum">{nActive}</span>}
          </button>}
          <span className="lib-count tnum">
            {colorProgress ? `Colors ${colorProgress.done}/${colorProgress.of}` : seen ? `${list.filter((f) => seen(f) == null).length} ${due}` : list.length === films.length ? `${list.length} films` : `${list.length} of ${films.length}`}
            {nActive > 0 && <button className="link" onClick={() => setSel({})}>Clear</button>}
          </span>
          {view === "wall" && (wide || nActive === 0) && (
            <span className="density" role="group" aria-label="Poster size">
              {[["Large", 3], ["Medium", 4], ["Small", 5]].map(([l, n]) => (
                <button key={n} className={cols === n ? "on" : ""} aria-pressed={cols === n} onClick={() => changeCols(n)} aria-label={l + " posters"}>
                  <i style={{ width: 4 + (6 - n) * 2, height: 6 + (6 - n) * 3 }} />
                </button>
              ))}
            </span>
          )}
          <SortPick value={sort} shown={byRecent ? "recent" : sort} onChange={setSort} />
        </div>
      </div>

      {flowing && list.length > 0 && <Flow films={list} split={byRecent ? null : FLOW_SECTIONS[sort]} onOpen={onOpen} reset={reset} />}
      {!flowing && <div ref={listTop} aria-hidden="true" style={{ height: 1, marginTop: 7 }} />}
      <div>
        {near && list.length > 0 && <p className="near" role="status">Nothing matches "{q.trim()}" exactly. Closest on your shelf:</p>}
        {list.length === 0 && (
          <div className="empty">
            No films match{q.trim() ? ` "${q.trim()}"` : ""}.
            <div style={{ marginTop: 12, display: "flex", gap: 18, justifyContent: "center" }}>
              {(q || nActive > 0) && <button className="link" onClick={() => { setQ(""); setSel({}); }}>{!q ? "Clear filters" : nActive ? "Clear search and filters" : "Clear search"}</button>}
              <button className="link" onClick={onAdd}>Add a film</button>
            </div>
          </div>
        )}
        {view === "wall" && list.length > 0 && (
          <div className="wall" style={{ "--cols": cols }} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}>
            {sections.flatMap((g) => g.films.map((f, i) => (
              <button key={f.key} data-key={f.key} {...fadeProps(seen, f)} id={split && i === 0 ? "L-" + g.id : undefined} onPointerDown={() => preloadFilm(f)} onClick={(e) => onOpen(f, e)} aria-label={`${f.name} (${f.year})`}>
                <Poster path={f.posterPath} title={f.name} size={cols >= 5 && !wide ? "w185" : "w342"} />
              </button>
            )))}
          </div>
        )}
        {table && list.length > 0 && <FilmTable list={list} picked={picked} onPicked={setPicked} sections={sections} split={split} sort={byRecent ? "recent" : sort} onSort={setSort} seen={seen} onOpen={onOpen} />}
        {view === "list" && !wide && sections.map((g) => (
          <div key={g.id}>
            {split && <div className="letter" id={"L-" + g.id}>{split.head(g.id)}</div>}
            {g.films.map((f) => (
              <button key={f.key} data-key={f.key} className={"film-row" + (seen && seen(f) != null ? " seen" : "")} style={seen && seen(f) != null ? { "--fade": Math.max(0.35, seen(f)) } : undefined} onPointerDown={() => preloadFilm(f)} onClick={(e) => onOpen(f, e)}>
                <Poster path={f.posterPath} title={f.name} size="w92" className="thumb" />
                <span className="body">
                  <span className="title">{f.name}</span>
                  <span className="meta tnum">
                    <span>{f.year}</span>
                    {f.directors[0] && <span className="who">{f.directors[0]}</span>}
                    {f.rating != null && <span className="accent rating">{stars(f.rating)}</span>}
                    {f.badges.slice(0, 1).map((b) => <span key={b} className="badge">{b}</span>)}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>

      {table && <BulkBar films={pickedFilms} hidden={pickedFilms.length && pickedFilms.length - list.filter((f) => picked.has(f.key)).length} labels={labels} tags={tags} feels={feels} seasons={seasons} onEdit={onBulk} onClear={() => setPicked(new Set())} />}

      {filtering && (
        <LibraryFilter films={films} withOption={withOption} groups={groups} isOn={isOn} active={active}
          onToggle={toggle} onReset={() => setSel({})} onClose={() => setFiltering(false)} pins={pinsFor(allPins, "library")} />
      )}

      {split && !flowing && list.length > 40 && sections.length > 1 && (
        <JumpRail key={sort} split={split} sections={sections} listTop={listTop} />
      )}
    </>
  );
}
// The jump rail (letters, or stars in Top rated) only appears once the header has scrolled away, so it never sits
// on the controls. It keeps that to itself: in the Library's own state, crossing the header redrew the whole wall mid-scroll.
function JumpRail({ split, sections, listTop }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = listTop.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setOn(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const jump = (id) => document.getElementById("L-" + id)?.scrollIntoView({ block: "start" });
  return (
    <nav className={"rail" + (split.roomy ? " roomy" : "") + (on ? " on" : "")} aria-label="Jump to" aria-hidden={!on}>
      {sections.map((g) => <button key={g.id} onClick={() => jump(g.id)} aria-label={"Jump to " + split.say(g.id)}>{split.rail(g.id)}</button>)}
    </nav>
  );
}
// Everything you can narrow the Library by: a sheet on a phone, the sidebar on a laptop. Counts are live: each one says
// how many films you'd see if you tapped it, given everything else that's on.
const useCounts = ({ films, withOption, groups, active }) => useMemo(() => Object.fromEntries(groups.map(([g, , opts]) => {
  const others = selTest(active, g === "feel" ? null : g); // feel counts include the feels already picked, since each pick narrows
  const base = films.filter(others);
  return [g, Object.fromEntries(opts.map(([k, , t]) => { const list = withOption(g, k); return [k, (list === films ? base : list.filter(others)).filter(t).length]; }))];
})), [films, withOption, groups, active]);
// One group's chips, its biggest few until you ask for all of them.
function FilterChips({ group: [g, , opts], counts, isOn, onToggle, pins }) {
  const [all, setAll] = useState(false);
  const cap = all ? Infinity : GROUP_CAP[g] || Infinity;
  const visible = opts.filter((o, i) => i < cap || isOn(g, o[0]));
  return (
    <div className="fchips">
      {visible.map(([k, l]) => {
        const n = counts[g][k];
        return (
          <button key={k} data-pin={pins && pinKey(g, k)} className={"chip fchip" + (isOn(g, k) ? " on" : "")} aria-pressed={isOn(g, k)} disabled={!n && !isOn(g, k)} onClick={() => onToggle(g, k)}>
            {pins?.includes(pinKey(g, k)) && <Icon d={I.pin} size={12} sw={2.2} />}{l}<span className="n tnum">{n}</span>
          </button>
        );
      })}
      {opts.length > visible.length && <button className="chip fchip more" onClick={() => setAll(true)}>All {opts.length}</button>}
    </div>
  );
}
function SideFilters({ groups, isOn, active, onToggle, onReset, ...rest }) {
  const counts = useCounts({ groups, active, ...rest });
  const [open, setOpen] = useStored("shelf-side-filters", ["format", "decade", "genre"]);   // the groups left unfolded, on this device
  return (
    <>
      <div className="side-top"><span>Filters</span>{active.length > 0 && <button className="link" onClick={onReset}>Clear</button>}</div>
      {groups.map((group) => {
        const [g, name, opts] = group, on = open.includes(g), n = opts.filter((o) => isOn(g, o[0])).length;
        return (
          <section key={g} className="fgroup">
            <button className="fgroup-head" aria-expanded={on} onClick={() => setOpen(on ? open.filter((x) => x !== g) : [...open, g])}>
              <h3>{name}</h3>{n > 0 && <span className="accent tnum">{n} on</span>}<Icon d={on ? I.down : I.chev} size={12} sw={2.6} />
            </button>
            {on && <FilterChips group={group} counts={counts} isOn={isOn} onToggle={onToggle} />}
          </section>
        );
      })}
    </>
  );
}
function LibraryFilter({ films, withOption, groups, isOn, active, onToggle, onReset, onClose, pins }) {
  const shown = films.filter(selTest(active)).length;
  const counts = useCounts({ films, withOption, groups, active });
  const picked = (g, opts) => opts.filter((o) => isOn(g, o[0])).length;
  return (
    <Sheet title="Filter" onClose={onClose} tall
      left={active.length ? <button className="left" onClick={onReset}>Reset</button> : null}
      sub={<JumpNav sections={groups.map(([g, name, opts]) => ["fg-" + g, name, picked(g, opts)])} />}
      foot={<button className="btn btn-primary" onClick={onClose}>{shown ? `Show ${shown} film${shown === 1 ? "" : "s"}` : "No films match"}</button>}>
      <p className="muted pin-hint">Hold a filter to pin it under the search.</p>
      {groups.map((group) => {
        const [g, name, opts] = group, n = picked(g, opts);
        return (
          <section key={g} id={"fg-" + g} className="fgroup">
            <div className="fgroup-head">
              <h3>{name}</h3>
              {n > 1 && <span className="muted">Any of {n}</span>}
            </div>
            <FilterChips group={group} counts={counts} isOn={isOn} onToggle={onToggle} pins={pins} />
          </section>
        );
      })}
    </Sheet>
  );
}
// A list pushed onto the stack: everything on the shelf by a person, on a label, or on a Home shelf.
// It slides in and swipes back exactly like a film page, so drilling Film → Director → Film → … always
// has a way back. A person's page opens on the banner of your favorite film of theirs.
const ROLES = [["directors", "Directed"], ["dop", "Shot"], ["music", "Scored"], ["cast", "Acted in"]];
// Your top-rated film with a banner; the one watched last breaks a tie.
const favoriteOf = (list) => list.filter((f) => f.backdrop)
  .sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.lastWatched || "").localeCompare(a.lastWatched || ""))[0];
export function ListPage({ nav = "in", below = false, entry, films, backLabel, onBack, onOpen }) {
  const ref = useRef(null);
  const [mountedBelow] = useState(below || stillMount);
  useSwipeBack(ref, onBack);
  const person = entry.kind === "person" ? entry.label : null;
  const [sort, setSort] = useState(entry.sort || (person ? "oldest" : "az"));
  const colorProgress = usePosterColors(films, isColorSort(sort));
  const { seen } = useFade();
  const list = useMemo(() => films.filter(entry.test).sort(SORTS[sort][1]), [films, entry, sort, colorProgress]);
  const roles = person ? ROLES.map(([k, l]) => [l, list.filter((f) => f[k].includes(person)).length]).filter(([, n]) => n) : [];
  const rated = list.filter((f) => f.rating != null);
  const avg = rated.length > 1 ? rated.reduce((n, f) => n + f.rating, 0) / rated.length : null;
  const favorite = useMemo(() => (person ? favoriteOf(list) : null), [person, list]);
  const [cols] = useState(() => Math.max(3, Math.min(5, +store.get("shelf-wallcols") || 4)));
  return (
    <div className={stackClass(nav, below, mountedBelow, " list-page wall-page" + (favorite ? " pictured" : ""))} ref={ref} role="dialog" aria-label={entry.label} aria-hidden={below || undefined}>
      <div className="film-inner">
        <BackBar label={backLabel} onBack={onBack} />
        {favorite && (
          <div className="film-hero">
            <Banner key={favorite.backdrop} path={favorite.backdrop} pos={favorite.backdropPos} sharp />
            <span className="hero-from">{favorite.name}</span>
          </div>
        )}
        <div className="list-head">
          {person && <PersonPhoto name={person} photo={peopleCache[person]?.photo} />}
          <div className="list-title">
            <h1>{entry.label}</h1>
            <span className="director-stats tnum">
              <span><b>{list.length}</b> on your shelf</span>
              {avg != null && <span><b>{avg.toFixed(1)}★</b> your average</span>}
            </span>
            {roles.length > 1 && <span className="muted tnum list-roles">{roles.map(([l, n]) => `${l} ${n}`).join(" · ")}</span>}
          </div>
        </div>
        <div className="lib-bar list-sort">
          <span className="lib-count tnum muted">{list.length === 1 ? "1 film" : list.length + " films"}</span>
          <SortPick value={sort} onChange={setSort} />
        </div>
        {list.length === 0 ? <div className="empty">Nothing on the shelf here any more.</div> : (
          <div className="wall" style={{ "--cols": cols }}>
            {list.map((f) => (
              <button key={f.key} data-key={f.key} {...fadeProps(seen, f)} onPointerDown={() => preloadFilm(f)} onClick={() => onOpen(f)} aria-label={`${f.name} (${f.year})`}>
                <Poster path={f.posterPath} title={f.name} size={cols >= 5 ? "w185" : "w342"} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
