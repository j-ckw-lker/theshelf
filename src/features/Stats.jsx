// Stats: the collection and watching in numbers, plus critic scores.
import { useState, useMemo } from "react";
import COLLECTIONS from "../data/bundled/collections.json";
import META from "../data/bundled/meta.json";
import { thisYear, fmtDate, money, stars } from "../lib.js";
import { movieId } from "../services/tmdb.js";
import { FORMATS } from "../data/copies.js";
import { Icon, I } from "../components/Icon.jsx";
import { Bars } from "../components/controls.jsx";
import { scoreFresh, fetchScores, useScores, criticOf } from "../services/scores.js";

export function Stats({ films, onPerson, onLabel, onOpen, onPeek, onCollage }) {
  const [showComplete, setShowComplete] = useState(false);
  const [showAllSeries, setShowAllSeries] = useState(false);
  const [showBare, setShowBare] = useState(false);
  const year = thisYear();
  const s = useMemo(() => {
    const rated = films.filter((f) => f.rating != null);
    const avg = rated.reduce((a, f) => a + f.rating, 0) / (rated.length || 1);
    const decades = [];
    for (let d = 1920; d <= 2020; d += 10) {
      const n = films.filter((f) => f.yearNum >= d && f.yearNum < d + 10).length;
      if (n) decades.push({ label: d + "s", short: String(d).slice(2), n });
    }
    const ratings = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((r) => ({ label: r + " stars", short: String(r), n: rated.filter((f) => f.rating === r).length }))
      .filter((r, i, all) => r.n || all.slice(0, i).some((x) => x.n));
    const yr = String(year);
    const thisYearFilms = films.filter((f) => f.views.some((v) => v.startsWith(yr)));
    const viewings = films.reduce((a, f) => a + f.views.filter((v) => v.startsWith(yr)).length, 0);
    const mostWatched = films.filter((f) => f.views.length > 1).sort((a, b) => b.views.length - a.views.length || a.sortKey.localeCompare(b.sortKey)).slice(0, 5);
    const tally = (pick) => {
      const m = new Map();
      films.forEach((f) => pick(f).forEach((n) => m.set(n, (m.get(n) || 0) + 1)));
      return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    };
    const minutes = films.reduce((a, f) => a + (f.runtime || 0), 0);
    const owned = new Set(films.map((f) => f.tmdb));
    const series = Object.values(COLLECTIONS).map((c) => {
      const released = c.parts.filter((p) => p[2] && +p[2] < year);
      return { name: c.name.replace(/ Collection$/, ""), have: c.parts.filter((p) => owned.has(p[0])).length, total: c.parts.length, missing: released.filter((p) => !owned.has(p[0])) };
    }).filter((c) => c.total > 1);
    return {
      rated, avg, decades, ratings, thisYearFilms, viewings, mostWatched,
      directors: tally((f) => f.directors.slice(0, 1)).slice(0, 6),
      dops: tally((f) => f.dop).slice(0, 3),
      composers: tally((f) => f.music.slice(0, 1)).slice(0, 3),
      hours: Math.round(minutes / 60),
      never: films.filter((f) => !f.lastWatched).length,
      complete: series.filter((c) => c.missing.length === 0 && c.have > 0).sort((a, b) => a.name.localeCompare(b.name)),
      // Every series you've started that still has released films missing, closest to done first.
      almost: series.filter((c) => c.have >= 1 && c.missing.length > 0).sort((a, b) => b.have / b.total - a.have / a.total || a.missing.length - b.missing.length),
      bare: films.filter((f) => !(f.copies.length && !f.copiesSuggested)).sort((a, b) => a.sortKey.localeCompare(b.sortKey)),
      editions: films.filter((f) => f.special).length,
      withCopies: films.filter((f) => f.copies.length && !f.copiesSuggested).length,
      formats: FORMATS.map((fm) => [fm, films.reduce((a, f) => a + f.copies.filter((c) => c.format === fm).length, 0)]).filter(([, n]) => n),
      labels: tally((f) => [...new Set(f.copies.map((c) => c.label).filter(Boolean))]).slice(0, 6),
      priced: films.flatMap((f) => f.copies).filter((c) => c.price != null && c.price !== ""),
      k4: films.filter((f) => f.badges.includes("4K")).length,
      steel: films.filter((f) => f.badges.includes("Steelbook")).length,
    };
  }, [films, year]);
  const decDefault = s.decades.reduce((b, d, i, a) => (d.n > a[b].n ? i : b), 0);
  const rateDefault = s.ratings.reduce((b, d, i, a) => (d.n > a[b].n ? i : b), 0);
  const [dec, setDec] = useState(null);
  const [rate, setRate] = useState(null);
  const decSel = dec ?? decDefault, rateSel = rate ?? rateDefault;

  return (
    <div className="page stats">
      <div className="page-head"><h1>Stats</h1>{onCollage && <button className="link" style={{ fontSize: 15 }} onClick={() => onCollage({ range: "month" })}>Make a collage</button>}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: -16 }}>
        <div className="strip four">
          <div><b>{films.length}</b><span>Films</span></div>
          <div><b>{films.filter((f) => f.rating === 5).length}</b><span>Five stars</span></div>
          <div><b>{s.avg.toFixed(1)}★</b><span>Average</span></div>
          <div><b>{s.never}</b><span>Never logged</span></div>
        </div>
        <p className="stat-lede">You rate the films you own <b>{s.avg.toFixed(2)}</b> on average, against <b>{META.allRated.avg}</b> across all {META.allRated.count.toLocaleString()} films you've rated. The shelf is curated, not hoarded.</p>
      </div>

      <section className="stat-section">
        <div className="stat-head"><h2>By decade</h2><span className="tnum">{s.decades[decSel].label} · {s.decades[decSel].n} films</span></div>
        <Bars data={s.decades} height={124} sel={decSel} setSel={setDec} label="Films by decade" />
      </section>

      <section className="stat-section">
        <div className="stat-head"><h2>How you rated what you own</h2></div>
        <span className="muted tnum" style={{ fontSize: 14, marginTop: -6 }}>{s.ratings[rateSel].label} · {s.ratings[rateSel].n} films</span>
        <Bars data={s.ratings} height={96} sel={rateSel} setSel={setRate} label="Owned films by your rating" />
        <span className="muted" style={{ fontSize: 13 }}>{films.length - s.rated.length} owned films have no rating.</span>
      </section>

      <section className="stat-section">
        <h2>{year} from your shelf</h2>
        <div className="meter" aria-hidden="true"><i style={{ width: (s.thisYearFilms.length / films.length) * 100 + "%" }} /></div>
        <span style={{ fontSize: 15, color: "rgba(var(--ink-rgb), 0.82)" }}><b style={{ color: "var(--label)" }}>{s.thisYearFilms.length}</b> of {films.length} films watched this year, across {s.viewings} viewings.</span>
      </section>

      {s.mostWatched.length > 0 && (
        <section className="stat-section" style={{ gap: 0 }}>
          <h2 style={{ marginBottom: 6 }}>Most watched from your shelf</h2>
          {s.mostWatched.map((f, i) => (
            <button className="list-row" key={f.key} onClick={() => onOpen?.(f)} style={{ width: "100%", textAlign: "left" }}><span className="rank tnum">{i + 1}</span><span className="grow">{f.name}</span><span className="muted tnum">{f.views.length} times</span></button>
          ))}
        </section>
      )}

      <section className="stat-section" style={{ gap: 0 }}>
        <h2 style={{ marginBottom: 6 }}>Most on your shelf</h2>
        {s.directors.map(([name, n]) => (
          <button className="list-row" key={name} onClick={() => onPerson(name)} style={{ width: "100%", textAlign: "left" }}>
            <span className="grow">{name}</span><span className="muted tnum">{n} films</span>
          </button>
        ))}
        <span className="muted" style={{ fontSize: 13, marginTop: 10 }}>Laid end to end, the shelf runs {s.hours.toLocaleString()} hours: {Math.round(s.hours / 24)} days without sleeping.</span>
      </section>

      <section className="stat-section" style={{ gap: 0 }}>
        <h2 style={{ marginBottom: 6 }}>Behind the camera</h2>
        {s.dops.map(([name, n]) => (
          <button className="list-row" key={"d" + name} onClick={() => onPerson(name)} style={{ width: "100%", textAlign: "left" }}>
            <span className="grow">{name} <span className="muted">· cinematography</span></span><span className="muted tnum">{n}</span>
          </button>
        ))}
        {s.composers.map(([name, n]) => (
          <button className="list-row" key={"c" + name} onClick={() => onPerson(name)} style={{ width: "100%", textAlign: "left" }}>
            <span className="grow">{name} <span className="muted">· music</span></span><span className="muted tnum">{n}</span>
          </button>
        ))}
      </section>

      <section className="stat-section" style={{ gap: 0 }}>
        <h2>Directors you've ranked</h2>
        <span className="muted" style={{ fontSize: 13, margin: "2px 0 8px" }}>How many of the films you've seen are on the shelf</span>
        {META.rankedDirectors.map((d) => (
          <button key={d.name} onClick={() => onPerson(d.name)} style={{ padding: "8px 0", borderBottom: "0.5px solid var(--rule-soft)", display: "flex", flexDirection: "column", gap: 6, width: "100%", textAlign: "left", color: "inherit" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, width: "100%" }}><span>{d.name}</span><span className="muted tnum">{d.owned} of {d.seen}</span></div>
            <div className="meter thin" aria-hidden="true" style={{ width: "100%" }}><i style={{ width: (d.owned / d.seen) * 100 + "%" }} /></div>
          </button>
        ))}
      </section>

      <CriticsSection films={films} />

      <section className="stat-section" style={{ gap: 0 }}>
        <h2 style={{ marginBottom: 6 }}>Series</h2>
        <button className="list-row" onClick={() => setShowComplete((v) => !v)} style={{ width: "100%", textAlign: "left" }}>
          <span className="grow muted">Complete on your shelf</span><span className="tnum">{s.complete.length}</span><span style={{ display: "inline-flex", marginLeft: 8, transform: showComplete ? "rotate(180deg)" : "none" }}><Icon d={I.down} size={11} sw={2.6} /></span>
        </button>
        {showComplete && <div className="muted" style={{ fontSize: 13, lineHeight: 1.5, padding: "4px 0 10px" }}>{s.complete.map((c) => c.name).join(" · ")}</div>}
        <span className="muted" style={{ fontSize: 13, margin: "10px 0 2px" }}>{s.almost.length} series still have films to get. Tap one to see it, or add it to your shelf.</span>
        {(showAllSeries ? s.almost : s.almost.slice(0, 6)).map((c) => (
          <div className="list-row series-row" key={c.name} style={{ alignItems: "flex-start" }}>
            <span className="grow" style={{ whiteSpace: "normal" }}>
              {c.name}
              <span className="series-missing">
                {c.missing.map((p) => (
                  <button key={p[0]} className="chip" onClick={() => onPeek?.({ name: p[1], year: p[2], tmdb: p[0], key: p[1] + "|" + p[2] })}>{p[1]} <span className="tnum">{p[2]}</span></button>
                ))}
              </span>
            </span>
            <span className="muted tnum">{c.have} of {c.total}</span>
          </div>
        ))}
        {s.almost.length > 6 && <button className="link" style={{ alignSelf: "flex-start", marginTop: 10 }} onClick={() => setShowAllSeries((v) => !v)}>{showAllSeries ? "Show fewer" : `Show all ${s.almost.length}`}</button>}
      </section>

      <section className="stat-section" style={{ gap: 0 }}>
        <h2 style={{ marginBottom: 6 }}>Your copies</h2>
        <button className="list-row" onClick={() => setShowBare((v) => !v)} disabled={!s.bare.length} style={{ width: "100%", textAlign: "left" }}>
          <span className="grow muted">Films with copy details</span><span className="tnum">{s.withCopies} of {films.length}</span>{s.bare.length > 0 && <span style={{ display: "inline-flex", marginLeft: 8, transform: showBare ? "rotate(180deg)" : "none" }}><Icon d={I.down} size={11} sw={2.6} /></span>}
        </button>
        {showBare && s.bare.map((f) => (
          <button className="list-row" key={f.key} onClick={() => onOpen?.(f)} style={{ width: "100%", textAlign: "left", paddingLeft: 14 }}>
            <span className="grow">{f.name} <span className="muted tnum">{f.year}</span></span><span className="muted" style={{ fontSize: 13 }}>{f.copiesSuggested ? "Guessed, not confirmed" : "No copies"}</span>
          </button>
        ))}
        {s.formats.map(([fm, n]) => <div className="list-row" key={fm}><span className="grow muted">{fm} discs</span><span className="tnum">{n}</span></div>)}
        {s.labels.map(([l, n]) => (
          <button className="list-row" key={l} onClick={() => onLabel(l)} style={{ width: "100%", textAlign: "left" }}><span className="grow">{l}</span><span className="muted tnum">{n} films</span></button>
        ))}
        {s.priced.length > 0 && (
          <div className="list-row"><span className="grow muted">What the shelf cost you, {s.priced.length} priced {s.priced.length === 1 ? "copy" : "copies"}</span><span className="tnum accent">{money(s.priced.reduce((a, c) => a + c.price, 0))}</span></div>
        )}
        {s.withCopies < films.length && <span className="muted" style={{ fontSize: 13, marginTop: 8 }}>Formats and labels only count films you've filled in. Add copies from any film's page.</span>}
      </section>

      <section className="stat-section" style={{ gap: 0 }}>
        <h2 style={{ marginBottom: 6 }}>Editions and gaps</h2>
        <div className="list-row"><span className="grow muted">Special editions</span><span className="tnum">{s.editions}</span></div>
        <div className="list-row"><span className="grow muted">Include a 4K disc</span><span className="tnum">{s.k4}</span></div>
        <div className="list-row"><span className="grow muted">Include a steelbook</span><span className="tnum">{s.steel}</span></div>
        <div className="list-row"><span className="grow muted">Rated 5 stars, not on the shelf</span><span className="tnum accent">{META.fiveStarNotOwned}</span></div>
      </section>

      <p className="foot">Watch history and rankings as of your Letterboxd export on {fmtDate(META.exportedAt)}, plus anything you've logged here since.</p>
    </div>
  );
}
function CriticsSection({ films }) {
  const all = useScores();
  const [busy, setBusy] = useState(null);
  const rated = useMemo(() => films.filter((f) => f.rating != null && movieId(f)), [films]);
  if (!all) return null;
  const pairs = rated.map((f) => ({ f, c: criticOf(all[String(f.tmdb)]) })).filter((x) => x.c)
    .map((x) => ({ ...x, you: Math.round(x.f.rating * 20), gap: Math.round(x.f.rating * 20) - x.c.v }));
  const missing = rated.filter((f) => !scoreFresh(String(f.tmdb))).length;
  const fetchMore = async () => {
    // The free OMDb key allows about 1,000 lookups a day; take a bite and let the rest wait.
    const batch = rated.filter((f) => !scoreFresh(String(f.tmdb))).slice(0, 300).map((f) => f.tmdb);
    setBusy({ done: 0, of: batch.length });
    await fetchScores(batch, (done) => setBusy({ done, of: batch.length }));
    setBusy(null);
  };
  const avg = (xs) => Math.round(xs.reduce((a, b) => a + b, 0) / (xs.length || 1));
  const kinder = pairs.filter((x) => x.gap > 0).sort((a, b) => b.gap - a.gap).slice(0, 5);
  const harsher = pairs.filter((x) => x.gap < 0).sort((a, b) => a.gap - b.gap).slice(0, 5);
  const close = pairs.filter((x) => Math.abs(x.gap) <= 10).length;
  const row = (x) => (
    <div className="list-row" key={x.f.key}>
      <span className="grow">{x.f.name} <span className="muted tnum">{x.f.year}</span></span>
      <span className="tnum critic-vs"><span className="accent rating">{stars(x.f.rating)}</span><span className="muted"> vs </span>{x.c.v}</span>
    </div>
  );
  return (
    <section className="stat-section" style={{ gap: 0 }}>
      <h2 style={{ marginBottom: 6 }}>You vs the critics</h2>
      {pairs.length >= 5 ? (
        <>
          <div className="list-row"><span className="grow muted">Your average, out of 100</span><span className="tnum accent">{avg(pairs.map((x) => x.you))}</span></div>
          <div className="list-row"><span className="grow muted">Critics' average, same films</span><span className="tnum">{avg(pairs.map((x) => x.c.v))}</span></div>
          <div className="list-row"><span className="grow muted">Within 10 points of them</span><span className="tnum">{Math.round((close / pairs.length) * 100)}%</span></div>
          {kinder.length > 0 && <><div className="section-label caps critic-sub">You like more</div>{kinder.map(row)}</>}
          {harsher.length > 0 && <><div className="section-label caps critic-sub">They like more</div>{harsher.map(row)}</>}
        </>
      ) : (
        <span className="muted" style={{ fontSize: 14, padding: "4px 0 8px" }}>Fetch scores for your rated films to see where you and the critics part ways.</span>
      )}
      {missing > 0 && (
        <div className="list-row">
          <span className="grow muted tnum">{busy ? `Fetching ${busy.done} of ${busy.of}` : `${pairs.length} of ${rated.length} rated films compared`}</span>
          <button className="link" onClick={fetchMore} disabled={!!busy}>{busy ? "Working" : "Fetch scores"}</button>
        </div>
      )}
      <span className="muted" style={{ fontSize: 12, marginTop: 8 }}>Your stars ×20 against Metascore, or Rotten Tomatoes when there's no Metascore.</span>
    </section>
  );
}
