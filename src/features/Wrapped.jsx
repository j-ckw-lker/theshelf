// Year in review: the stats (wrapStats, in data/watches.js) and the shareable card.
import { allWatches, wrapStats, watchHours, topDirectors, topActors, factKey } from "../data/watches.js";
import { drawEach, useCardRender } from "../components/sharecard.js";
import { LayoutPicker, SizePicker, StylePicker, useCardStyle } from "../components/CardStudio.jsx";
import { drawYear, YEAR_LAYOUTS, SHEET_POSTERS } from "./cards.js";
import { useState, useMemo } from "react";
import { thisYear, counted, dealt, dayDate } from "../lib.js";
import { entriesOf } from "../data/merge.js";
import { useWatchArt, useWatchFacts, watchPoster } from "../services/art.js";
import { usePref } from "../data/prefs.js";
import { Bars, RowButton, YearPick } from "../components/controls.jsx";

export function Wrapped({ films, watchLog, logNos, onOpen, onPerson, onBackup, onCollage }) {
  // Without the full Letterboxd diary, only shelf history and the feed's last ~50 entries are here, so films you
  // don't own are mostly missing and "From your shelf" reads far too high. Imported diaries reach back months.
  const diaryIn = useMemo(() => {
    const cutoff = new Date(Date.now() - 75 * 864e5).toISOString().slice(0, 10);
    const owned = new Set(films.map((f) => f.key));
    return Object.entries(watchLog).some(([k, v]) => !owned.has(k) && entriesOf(v).some((e) => e.date < cutoff));
  }, [films, watchLog]);
  // This year is always offered, and opens first, even before its first watch.
  const [yr, setYr] = useState(() => String(thisYear()));
  const years = useMemo(() => [...new Set([String(thisYear()), ...allWatches(films, watchLog).map((e) => e.date.slice(0, 4))])].sort().reverse(), [films, watchLog]);
  // Hours, directors and actors cover every watch: what the shelf doesn't know is looked up on TMDB, once per film.
  const base = useMemo(() => wrapStats(films, watchLog, yr, logNos), [films, watchLog, yr, logNos]);
  const facts = useWatchFacts(base ? base.films : []);
  const st = useMemo(() => base && { ...base, hours: watchHours(base.all, facts), dirs: topDirectors(base.films, facts).slice(0, 5), actor: topActors(base.films, facts)[0] }, [base, facts]);
  // Films the hours can't count yet: no runtime on TMDB (miniseries, shorts, odd titles), or still being looked up.
  const noRuntime = useMemo(() => (base ? base.films.filter((f) => (f.film ? !f.film.runtime : facts[factKey(f)]?.min === 0)) : []), [base, facts]);
  const missing = (f) => facts[factKey(f)] === undefined;
  const lookingUp = base ? base.films.some((f) => !f.film && missing(f)) : false, castsDue = base ? base.films.some(missing) : false;
  const [msg, setMsg] = useState("");
  const [sel, setSel] = useState(null);
  // The card: drawn up front so you see exactly what you're about to share.
  const [layoutPref, setCardLayout] = usePref("shelf-card-layout", "onesheet");
  const cardLayout = YEAR_LAYOUTS.some(([k]) => k === layoutPref) ? layoutPref : "onesheet";   // older builds stored numbers/fives
  const [cardSize, setCardSize] = usePref("shelf-card-size", "post");
  const [style, setStyle] = useCardStyle("shelf-card-look");
  const [cardMin, setCardMin] = useState(0);
  // The posters' order, on both layouts: most watched, top rated, latest, or shuffled (each tap of Shuffle deals the next
  // films, through the whole year before any repeat, from a new deck each visit). The one sheet shows the first 15; the wall shows every film, or only the 4★+ / 5★ ones.
  const [order, setOrder] = usePref("shelf-card-order", "most");
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 32));
  const [turn, setTurn] = useState(0);
  const ordered = useMemo(() => {
    if (!st) return [];
    if (order === "shuffle") return dealt(st.films, seed, turn, SHEET_POSTERS);
    const by = { most: (a, b) => b.n - a.n, rated: (a, b) => (b.rating ?? -1) - (a.rating ?? -1), latest: (a, b) => b.at - a.at }[order] || ((a, b) => b.n - a.n);
    return st.films.slice().sort((a, b) => by(a, b) || b.n - a.n || a.date.localeCompare(b.date));
  }, [st, order, seed, turn]);
  const sheetFilms = useMemo(() => ordered.slice(0, SHEET_POSTERS), [ordered]);
  const wallFilms = useMemo(() => ordered.filter((f) => !cardMin || (f.rating ?? 0) >= cardMin), [ordered, cardMin]);
  const sheetArt = useWatchArt(sheetFilms), wallArt = useWatchArt(wallFilms);
  const postersFor = (list, art) => list.map((f) => ({ path: watchPoster(f, art) || null }));
  const opts = useMemo(() => ({
    style, size: cardSize, min: cardMin,
    posters: { onesheet: postersFor(sheetFilms, sheetArt), wall: postersFor(wallFilms, wallArt) },
  }), [style, cardSize, cardMin, sheetFilms, sheetArt, wallFilms, wallArt]);
  const card = useCardRender(() => drawYear(st, yr, { ...opts, layout: cardLayout, posters: opts.posters[cardLayout] }), [st, yr, opts, cardLayout], { enabled: !!st });
  const thumbs = useCardRender(() => drawEach(YEAR_LAYOUTS, (k) => drawYear(st, yr, { ...opts, layout: k, posters: opts.posters[k], sc: 0.3 })), [st, yr, opts], { delay: 500, enabled: !!st }).url || {};
  const share = async () => {
    setMsg(card.busy ? "Making the card…" : "");
    setMsg(await card.share(`the-shelf-${yr}.png`, yr + " in review"));
  };
  const month = sel ?? st?.months.indexOf(st.busiest);
  const fmt = (d) => dayDate(d).toLocaleDateString([], { month: "short", day: "numeric" });
  const re = st?.mostRe;
  const rows = st ? [
    st.hours && ["Time watched", st.hours.toLocaleString() + " hours", lookingUp && "still counting"],
    ["Busiest month", st.busiest.label, counted(st.busiest.n, "watch", "watches")],
    st.perDay[1] > 1 && ["Biggest day", fmt(st.perDay[0]), st.perDay[1] + " films"],
    re && ["Most rewatched", re.title, re.n + " watches", re.film && (() => onOpen(re.film))],
    st.bought && ["Added to the shelf", counted(st.bought, "film")],
  ].filter(Boolean) : [];
  return (
    <div className="page stats wrapped">
      <div className="page-head">
        <h1>{yr} in review</h1>
        {years.length > 1 && <YearPick value={yr} years={years} onChange={setYr} />}
      </div>
      {!st ? <p className="muted">Nothing logged in {yr} yet.</p> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 26, marginTop: -12 }}>
          {!diaryIn && (
            <div className="wrap-warn">
              <b>This is missing most of your year.</b> Your full Letterboxd diary isn't on this device yet, so it only counts films on your shelf plus your last ~50 Letterboxd entries. Films you watched but don't own are mostly left out, which is why "From your shelf" looks so high.
              <button className="link" onClick={onBackup}>Import your diary.csv</button>
            </div>
          )}
          <div className="wrap-hero"><b className="tnum">{st.watches}</b><span>{st.watches === 1 ? "watch" : "watches"}, {counted(st.unique, "different film")}{st.rewatches ? ", " + counted(st.rewatches, "rewatch", "rewatches") : ""}.</span></div>
          <div className="strip four">
            <div><b>{st.avg != null ? st.avg.toFixed(1) + "★" : "–"}</b><span>Average</span></div>
            <div><b>{st.firsts}</b><span>First-time</span></div>
            <div><b>{st.shelfShare}%</b><span>From your shelf</span></div>
            <div><b>{st.streak}</b><span>Days in a row</span></div>
          </div>
          <dl className="dl">
            {rows.map(([label, main, more, open]) => {
              const says = <><b>{main}</b>{more && <span className="muted tnum"> · {more}</span>}</>;
              return <div key={label}><dt>{label}</dt><dd>{open ? <button onClick={open}>{says}</button> : says}</dd></div>;
            })}
          </dl>
          {noRuntime.length > 0 && (
            <p className="muted" style={{ fontSize: 13, margin: "-14px 0 0" }}>
              Not in the hours ({noRuntime.length}, no runtime on TMDB): {noRuntime.map((f) => f.title + " (" + f.year + ")").join(", ")}.
            </p>
          )}
          <section className="stat-section">
            <div className="stat-head"><h2>Month by month</h2><span className="tnum">{st.months[month].label} · {st.months[month].n}</span></div>
            <Bars data={st.months} height={110} sel={month} setSel={setSel} label="Watches by month" />
          </section>
          {st.dirs.length > 0 && (
            <section className="stat-section">
              <div className="stat-head"><h2>Directors you kept coming back to</h2></div>
              {st.dirs.map((d) => <RowButton key={d.name} disabled={!films.some((f) => f.directors.includes(d.name))} onClick={() => onPerson(d.name)}><span className="grow">{d.name}</span><span className="tnum muted">{counted(d.films, "film")}</span></RowButton>)}
              {lookingUp && <span className="muted" style={{ fontSize: 13 }}>So far: still looking up the films you don't own.</span>}
            </section>
          )}
          <section className="stat-section">
            <div className="stat-head"><h2>Bookends</h2></div>
            {[["First", st.first], ["Latest", st.last]].map(([l, e]) => (
              <RowButton key={l} disabled={!e.film} onClick={() => onOpen(e.film)} style={{ color: "inherit" }}><span className="grow">{l}: {e.title}</span><span className="tnum muted">{fmt(e.date)}</span></RowButton>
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
            <StylePicker style={style} {...setStyle} />
            <button className="btn btn-primary" style={{ height: 48 }} onClick={share}>Share your {yr}</button>
            <button className="btn btn-outline" style={{ height: 48 }} onClick={() => onCollage({ range: "year", off: +yr - thisYear() })}>Make a poster collage</button>
            {(msg || castsDue) && <span className="muted" style={{ fontSize: 13 }}>{msg || "Still looking up casts, so the most watched actor can change."}</span>}
          </section>
        </div>
      )}
    </div>
  );
}
