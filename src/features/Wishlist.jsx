// Wishlist: films to buy, with prices and store links, plus the peek sheet for films not on the shelf.
import { sortKey, store, usd } from "../lib.js";
import { Poster } from "../components/Poster.jsx";
import { useState, useMemo } from "react";
import { wantId } from "../wantlist.js";
import { useWantArt, wantArt } from "../services/art.js";
import { Icon, I } from "../components/Icon.jsx";
import { ScoreLine } from "./Film.jsx";
import { Sheet } from "../components/Sheet.jsx";

// Store links are typed or imported: only ever open them as web pages (never javascript: or data: links).
const webUrl = (u) => { const t = String(u || "").trim(); return /^https?:\/\/[^\s]+$/i.test(t) ? t : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t) ? "https://" + t : null; };
const WANT_SEGS = [["all", "All"], ["new", "New"], ["upgrade", "Upgrades"], ["set", "Sets"]];
const WANT_SORTS = {
  recent: ["Recently added", null],
  title: ["Title A–Z", (a, b) => sortKey(a.film).toLowerCase().localeCompare(sortKey(b.film).toLowerCase())],
  low: ["Price: low to high", (a, b) => (a.price ?? 1e9) - (b.price ?? 1e9)],
  high: ["Price: high to low", (a, b) => (b.price ?? -1) - (a.price ?? -1)],
  year: ["Oldest film", (a, b) => (+a.year || 9999) - (+b.year || 9999)],
};
function WantThumb({ w, path, className = "thumb" }) {
  if (w.set) return <span className={className + " set-thumb"} aria-hidden="true"><i /><i /><i /></span>;
  return <Poster path={path} title={w.film} size="w92" className={className} />;
}
export function Wishlist({ want, films, onOpenWant, onNew }) {
  const [seg, setSeg] = useState("all");
  const [sort, setSort] = useState(() => (WANT_SORTS[store.get("shelf-wantsort")] ? store.get("shelf-wantsort") : "recent"));
  const [q, setQ] = useState("");
  const [showGot, setShowGot] = useState(false);
  const owned = useMemo(() => new Map(films.map((f) => [(f.name + "|" + f.year).toLowerCase(), f])), [films]);
  const art = useWantArt(want);
  // An owned film is an upgrade when you said so, or when it came from a store list (you saved a better edition);
  // an old "new" want you now own was probably bought, so it gets flagged instead.
  const ownedOf = (w) => owned.get(wantId(w).toLowerCase());
  const kindOf = (w) => (w.set ? "set" : w.kind === "upgrade" || (ownedOf(w) && w.store) ? "upgrade" : "new");
  const tmdbOf = (w) => w.tmdb || ownedOf(w)?.tmdb || art[wantId(w)]?.tmdb || null;
  const pathOf = (w) => w.poster || owned.get(wantId(w).toLowerCase())?.posterPath || art[wantId(w)]?.poster || null;
  const open = want.filter((w) => !w.bought);
  const got = want.filter((w) => w.bought);
  const query = q.trim().toLowerCase();
  const list = open
    .filter((w) => seg === "all" || kindOf(w) === seg)
    .filter((w) => !query || [w.film, w.label, w.store, w.note].some((x) => (x || "").toLowerCase().includes(query)));
  if (WANT_SORTS[sort][1]) list.sort(WANT_SORTS[sort][1]);
  const priced = list.filter((w) => w.price != null);
  const total = priced.reduce((n, w) => n + w.price, 0);
  const counts = Object.fromEntries(WANT_SEGS.map(([k]) => [k, k === "all" ? open.length : open.filter((w) => kindOf(w) === k).length]));

  const row = (w) => {
    const kind = kindOf(w);
    return (
      <button key={wantId(w)} className={"film-row want-row" + (w.bought ? " got" : "")} onClick={() => onOpenWant(w)}>
        <WantThumb w={w} path={pathOf(w)} />
        <span className="body">
          <span className="title">{w.film}{w.year && <span className="muted tnum"> {w.year}</span>}</span>
          {w.label && <span className="meta"><span className="who">{w.label}</span></span>}
          <span className="meta tnum">
            {kind === "upgrade" && <span className="badge accent-badge">Upgrade</span>}
            {kind === "set" && <span className="badge">Set</span>}
            {kind === "new" && ownedOf(w) && !w.bought && <span className="accent">Already on your shelf</span>}
            {w.store && <span>{w.store}</span>}
            {w.price != null && <span>{usd(w.price)}</span>}
          </span>
          {!w.set && <ScoreLine tmdbId={tmdbOf(w)} className="critics small" />}
        </span>
      </button>
    );
  };

  return (
    <div className="page wish-page">
      <div className="page-head">
        <h1>Wishlist</h1>
        <button className="icon-btn" onClick={onNew} aria-label="Add a want"><Icon d={I.plus} size={24} sw={2.2} /></button>
      </div>
      <label className="search">
        <Icon d={I.search} size={16} sw={2.2} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, edition or store" aria-label="Search the wishlist" />
      </label>
      <div className="seg" role="tablist" aria-label="Show">
        {WANT_SEGS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={seg === k} className={seg === k ? "on" : ""} onClick={() => setSeg(k)}>{l} <span className="tnum seg-n">{counts[k]}</span></button>
        ))}
      </div>
      <div className="lib-bar">
        <span className="lib-count tnum muted">{list.length} {list.length === 1 ? "want" : "wants"}{priced.length ? ` · ${usd(total)}` : ""}</span>
        <label className="sort">
          {WANT_SORTS[sort][0]}<Icon d={I.down} size={12} sw={2.6} />
          <select value={sort} onChange={(e) => { setSort(e.target.value); store.set("shelf-wantsort", e.target.value); }} aria-label="Sort by">
            {Object.entries(WANT_SORTS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
      </div>
      <div className="want-list">
        {list.length === 0 && <div className="empty">{query ? `Nothing on the wishlist matches "${q.trim()}".` : "Nothing here. Tap + to add a want, or tap a greyed-out poster in any director's filmography."}</div>}
        {list.map(row)}
      </div>
      {got.length > 0 && (
        <div className="want-list">
          <button className="got-head" onClick={() => setShowGot(!showGot)} aria-expanded={showGot}>
            <span>Got it <span className="muted tnum">{got.length}</span></span>
            <Icon d={I.down} size={13} sw={2.6} />
          </button>
          {showGot && got.map(row)}
        </div>
      )}
    </div>
  );
}
// One want: where to buy it, what edition, and "Got it" when it arrives.
export function WantSheet({ w, films, onUpdate, onRemove, onGot, onOpenFilm, onClose }) {
  const ownedFilm = films.find((f) => (f.name + "|" + f.year).toLowerCase() === wantId(w).toLowerCase());
  const [label, setLabel] = useState(w.label || "");
  const [store_, setStore] = useState(w.store || "");
  const [price, setPrice] = useState(w.price != null ? String(w.price) : "");
  const [url, setUrl] = useState(w.url || "");
  const [note, setNote] = useState(w.note || "");
  const art = wantArt[wantId(w)];
  const path = w.poster || ownedFilm?.posterPath || art?.poster || null;
  const save = () => {
    const p = parseFloat(price.replace(/[$,]/g, ""));
    onUpdate({ label: label.trim(), store: store_.trim(), price: Number.isFinite(p) ? p : undefined, url: url.trim(), note: note.trim() });
  };
  const close = () => { save(); onClose(); };
  return (
    <Sheet title={w.set ? "Box set" : ownedFilm ? "Upgrade" : "Want"} onClose={close}>
      <div className="want-hero">
        <WantThumb w={w} path={path} className="want-poster" />
        <div>
          <h2>{w.film}</h2>
          <span className="muted tnum">{[w.year, w.price != null && usd(w.price), w.store].filter(Boolean).join(" · ")}</span>
          {ownedFilm && <button className="link" style={{ fontSize: 14, marginTop: 6 }} onClick={() => { save(); onOpenFilm(ownedFilm); }}>You own a copy. See it</button>}
        </div>
      </div>
      <div className="btn-row want-actions">
        {webUrl(url) && <a className="btn btn-primary" href={webUrl(url)} target="_blank" rel="noopener noreferrer">Open at {store_ || "store"}</a>}
        {!w.bought
          ? <button className={"btn " + (url ? "btn-outline" : "btn-primary")} onClick={() => { save(); onGot(); }}>{ownedFilm ? "Got it, add the new copy" : w.set ? "Got it" : "Got it, add to my shelf"}</button>
          : <button className="btn btn-outline" onClick={() => { save(); onUpdate({ bought: false }); onClose(); }}>Move back to wants</button>}
      </div>
      <div className="want-fields">
        <label><span>Edition</span><input className="field" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Arrow 4K Limited Edition" /></label>
        <div style={{ display: "flex", gap: 8 }}>
          <label style={{ flex: 1 }}><span>Store</span><input className="field" value={store_} onChange={(e) => setStore(e.target.value)} placeholder="Orbit, Amazon…" /></label>
          <label style={{ width: 110 }}><span>Price</span><input className="field tnum" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="$0.00" /></label>
        </div>
        <label><span>Link</span><input className="field" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="https://" /></label>
        <label><span>Note</span><textarea className="notes" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why you want it, what to wait for" /></label>
      </div>
      <button className="danger" onClick={() => { onRemove(); onClose(); }}>Remove from wishlist</button>
    </Sheet>
  );
}
export function NewWantSheet({ onAdd, onClose }) {
  const [film, setFilm] = useState(""); const [year, setYear] = useState(""); const [label, setLabel] = useState("");
  const [st, setSt] = useState(""); const [price, setPrice] = useState(""); const [isSet, setIsSet] = useState(false);
  const add = () => {
    if (!film.trim()) return;
    const p = parseFloat(price.replace(/[$,]/g, ""));
    onAdd({ film: film.trim(), year: isSet ? "" : year.trim(), label: label.trim(), store: st.trim(), price: Number.isFinite(p) ? p : undefined, set: isSet || undefined, kind: "new" });
  };
  return (
    <Sheet title="Add a want" onClose={onClose} right={<button className="link" onClick={add} disabled={!film.trim()} style={{ fontWeight: 600 }}>Add</button>}>
      <div className="want-fields">
        <label><span>Title</span><input className="field" value={film} onChange={(e) => setFilm(e.target.value)} placeholder="Film or box set" autoFocus /></label>
        <div className="chips">
          <button className={"chip" + (!isSet ? " on" : "")} onClick={() => setIsSet(false)}>Film</button>
          <button className={"chip" + (isSet ? " on" : "")} onClick={() => setIsSet(true)}>Box set</button>
        </div>
        {!isSet && <label><span>Year</span><input className="field tnum" value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" placeholder="1986" /></label>}
        <label><span>Edition</span><input className="field" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Arrow 4K Limited Edition" /></label>
        <div style={{ display: "flex", gap: 8 }}>
          <label style={{ flex: 1 }}><span>Store</span><input className="field" value={st} onChange={(e) => setSt(e.target.value)} placeholder="Orbit, Amazon…" /></label>
          <label style={{ width: 110 }}><span>Price</span><input className="field tnum" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="$0.00" /></label>
        </div>
      </div>
    </Sheet>
  );
}
// Tapping a greyed-out film in a director's filmography.
export function PeekSheet({ f, onWant, wanted, onOwn, onClose }) {
  return (
    <Sheet title={f.name} onClose={onClose}>
      <div className="want-hero">
        <Poster path={f.posterPath} title={f.name} size="w185" className="want-poster" />
        <div>
          <h2>{f.name}</h2>
          <span className="muted tnum">{f.year} · Not on your shelf</span>
        </div>
      </div>
      <div className="btn-row want-actions">
        {wanted
          ? <button className="btn btn-done" disabled><Icon d={I.check} size={16} sw={2.6} />On your wishlist</button>
          : <button className="btn btn-primary" onClick={() => { onWant(); onClose(); }}><Icon d={I.heart} size={16} sw={2.2} />Add to wishlist</button>}
        <button className="btn btn-outline" onClick={onOwn}>I own it, add to shelf</button>
      </div>
    </Sheet>
  );
}
