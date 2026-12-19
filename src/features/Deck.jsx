// On deck: films queued to watch next, tonight's pin, and reordering.
import { dayDiff, runtimeLabel, filmsWord, peopleLabel, fmtDate } from "../lib.js";
import { scorePair, nightPlan, reasonLine, FINISH } from "../pairs.js";
import { getPref } from "../data/prefs.js";
import { Icon, I } from "../components/Icon.jsx";
import { useEffect, useRef, useState, useMemo } from "react";
import { flushSync } from "react-dom";
import { useEvent } from "../hooks.js";
import { preloadFilm } from "../services/images.js";
import { Poster } from "../components/Poster.jsx";
import { Sheet } from "../components/Sheet.jsx";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const deckAge = (it, days, long) => {
  const d = dayDiff(it.added);
  if (d >= days - 1 && days > 2) return "Leaves tomorrow";
  if (d <= 0) return long ? "Added today" : "Today";
  if (d === 1) return long ? "Added yesterday" : "Yesterday";
  if (d < 7) { const w = WEEKDAYS[new Date(it.added + "T12:00:00").getDay()]; return long ? "Added " + w : w; }
  return long ? `Added ${d} days ago` : d + " days";
};
export const deckUntil = (it, days) => {
  const d = new Date(it.added + "T12:00:00"); d.setDate(d.getDate() + days - 1);
  return d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
};
const totalRuntime = (list) => { const m = list.reduce((n, x) => n + (x.f.runtime || 0), 0); return m ? runtimeLabel(m) : null; };
// The strongest double feature hiding in the deck, if there is one worth suggesting.
export function deckPairOf(ix, list) {
  let best = null;
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const p = scorePair(ix, list[i].f, list[j].f, "build");
    if (p && p.score >= 3 && (!best || p.score > best.score)) best = p;
  }
  return best;
}
function DeckPairCard({ pair, finish, onPair }) {
  if (!pair) return null;
  const plan = nightPlan(pair.a, pair.b, finish, getPref("shelf-break-min", 15));
  const fin = (FINISH.find((x) => x[0] === finish) || [0, "11 PM"])[1];
  return (
    <button className="deck-pair" onClick={() => onPair(pair)}>
      <span className="deck-pair-ic"><Icon d={I.doubles} size={17} sw={2} /></span>
      <span className="grow">
        <b>{pair.a.name}, then {pair.b.name}</b>
        <span className="muted">{reasonLine(pair, 1)}{plan ? ` · start by ${plan.start} to finish by ${fin}` : ""}</span>
      </span>
      <Icon d={I.chev} size={14} sw={2.6} />
    </button>
  );
}
// Press and hold a tile to lift it, slide it along the row, let go to drop it there. The row scrolls itself when
// the tile nears an edge. Touch only (it's a phone app); the global long-press menu skips [data-reorder] rows.
function useDragReorder(row, keys, onReorder) {
  const keysRef = useRef(keys); keysRef.current = keys;
  const cb = useEvent(onReorder);
  useEffect(() => {
    if (!row) return;
    let timer = null, start = null, drag = null, raf = 0;
    const tiles = () => [...row.children];
    const place = () => {
      const { tile, from, step, x, x0, scroll0, ts } = drag;
      const dx = x - x0 + row.scrollLeft - scroll0;
      drag.to = Math.max(0, Math.min(ts.length - 1, from + Math.round(dx / step)));
      ts.forEach((t, i) => {
        if (t === tile) t.style.transform = `translateX(${dx}px)`;
        else t.style.transform = from < i && i <= drag.to ? `translateX(${-step}px)` : drag.to <= i && i < from ? `translateX(${step}px)` : "";
      });
    };
    const edge = () => {   // auto-scroll while the finger rests near either end of the row
      if (!drag) return;
      const r = row.getBoundingClientRect(), zone = 44;
      const v = drag.x < r.left + zone ? -(r.left + zone - drag.x) / 4 : drag.x > r.right - zone ? (drag.x - r.right + zone) / 4 : 0;
      if (v) { row.scrollLeft += v; place(); }
      raf = requestAnimationFrame(edge);
    };
    const lift = (tile) => {
      const ts = tiles();
      const from = ts.indexOf(tile);
      const step = ts.length > 1 ? ts[1].offsetLeft - ts[0].offsetLeft : tile.offsetWidth;
      drag = { tile, ts, from, to: from, step, x: start.x, x0: start.x, scroll0: row.scrollLeft };
      row.classList.add("reordering"); tile.classList.add("lifted");
      navigator.vibrate?.(8);
      raf = requestAnimationFrame(edge);
    };
    const drop = () => {
      cancelAnimationFrame(raf);
      const { ts, from, to, tile } = drag;
      drag = null;
      const order = [...keysRef.current];
      if (to !== from) order.splice(to, 0, order.splice(from, 1)[0]);
      // Commit the new order and clear the offsets in the same frame, so nothing jumps back for a beat.
      if (to !== from) flushSync(() => cb(order));
      row.classList.remove("reordering"); tile.classList.remove("lifted");
      ts.forEach((t) => { t.style.transition = "none"; t.style.transform = ""; });
      requestAnimationFrame(() => ts.forEach((t) => { t.style.transition = ""; }));
    };
    const onStart = (e) => {
      const tile = e.target.closest(".deck-tile");
      if (!tile || e.target.closest(".deck-x") || e.touches.length > 1) return;
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      clearTimeout(timer);
      timer = setTimeout(() => { timer = null; lift(tile); }, 420);
    };
    const onMove = (e) => {
      const p = e.touches[0];
      if (drag) { e.preventDefault(); drag.x = p.clientX; place(); return; }
      if (timer && Math.hypot(p.clientX - start.x, p.clientY - start.y) > 9) { clearTimeout(timer); timer = null; }
    };
    const onEnd = (e) => {
      clearTimeout(timer); timer = null;
      if (!drag) return;
      if (e.cancelable) e.preventDefault();   // no film page opening from the drop
      drop();
    };
    const opts = { passive: false };
    row.addEventListener("touchstart", onStart, { passive: true });
    row.addEventListener("touchmove", onMove, opts);
    row.addEventListener("touchend", onEnd, opts);
    row.addEventListener("touchcancel", onEnd);
    const onCtx = (e) => e.preventDefault();   // no iOS callout under the held finger
    row.addEventListener("contextmenu", onCtx);
    return () => {
      clearTimeout(timer); cancelAnimationFrame(raf);
      row.removeEventListener("touchstart", onStart);
      row.removeEventListener("touchmove", onMove, opts);
      row.removeEventListener("touchend", onEnd, opts);
      row.removeEventListener("touchcancel", onEnd);
      row.removeEventListener("contextmenu", onCtx);
    };
  }, [row]);
}
// On Home the deck's own pair suggestion stays on the On deck page; Double features is right below.
export function DeckShelf({ deck, days, onOpen, onRemove, onPick, onSeeAll, onReorder }) {
  const [row, setRow] = useState(null);   // the row only exists while the deck has films
  useDragReorder(row, deck.map((x) => x.key), onReorder);
  return (
    <section className="shelf deck-shelf" aria-label="On deck">
      <div className="shelf-head">
        <div>
          <h2>On deck</h2>
          <p className="tnum">{deck.length ? `${filmsWord(deck.length)} · this week` : "Nothing yet"}</p>
        </div>
        <span className="shelf-links">
          {deck.length > 1 && <button className="link deck-pick" onClick={onPick}><Icon d={I.shuffle} size={15} sw={2.2} />Pick for me</button>}
          <button className="link" onClick={onSeeAll}>See all</button>
        </span>
      </div>
      {deck.length ? (
        <div className="shelf-row" data-reorder ref={setRow}>
          {deck.map((x) => {
            const fading = dayDiff(x.added) >= days - 1 && days > 2;
            return (
              <div key={x.key} className={"deck-tile" + (fading ? " fading" : "") + (x.tonight ? " tonight" : "")}>
                <button className="shelf-item" data-key={x.key} onClick={() => onOpen(x.f)} onPointerDown={() => preloadFilm(x.f)}
                  aria-label={x.f.name + (x.tonight ? ", picked for tonight" : "")}>
                  <Poster path={x.f.posterPath} title={x.f.name} size="w185" />
                  <span className={fading ? "accent" : ""}>{x.tonight ? "Tonight" : deckAge(x, days)}</span>
                </button>
                <button className="deck-x" onClick={() => onRemove(x)} aria-label={"Remove " + x.f.name + " from On deck"}><Icon d={I.close} size={12} sw={3} /></button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="deck-empty">Empty. Toss films in from any film page, or long-press a poster.</p>
      )}
    </section>
  );
}
export function DeckPage({ deck, days, pair, finish, onOpen, onPin, onRemove, onKeep, onPick, onAdd, onPair }) {
  const tonight = deck.find((x) => x.tonight);
  const fresh = deck.filter((x) => !(dayDiff(x.added) >= days - 1 && days > 2));
  const fading = deck.filter((x) => !fresh.includes(x));
  const total = totalRuntime(deck);
  const row = (x, leaving) => (
    <div key={x.key} className={"deck-row" + (leaving ? " fading" : "")}>
      <button className="deck-row-main" data-key={x.key} onClick={() => onOpen(x.f)} onPointerDown={() => preloadFilm(x.f)}>
        <span className={"deck-thumb" + (x.tonight ? " on" : "")}><Poster path={x.f.posterPath} title={x.f.name} size="w92" className="thumb" /></span>
        <span className="body">
          <span className="title">{x.f.name} <span className="muted tnum">{x.f.year}</span></span>
          <span className="meta">{[peopleLabel(x.f.directors), runtimeLabel(x.f.runtime)].filter(Boolean).join(" · ")}</span>
          <span className={"meta small" + (leaving ? " accent" : "")}>{deckAge(x, days, true)}</span>
        </span>
      </button>
      {leaving
        ? <button className="deck-keep" onClick={() => onKeep(x)}>Keep</button>
        : <button className={"deck-ib" + (x.tonight ? " on" : "")} onClick={() => onPin(x)} aria-pressed={!!x.tonight} aria-label={(x.tonight ? "Unpin " : "Watch tonight: ") + x.f.name}>
            <Icon d={I.moon} size={20} sw={2} fill={x.tonight ? "currentColor" : "none"} />
          </button>}
      <button className="deck-ib" onClick={() => onRemove(x)} aria-label={"Remove " + x.f.name}><Icon d={I.close} size={16} sw={2.6} /></button>
    </div>
  );
  return (
    <div className="page deck-page">
      <div className="page-head" style={{ flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
        <h1>On deck</h1>
        <span className="muted tnum" style={{ fontSize: 15 }}>{deck.length ? filmsWord(deck.length) + (total ? ` · ${total} of film` : "") : "Nothing on deck"}</span>
      </div>
      <div className="btn-row">
        <button className="btn btn-primary" onClick={onPick} disabled={deck.length < 1}>Pick for me</button>
        <button className="btn btn-outline" onClick={onAdd}><Icon d={I.plus} size={16} sw={2.4} />Add a film</button>
      </div>
      {tonight && (
        <div className="deck-tonight">
          <span className="caps-badge">Tonight</span>
          <span className="grow">{tonight.f.name}</span>
          <button className="link" onClick={() => onPin(tonight)}>Change</button>
        </div>
      )}
      {deck.length === 0 && <div className="empty">Toss films in from any film page, or long-press a poster anywhere. They leave on their own after {days} days, or the moment you log a watch.</div>}
      {fresh.length > 0 && <div><div className="section-label caps deck-sec">This week</div>{fresh.map((x) => row(x, false))}</div>}
      {fading.length > 0 && <div><div className="section-label caps deck-sec">Leaving soon</div>{fading.map((x) => row(x, true))}</div>}
      {pair && <div><div className="section-label caps deck-sec">Makes a night</div><DeckPairCard pair={pair} finish={finish} onPair={onPair} /></div>}
      {deck.length > 0 && <p className="foot">Films leave on their own after {days} days, or the moment you log a watch. Change that in Preferences.</p>}
    </div>
  );
}
// Add to the deck from inside the deck: search the shelf, or take one you haven't watched in ages.
export function DeckAddSheet({ films, onDeck, onToggle, onClose }) {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const list = useMemo(() => {
    if (query) return films.filter((f) => f.name.toLowerCase().includes(query) || f.directors.some((d) => d.toLowerCase().includes(query))).slice(0, 40);
    return films.filter((f) => !f.tags.includes("sell")).slice().sort((a, b) => (a.lastWatched || "").localeCompare(b.lastWatched || "")).slice(0, 30);
  }, [films, query]);
  return (
    <Sheet title="Add to On deck" tall onClose={onClose} left={<span />} right={<button className="right" onClick={onClose}>Done</button>}>
      <label className="search" style={{ margin: 0 }}>
        <Icon d={I.search} size={16} sw={2.2} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title or director" aria-label="Search your shelf" />
      </label>
      {!query && <div className="section-label caps" style={{ marginTop: 4 }}>Longest since a watch</div>}
      <div className="deck-add-list">
        {list.map((f) => {
          const on = onDeck.has(f.key);
          return (
            <button key={f.key} className="film-row" onClick={() => onToggle(f)} aria-pressed={on}>
              <Poster path={f.posterPath} title={f.name} size="w92" className="thumb" />
              <span className="body">
                <span className="title">{f.name} <span className="muted tnum">{f.year}</span></span>
                <span className="meta">{f.lastWatched ? "Last watched " + fmtDate(f.lastWatched) : "Never logged"}</span>
              </span>
              <span className={"deck-check" + (on ? " on" : "")}><Icon d={on ? I.check : I.plus} size={16} sw={2.6} /></span>
            </button>
          );
        })}
        {list.length === 0 && <div className="empty">Nothing on your shelf matches "{q.trim()}".</div>}
      </div>
    </Sheet>
  );
}
