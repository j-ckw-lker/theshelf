// Year in review: the stats (wrapStats, in data/watches.js) and the shareable card.
import { allWatches, wrapStats } from "../data/watches.js";
import { lookPalette, appLookId, COLLAGE_LOOKS } from "../theme/registry.js";
import { cardCanvas, gridCells, posterLayout, alpha, useCardRender, shareImage } from "../components/sharecard.js";
import { useState, useMemo } from "react";
import { thisYear } from "../lib.js";
import { entriesOf } from "../merge.js";
import { useWatchArt } from "../services/art.js";
import { usePref } from "../data/prefs.js";
import { Icon, I } from "../components/Icon.jsx";
import { Poster } from "../components/Poster.jsx";
import { Bars } from "../components/controls.jsx";

// The share card: drawn straight onto a canvas (1080x1350, a phone-friendly portrait) in the current theme's colors.
// Layouts: "numbers" (the stats), "fives" (the stats with your five-star posters), "wall" (the stats over a dimmed wall
// of the year's posters, optionally only the 4★+ or 5★ ones). Any look, defaulting to the app's.
const CARD_LAYOUTS = [["numbers", "Numbers"], ["fives", "Five stars"], ["wall", "Poster wall"]];
async function wrapCard(st, yr, o = {}) {
  const { look = appLookId(), layout = "numbers", posters = [], min = 0, sc = 1 } = o;
  const W = 1080, H = 1350, K = await cardCanvas(look, W, H, sc), { g, P } = K;
  const bg = P.bg, ink = P.ink, dim = P.dim, acc = P.acc, disp = P.disp, body = P.body;
  const draw = async (list, x, y, bw, bh, gap) => {   // a centered poster grid in a box
    if (!list.length) return;
    const L = posterLayout(list.length, bw, bh), cells = gridCells(list.length, x, y, bw, bh, L, gap ?? L.gap);
    const ims = await K.posters(list.map((p) => p.path), Math.min(L.w, 342));
    cells.forEach((cl, i) => K.poster(ims[i], cl.x, cl.y, cl.w, cl.h));
  };
  if (layout === "wall") {
    await draw(posters, 0, 0, W, H, 4);
    const veil = g.createLinearGradient(0, 0, 0, H);
    veil.addColorStop(0, alpha(bg, 0.9)); veil.addColorStop(0.55, alpha(bg, 0.82)); veil.addColorStop(1, alpha(bg, 0.94));
    g.fillStyle = veil; g.fillRect(0, 0, W, H);
  }
  g.fillStyle = acc; g.font = `600 34px ${body}`;
  g.fillText("THE SHELF · " + yr + " IN REVIEW", 80, 120);
  g.fillStyle = ink; g.font = `800 220px ${disp}`; g.fillText(String(st.watches), 72, 360);
  g.fillStyle = dim; g.font = `500 44px ${body}`; g.fillText(st.watches === 1 ? "watch" : "watches · " + st.unique + " different films", 84, 430);
  const stat = (x, y, big, small) => { g.fillStyle = ink; g.font = `700 84px ${disp}`; g.fillText(big, x, y); g.fillStyle = dim; g.font = `500 32px ${body}`; g.fillText(small, x, y + 48); };
  stat(80, 590, st.avg != null ? st.avg.toFixed(1) + "★" : "–", "average rating");
  stat(420, 590, String(st.rewatches), "rewatches");
  stat(740, 590, st.shelfShare + "%", "from my shelf");
  if (layout === "fives") {
    g.fillStyle = acc; g.font = `600 30px ${body}`; g.fillText("FIVE STARS · " + st.fives.length, 80, 740);
    if (posters.length) await draw(posters, 80, 770, W - 160, 440);
    else { g.fillStyle = ink; g.font = `600 44px ${body}`; g.fillText("None this year. Harsh.", 80, 830); }
  } else {
    g.fillStyle = acc; g.font = `600 30px ${body}`; g.fillText("FIVE STARS", 80, 760);
    g.fillStyle = ink; g.font = `600 44px ${body}`;
    (st.fives.length ? st.fives.slice(0, 6).map((f) => f.title + " (" + f.year + ")") : ["None this year. Harsh."]).forEach((t, i) => g.fillText(K.fit(t, W - 160), 80, 830 + i * 62));
  }
  g.fillStyle = dim; g.font = `500 34px ${body}`;
  const foot = [st.dirs[0] ? "Most watched director: " + st.dirs[0][0] + " (" + st.dirs[0][1] + ")" : null, layout === "wall" && min ? "Posters: " + (min === 5 ? "5★ only" : min + "★ and up") : null].filter(Boolean);
  foot.forEach((t, i) => g.fillText(K.fit(t, W - 160), 80, 1250 - (foot.length - 1 - i) * 46));
  return K.blob();
}
export function Wrapped({ films, watchLog, want, onOpen, onPerson, onBackup, onCollage }) {
  // Without the full Letterboxd diary, only shelf history and the feed's last ~50 entries are here, so films you
  // don't own are mostly missing and "From your shelf" reads far too high. Imported diaries reach back months.
  const diaryIn = useMemo(() => {
    const cutoff = new Date(Date.now() - 75 * 864e5).toISOString().slice(0, 10);
    const owned = new Set(films.map((f) => f.key));
    return Object.entries(watchLog).some(([k, v]) => !owned.has(k) && entriesOf(v).some((e) => e.date < cutoff));
  }, [films, watchLog]);
  const years = useMemo(() => [...new Set(allWatches(films, watchLog).map((e) => e.date.slice(0, 4)))].sort().reverse(), [films, watchLog]);
  const [yr, setYr] = useState(() => (years.includes(String(thisYear())) ? String(thisYear()) : years[0] || String(thisYear())));
  const st = useMemo(() => wrapStats(films, watchLog, want, yr), [films, watchLog, want, yr]);
  const [msg, setMsg] = useState("");
  const [sel, setSel] = useState(null);
  const watchArt = useWatchArt(st ? st.fives : []);
  const [cardLayout, setCardLayout] = usePref("shelf-card-layout", "numbers");
  const [cardLookPref, setCardLook] = usePref("shelf-card-look", "");   // "" = match the app
  const [cardMin, setCardMin] = useState(0);
  const cardLook = cardLookPref || appLookId();
  const wallFilms = useMemo(() => (st ? st.films.filter((f) => !cardMin || (f.rating ?? 0) >= cardMin) : []), [st, cardMin]);
  const wallArt = useWatchArt(cardLayout === "wall" ? wallFilms : []);
  const postersFor = (list, art) => list.map((f) => ({ path: (f.film ? f.film.posterPath : art[f.title + "|" + f.year]) || null }));
  const cardOpts = useMemo(() => ({
    look: cardLook, min: cardMin,
    posters: cardLayout === "wall" ? postersFor(wallFilms, wallArt) : cardLayout === "fives" && st ? postersFor(st.fives, watchArt) : [],
  }), [cardLook, cardMin, cardLayout, wallFilms, wallArt, watchArt, st]);
  // Draw the card up front so you can see exactly what you're about to share.
  const card = useCardRender(() => wrapCard(st, yr, { ...cardOpts, layout: cardLayout }), [st, yr, cardOpts, cardLayout], { enabled: !!st });
  const cardThumbs = useCardRender(async () => {
    const next = {};
    for (const [k] of CARD_LAYOUTS) {
      const posters = k === "wall" ? postersFor(wallFilms, wallArt) : k === "fives" ? postersFor(st.fives, watchArt) : [];
      try { next[k] = await wrapCard(st, yr, { ...cardOpts, posters, layout: k, sc: 0.3 }); } catch {}
    }
    return next;
  }, [st, yr, cardOpts], { delay: 500, enabled: !!st }).url || {};
  const cardPalettes = useMemo(() => Object.fromEntries(COLLAGE_LOOKS.map(([k]) => [k, lookPalette(k)])), []);
  const appLook = appLookId();
  const share = async () => {
    setMsg(card.busy ? "Making the card…" : "");
    setMsg(await shareImage(card.blob && !card.busy ? card.blob : await card.latest(), `the-shelf-${yr}.png`, yr + " in review"));
  };
  const fmt = (d) => new Date(d + "T12:00:00").toLocaleDateString([], { month: "short", day: "numeric" });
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
            <div><b>{st.fives.length}</b><span>Five stars</span></div>
            <div><b>{st.shelfShare}%</b><span>From your shelf</span></div>
            <div><b>{st.streak}</b><span>Days in a row</span></div>
          </div>
          <p className="stat-lede">
            {st.firsts} first-time watches. Busiest month: <b>{st.busiest.label}</b> ({st.busiest.n}).
            {st.perDay && st.perDay[1] > 1 ? <> Biggest day: <b>{fmt(st.perDay[0])}</b>, {st.perDay[1]} films.</> : null}
            {st.hours ? <> About <b>{st.hours} hours</b> of films from your shelf.</> : null}
            {st.mostRe ? <> Rewatched most: {st.mostRe.film ? <button className="link inline" onClick={() => onOpen(st.mostRe.film)}>{st.mostRe.title}</button> : <b>{st.mostRe.title}</b>} ({st.mostRe.n} times).</> : null}
            {st.bought ? <> You added <b>{st.bought}</b> films to the shelf{st.gotWants ? `, ${st.gotWants} of them off the wishlist` : ""}.</> : null}
          </p>
          <section className="stat-section">
            <div className="stat-head"><h2>Month by month</h2><span className="tnum">{st.months[sel ?? st.months.indexOf(st.busiest)].label} · {st.months[sel ?? st.months.indexOf(st.busiest)].n}</span></div>
            <Bars data={st.months} height={110} sel={sel ?? st.months.indexOf(st.busiest)} setSel={setSel} label="Watches by month" />
          </section>
          {st.fives.length > 0 && (
            <section className="stat-section">
              <div className="stat-head"><h2>Five stars</h2><span className="tnum">{st.fives.length}</span></div>
              <div className="wrap-row">
                {st.fives.map((f) => (
                  <button key={f.id} className="shelf-item" onClick={() => f.film && onOpen(f.film)} disabled={!f.film}>
                    {f.film ? <Poster path={f.film.posterPath} title={f.title} size="w185" />
                      : watchArt[f.title + "|" + f.year] ? <Poster path={watchArt[f.title + "|" + f.year]} title={f.title} size="w185" />
                      : <div className="poster wrap-blank"><span>{f.title}</span></div>}
                    <span className="wrap-cap">{f.title}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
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
            <div className="collage-preview">{card.url ? <img src={card.url} alt={`Your ${yr} in review card`} /> : <div className="collage-wait muted">Drawing the card…</div>}</div>
            {cardLayout === "wall" && (
              <div className="chips collage-chips" aria-label="Posters on the wall">
                {[[0, "All posters"], [4, "4★ and up"], [5, "5★ only"]].map(([m, l]) => <button key={m} className={"chip" + (cardMin === m ? " on" : "")} onClick={() => setCardMin(m)}>{l}</button>)}
              </div>
            )}
            <div className="section-label caps">Layout</div>
            <div className="collage-layouts three" role="radiogroup" aria-label="Card layout">
              {CARD_LAYOUTS.map(([k, l]) => (
                <button key={k} role="radio" aria-checked={cardLayout === k} className={"collage-thumb" + (cardLayout === k ? " on" : "")} onClick={() => setCardLayout(k)}>
                  <span className="collage-thumb-img">{cardThumbs[k] ? <img src={cardThumbs[k]} alt="" /> : null}</span><span>{l}</span>
                </button>
              ))}
            </div>
            <div className="section-label caps">Look</div>
            <div className="collage-looks" role="radiogroup" aria-label="Card look">
              {COLLAGE_LOOKS.map(([k, l]) => {
                const p = cardPalettes[k];
                return (
                  <button key={k} role="radio" aria-checked={cardLook === k} className={"collage-look" + (cardLook === k ? " on" : "")} onClick={() => setCardLook(k === appLook ? "" : k)}>
                    <span className="collage-swatch" style={{ background: p.bg, color: p.ink, fontFamily: p.disp, boxShadow: `inset 0 0 0 1px ${p.rule}` }}>Aa<i style={{ background: p.accBg }} /></span>
                    <span>{l}</span>{k === appLook && <small>App theme</small>}
                  </button>
                );
              })}
            </div>
            <button className="btn btn-primary" style={{ height: 48 }} onClick={share}>Share your {yr}</button>
            {onCollage && <button className="btn btn-outline" style={{ height: 48 }} onClick={() => onCollage({ range: "year", off: +yr - thisYear() })}>Make a poster collage</button>}
            {msg && <span className="muted" style={{ fontSize: 13 }}>{msg}</span>}
          </section>
        </div>
      )}
    </div>
  );
}
