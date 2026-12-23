// Year in review: the stats (wrapStats, in data/watches.js) and the shareable card.
import { allWatches, wrapStats, watchHours } from "../data/watches.js";
import { appLookId } from "../theme/registry.js";
import { useCardRender, shareImage } from "../components/sharecard.js";
import { LayoutPicker, LookPicker, SizePicker } from "../components/CardStudio.jsx";
import { drawYear, YEAR_LAYOUTS, SHEET_POSTERS } from "./cards.js";
import { useState, useMemo } from "react";
import { thisYear, dealt, dayDate } from "../lib.js";
import { entriesOf } from "../data/merge.js";
import { useWatchArt, useWatchRuntimes } from "../services/art.js";
import { usePref } from "../data/prefs.js";
import { Icon, I } from "../components/Icon.jsx";
import { Bars } from "../components/controls.jsx";

export function Wrapped({ films, watchLog, onOpen, onPerson, onBackup, onCollage }) {
  // Without the full Letterboxd diary, only shelf history and the feed's last ~50 entries are here, so films you
  // don't own are mostly missing and "From your shelf" reads far too high. Imported diaries reach back months.
  const diaryIn = useMemo(() => {
    const cutoff = new Date(Date.now() - 75 * 864e5).toISOString().slice(0, 10);
    const owned = new Set(films.map((f) => f.key));
    return Object.entries(watchLog).some(([k, v]) => !owned.has(k) && entriesOf(v).some((e) => e.date < cutoff));
  }, [films, watchLog]);
  const years = useMemo(() => [...new Set(allWatches(films, watchLog).map((e) => e.date.slice(0, 4)))].sort().reverse(), [films, watchLog]);
  const [yr, setYr] = useState(() => (years.includes(String(thisYear())) ? String(thisYear()) : years[0] || String(thisYear())));
  // Hours cover every watch: runtimes for the films you don't own come from TMDB, looked up once each.
  const base = useMemo(() => wrapStats(films, watchLog, yr), [films, watchLog, yr]);
  const runtimes = useWatchRuntimes(base ? base.films : []);
  const st = useMemo(() => base && { ...base, hours: watchHours(base.all, runtimes) }, [base, runtimes]);
  // Films the hours can't count yet: no runtime on TMDB (miniseries, shorts, odd titles), or still being looked up.
  const noRuntime = useMemo(() => (base ? base.films.filter((f) => (f.film ? !f.film.runtime : runtimes[f.title + "|" + f.year] === 0)) : []), [base, runtimes]);
  const lookingUp = base ? base.films.some((f) => !f.film && runtimes[f.title + "|" + f.year] === undefined) : false;
  const [msg, setMsg] = useState("");
  const [sel, setSel] = useState(null);
  // The card: drawn up front so you see exactly what you're about to share.
  const [layoutPref, setCardLayout] = usePref("shelf-card-layout", "onesheet");
  const cardLayout = YEAR_LAYOUTS.some(([k]) => k === layoutPref) ? layoutPref : "onesheet";   // older builds stored numbers/fives
  const [cardSize, setCardSize] = usePref("shelf-card-size", "post");
  const [cardLookPref, setCardLook] = usePref("shelf-card-look", "");   // "" = match the app
  const [cardMin, setCardMin] = useState(0);
  const cardLook = cardLookPref || appLookId();
  // The posters' order, on both layouts: most watched, top rated, latest, or shuffled (each tap of Shuffle deals the next
  // films, through the whole year before any repeat, from a new deck each visit). The one sheet shows the first 15; the wall shows every film, or only the 4★+ / 5★ ones.
  const [order, setOrder] = usePref("shelf-card-order", "most");
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 32));
  const [turn, setTurn] = useState(0);
  const ordered = useMemo(() => {
    if (!st) return [];
    if (order === "shuffle") return dealt(st.films, seed, turn, SHEET_POSTERS);
    const by = { most: (a, b) => b.n - a.n, rated: (a, b) => (b.rating ?? -1) - (a.rating ?? -1), latest: (a, b) => b.last.localeCompare(a.last) }[order] || ((a, b) => b.n - a.n);
    return st.films.slice().sort((a, b) => by(a, b) || b.n - a.n || a.date.localeCompare(b.date));
  }, [st, order, seed, turn]);
  const sheetFilms = useMemo(() => ordered.slice(0, SHEET_POSTERS), [ordered]);
  const wallFilms = useMemo(() => ordered.filter((f) => !cardMin || (f.rating ?? 0) >= cardMin), [ordered, cardMin]);
  const sheetArt = useWatchArt(sheetFilms), wallArt = useWatchArt(wallFilms);
  const postersFor = (list, art) => list.map((f) => ({ path: (f.film ? f.film.posterPath : art[f.title + "|" + f.year]) || null }));
  const opts = useMemo(() => ({
    look: cardLook, size: cardSize, min: cardMin,
    posters: { onesheet: postersFor(sheetFilms, sheetArt), wall: postersFor(wallFilms, wallArt) },
  }), [cardLook, cardSize, cardMin, sheetFilms, sheetArt, wallFilms, wallArt]);
  const card = useCardRender(() => drawYear(st, yr, { ...opts, layout: cardLayout, posters: opts.posters[cardLayout] }), [st, yr, opts, cardLayout], { enabled: !!st });
  const thumbs = useCardRender(async () => {
    const next = {};
    for (const [k] of YEAR_LAYOUTS) { try { next[k] = await drawYear(st, yr, { ...opts, layout: k, posters: opts.posters[k], sc: 0.3 }); } catch {} }
    return next;
  }, [st, yr, opts], { delay: 500, enabled: !!st }).url || {};
  const share = async () => {
    setMsg(card.busy ? "Making the card…" : "");
    setMsg(await shareImage(card.blob && !card.busy ? card.blob : await card.latest(), `the-shelf-${yr}.png`, yr + " in review"));
  };
  const fmt = (d) => dayDate(d).toLocaleDateString([], { month: "short", day: "numeric" });
  return (
    <div className="page stats wrapped">
      <div className="page-head">
        <h1>{yr} in review</h1>
        {years.length > 1 && (
          <label className="chip chip-x diary-year">{yr}<Icon d={I.down} size={11} sw={2.8} />
            <select value={yr} onChange={(e) => setYr(e.target.value)} aria-label="Year">{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
          </label>
        )}
      </div>
      {!st ? <p className="muted">Nothing logged in {yr} yet.</p> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 26, marginTop: -12 }}>
          {!diaryIn && (
            <div className="wrap-warn">
              <b>This is missing most of your year.</b> Your full Letterboxd diary isn't on this device yet, so it only counts films on your shelf plus your last ~50 Letterboxd entries. Films you watched but don't own are mostly left out, which is why "From your shelf" looks so high.
              <button className="link" onClick={onBackup}>Import your diary.csv</button>
            </div>
          )}
          <div className="wrap-hero"><b className="tnum">{st.watches}</b><span>watches, {st.unique} different films{st.rewatches ? `, ${st.rewatches} rewatches` : ""}.</span></div>
          <div className="strip four">
            <div><b>{st.avg != null ? st.avg.toFixed(1) + "★" : "–"}</b><span>Average</span></div>
            <div><b>{st.firsts}</b><span>First-time</span></div>
            <div><b>{st.shelfShare}%</b><span>From your shelf</span></div>
            <div><b>{st.streak}</b><span>Days in a row</span></div>
          </div>
          <p className="stat-lede">
            Busiest month: <b>{st.busiest.label}</b> ({st.busiest.n}).
            {st.perDay && st.perDay[1] > 1 ? <> Biggest day: <b>{fmt(st.perDay[0])}</b>, {st.perDay[1]} films.</> : null}
            {st.hours ? <> About <b>{st.hours} hours</b> of films{lookingUp ? " so far (still looking up runtimes)" : ""}.</> : null}
            {st.mostRe ? <> Rewatched most: {st.mostRe.film ? <button className="link inline" onClick={() => onOpen(st.mostRe.film)}>{st.mostRe.title}</button> : <b>{st.mostRe.title}</b>} ({st.mostRe.n} times).</> : null}
            {st.bought ? <> You added <b>{st.bought}</b> films to the shelf.</> : null}
          </p>
          {noRuntime.length > 0 && (
            <p className="muted" style={{ fontSize: 13, margin: "-14px 0 0" }}>
              Not in the hours ({noRuntime.length}, no runtime on TMDB): {noRuntime.map((f) => f.title + " (" + f.year + ")").join(", ")}.
            </p>
          )}
          <section className="stat-section">
            <div className="stat-head"><h2>Month by month</h2><span className="tnum">{st.months[sel ?? st.months.indexOf(st.busiest)].label} · {st.months[sel ?? st.months.indexOf(st.busiest)].n}</span></div>
            <Bars data={st.months} height={110} sel={sel ?? st.months.indexOf(st.busiest)} setSel={setSel} label="Watches by month" />
          </section>
          {st.dirs.length > 0 && (
            <section className="stat-section">
              <div className="stat-head"><h2>Directors you kept coming back to</h2></div>
              {st.dirs.map(([n, k]) => <button key={n} className="list-row" onClick={() => onPerson?.(n)} style={{ width: "100%", textAlign: "left" }}><span className="grow">{n}</span><span className="tnum muted">{k}</span></button>)}
              <span className="muted" style={{ fontSize: 13 }}>Counted from films on your shelf.</span>
            </section>
          )}
          <section className="stat-section">
            <div className="stat-head"><h2>Bookends</h2></div>
            {[["First", st.first], ["Latest", st.last]].map(([l, e]) => (
              <button key={l} className="list-row" disabled={!e.film} onClick={() => e.film && onOpen(e.film)} style={{ width: "100%", textAlign: "left", color: "inherit" }}><span className="grow">{l}: {e.title}</span><span className="tnum muted">{fmt(e.date)}</span></button>
            ))}
          </section>
          <section className="stat-section">
            <div className={"collage-preview" + (cardSize === "story" ? " story" : "")}>{card.url ? <img src={card.url} alt={`Your ${yr} in review card`} /> : <div className="collage-wait muted">Drawing the card…</div>}</div>
            <SizePicker value={cardSize} onChange={setCardSize} />
            <div className="chips collage-chips" aria-label="Poster order">
              {[["most", "Most watched"], ["rated", "Top rated"], ["latest", "Latest"], ["shuffle", "Shuffle"]].map(([k, l]) => (
                <button key={k} className={"chip" + (order === k ? " on" : "")} aria-pressed={order === k} onClick={() => (k === "shuffle" && order === k ? setTurn(turn + 1) : setOrder(k))}>{l}</button>
              ))}
            </div>
            {cardLayout === "wall" && (
              <div className="chips collage-chips" aria-label="Posters on the wall">
                {[[0, "All posters"], [4, "4★ and up"], [5, "5★ only"]].map(([m, l]) => <button key={m} className={"chip" + (cardMin === m ? " on" : "")} onClick={() => setCardMin(m)}>{l}</button>)}
              </div>
            )}
            <LayoutPicker layouts={YEAR_LAYOUTS} value={cardLayout} onChange={setCardLayout} thumbs={thumbs} label="Card layout" size={cardSize} />
            <LookPicker look={cardLookPref || appLookId()} onChange={setCardLook} label="Card look" />
            <button className="btn btn-primary" style={{ height: 48 }} onClick={share}>Share your {yr}</button>
            {onCollage && <button className="btn btn-outline" style={{ height: 48 }} onClick={() => onCollage({ range: "year", off: +yr - thisYear() })}>Make a poster collage</button>}
            {msg && <span className="muted" style={{ fontSize: 13 }}>{msg}</span>}
          </section>
        </div>
      )}
    </div>
  );
}
