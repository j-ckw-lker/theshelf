// Double features: pairs from the shelf, streaming partners, and planning a night.
import { useState, useRef, useEffect, useMemo } from "react";
import { useSwipeBack } from "../hooks.js";
import { Icon, I } from "../components/Icon.jsx";
import { stillMount, Sheet } from "../components/Sheet.jsx";
import { stackClass } from "../components/StackPage.jsx";
import { runtimeShort, todayISO, hashStr, rng, shuffled, fmtDate, runtimeLabel, newId, textMatch } from "../lib.js";
import { tmdb, movieId } from "../services/tmdb.js";
import { nightPlan, bestPairs, partnersFor, scorePair, reasonLine, FINISH } from "../data/pairs.js";
import { streamLine, streamingPartners, peekStreaming, stillStreaming } from "../services/streaming.js";
import { usePref, useServices } from "../data/prefs.js";
import { Poster } from "../components/Poster.jsx";
import { ServicesSheet } from "./Prefs.jsx";
import { appLookId } from "../theme/registry.js";
import { useCardRender, shareImage, fileName } from "../components/sharecard.js";
import { LayoutPicker, LookPicker, SizePicker } from "../components/CardStudio.jsx";
import { drawDouble, DOUBLE_LAYOUTS } from "./cards.js";

// Double features, pushed onto the stack from You or a film page instead of living in a tab.
export function DoublesPage({ nav = "in", below = false, entry, films, ix, programs, onNight, finish, backLabel, onBack }) {
  const ref = useRef(null);
  const [mountedBelow] = useState(below || stillMount);
  useSwipeBack(ref, onBack);
  const [view, setView] = useState(entry.view || "feed");
  const [anchor, setAnchor] = useState(entry.anchor || null);
  return (
    <div className={stackClass(nav, below, mountedBelow, " list-page")} ref={ref} role="dialog" aria-label="Double features" aria-hidden={below || undefined}>
      <div className="film-inner">
        <div className="list-bar">
          <button className="back" onClick={() => onBack()}><Icon d={I.back} size={20} sw={2.4} /><span>{backLabel}</span></button>
        </div>
        <Doubles films={films} ix={ix} programs={programs} view={view} setView={setView} anchor={anchor} setAnchor={setAnchor} onNight={onNight} finish={finish}
          toTop={(smooth) => ref.current?.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" })} />
      </div>
    </div>
  );
}
function PairCard({ p, finish, onOpen }) {
  const [brk] = usePref("shelf-break-min", 15);
  const plan = nightPlan(p.a, p.b, finish, brk);
  return (
    <button className="dbl-card" onClick={() => onOpen(p)}>
      <div className="dbl-posters">
        {[p.a, p.b].map((f) => <Poster key={f.key} path={f.posterPath} title={f.name} size="w185" />)}
      </div>
      <div className="dbl-body">
        <div className="dbl-titles">
          <span>{p.a.name} <span className="muted tnum">{p.a.year}</span></span>
          <span>{p.b.name} <span className="muted tnum">{p.b.year}</span></span>
        </div>
        <div className="dbl-why">
          {p.reasons.slice(0, 3).map((r) => <span key={r.text} className={"why why-" + r.kind}>{r.text}</span>)}
        </div>
        {p.stream && <div className="dbl-stream">Streaming on {streamLine(p.stream)}</div>}
        {plan && <div className="dbl-plan tnum">{runtimeShort(plan.total)} · start by {plan.start}</div>}
      </div>
    </button>
  );
}
// A few shelf films, each paired with the best thing streaming that you don't own. Loaded on request (about thirty
// TMDB lookups per film), then kept on the device for twelve hours, so coming back to it is instant.
function StreamingPicks({ films, ix, services, owned, seed, finish, onOpen, onServices }) {
  const anchors = useMemo(() => {
    const pool = films.filter((f) => movieId(f) && !f.tags.includes("sell"));
    const loved = pool.filter((f) => (f.rating ?? 0) >= 4);
    return shuffled(loved.length >= 8 ? loved : pool, rng(hashStr(todayISO() + "stream") + seed * 7919)).slice(0, 4);
  }, [films, seed]);
  const [found, setFound] = useState(null); // one result per anchor (null where the lookup failed); null: not loaded yet
  const [busy, setBusy] = useState(null);
  const [failed, setFailed] = useState(false);
  const run = useRef(0);
  const sig = anchors.map((a) => a.tmdb).join() + "|" + services.join();
  // The best partner for one shelf film, with the shelf film standing in for its TMDB twin.
  const bestFor = (a, r) => {
    const it = stillStreaming(r?.items, owned)[0];
    if (!it) return null;
    const swap = (f) => (f.key === r.anchor.key ? a : f);
    return { ...it, a: swap(it.a), b: swap(it.b), key: a.key + "+" + it.outsider };
  };
  useEffect(() => {
    run.current++;
    setBusy(null); setFailed(false);
    const cached = anchors.map((a) => peekStreaming(a.tmdb, services));
    setFound(anchors.length && cached.every(Boolean) ? cached : null);
  }, [sig]);
  // The render between a new set of anchors and the effect above still holds the old set's results: match them by film.
  const picks = useMemo(() => found && anchors.map((a) => bestFor(a, found.find((r) => r?.anchor.key === "tmdb:" + a.tmdb))).filter(Boolean), [found, anchors, owned]);
  const go = async () => {
    const id = ++run.current;
    setBusy({ done: 0, of: anchors.length }); setFailed(false);
    const out = [];
    let bad = 0;
    for (let i = 0; i < anchors.length; i++) {
      try {
        out.push(await streamingPartners({ tmdb, ix, anchorId: anchors[i].tmdb, owned, services }));
      } catch { bad++; }
      if (id !== run.current) return;
      setBusy({ done: i + 1, of: anchors.length });
    }
    setBusy(null);
    if (bad === anchors.length) { setFailed(true); return; }
    setFound(out);
  };
  if (!anchors.length) return null;
  return (
    <section className="stream-block">
      <div className="stat-head">
        <span className="section-label caps" style={{ margin: 0 }}>Streaming tonight</span>
        <button className="link" style={{ fontSize: 14 }} onClick={onServices}>{services.length ? services.length + (services.length === 1 ? " service" : " services") : "Any service"}</button>
      </div>
      {picks == null && !busy && !failed && (
        <button className="btn btn-outline" onClick={go}>Pair your shelf with what's streaming</button>
      )}
      {busy && <div className="muted" style={{ fontSize: 14 }}>Looking at film {Math.min(busy.done + 1, busy.of)} of {busy.of}…</div>}
      {failed && <div className="muted" style={{ fontSize: 14 }}>Couldn't reach TMDB. <button className="link" style={{ fontSize: 14 }} onClick={go}>Try again</button></div>}
      {picks && picks.length === 0 && !busy && <div className="muted" style={{ fontSize: 14 }}>Nothing streaming{services.length ? " on your services" : ""} pairs strongly with these four. Shuffle for another set.</div>}
      {picks && picks.length > 0 && (
        <>
          <div className="dbl-list">{picks.map((p) => <PairCard key={p.key} p={p} finish={finish} onOpen={onOpen} />)}</div>
          <p className="foot" style={{ margin: "2px 0 0" }}>Streaming data from JustWatch.</p>
        </>
      )}
    </section>
  );
}
function Doubles({ films, ix, programs, view, setView, anchor, setAnchor, onNight, finish, toTop = (smooth) => window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" }) }) {
  const best = useMemo(() => bestPairs(ix), [ix]);
  const [seed, setSeed] = useState(0);
  const [shown, setShown] = useState(10);
  const feed = useMemo(() => shuffled(best, rng(hashStr(todayISO()) + seed * 7919)), [best, seed]);
  const [q, setQ] = useState("");
  const [services] = useServices();
  const [servicesOpen, setServicesOpen] = useState(false);
  const [streamPair, setStreamPair] = useState(null);
  const owned = useMemo(() => new Set(films.map((f) => f.tmdb).filter(Boolean)), [films]);
  // The anchor is a film on the shelf (a key) or one found on TMDB that you don't own (an object).
  const anchorFilm = anchor ? (typeof anchor === "string" ? films.find((f) => f.key === anchor) : anchor) : null;
  const query = q.trim().toLowerCase(), hit = textMatch(q);
  const matches = hit ? films.filter((f) => hit(f.name, ...f.directors)).slice(0, 30) : [];
  const recent = useMemo(() => films.filter((f) => f.lastWatched).sort((a, b) => b.lastWatched.localeCompare(a.lastWatched)).slice(0, 8), [films]);
  const byKey = useMemo(() => new Map(films.map((f) => [f.key, f])), [films]);
  const saved = programs.map((pr) => ({ pr, a: byKey.get(pr.a), b: byKey.get(pr.b) })).filter((x) => x.a && x.b);
  const pick = (f) => { setAnchor(f.key); setQ(""); toTop(); };
  const openPair = (p) => (p.ext ? setStreamPair(p) : onNight(p));

  // Search TMDB as you type, for films you don't own. "heat 1995" narrows by year.
  const [web, setWeb] = useState({ q: "", list: null, busy: false, error: false });
  useEffect(() => {
    if (view !== "build" || anchorFilm || query.length < 2) { setWeb({ q: "", list: null, busy: false, error: false }); return; }
    let dead = false;
    setWeb((w) => ({ ...w, busy: true, error: false }));
    const t = setTimeout(async () => {
      const raw = q.trim();
      const yr = /\s(19|20)\d{2}$/.exec(raw);
      const text = yr ? raw.slice(0, yr.index).trim() : raw;
      try {
        const res = await tmdb("/search/movie", { query: text.length >= 2 ? text : raw, ...(yr && text.length >= 2 ? { year: yr[0].trim() } : {}) });
        if (!dead) setWeb({ q: query, list: (res.results || []).slice(0, 12), busy: false, error: false });
      } catch { if (!dead) setWeb({ q: query, list: [], busy: false, error: true }); }
    }, 350);
    return () => { dead = true; clearTimeout(t); };
  }, [query, view, anchorFilm]);
  const webList = web.q === query && web.list ? web.list.filter((r) => !owned.has(r.id)) : [];
  const pickWeb = (r) => {
    const year = (r.release_date || "").slice(0, 4);
    setAnchor({ ext: true, key: "tmdb:" + r.id, tmdb: r.id, name: r.title, year, yearNum: parseInt(year) || 0, posterPath: r.poster_path || null, directors: [], tags: [] });
    setQ(""); toTop();
  };

  // What's streaming that pairs with the anchor: any film with a TMDB match, on your shelf or not.
  const [stream, setStream] = useState({ state: "idle" });
  const [streamTry, setStreamTry] = useState(0);
  const servicesSig = services.join();
  useEffect(() => {
    if (view !== "build" || !(anchorFilm && movieId(anchorFilm))) { setStream({ state: "idle" }); return; }
    let dead = false;
    // A film from outside the shelf keeps its credits while the picks reload, so its shelf partners don't blink away.
    setStream((s) => ({ state: "loading", anchor: s.anchor?.tmdb === anchorFilm.tmdb ? s.anchor : undefined }));
    streamingPartners({ tmdb, ix, anchorId: anchorFilm.tmdb, owned, services, fresh: streamTry > 0 })
      .then((r) => !dead && setStream({ state: "done", ...r }))
      .catch((e) => !dead && setStream({ state: "error", error: e.message }));
    return () => { dead = true; };
  }, [view, anchorFilm?.key, servicesSig, streamTry]);
  // A film you don't own needs its full TMDB details (crew, keywords) before the shelf can be searched for partners.
  const anchorFull = anchorFilm?.ext ? stream.anchor : anchorFilm;
  const partners = useMemo(() => {
    if (!anchorFull) return [];
    const list = partnersFor(ix, anchorFull, 40);
    return anchorFilm.ext ? list.map((p) => ({ ...p, ext: true, outsider: anchorFull.key })) : list;
  }, [ix, anchorFull]);
  // Streaming pairs come back with the anchor as its TMDB twin; stand the real thing (your copy) in for it.
  const streamPairs = useMemo(() => stillStreaming(stream.items, owned).map((p) => {
    const swap = (f) => (f.key === stream.anchor.key ? anchorFull : f);
    return { ...p, a: swap(p.a), b: swap(p.b) };
  }), [stream, anchorFull, owned]);

  return (
    <div className="page">
      <div className="page-head"><h1>Double features</h1></div>
      <div className="seg" role="tablist" aria-label="Double features">
        {[["feed", "For you"], ["build", "Build"], ["saved", "Saved" + (saved.length ? " " + saved.length : "")]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={view === k} className={view === k ? "on" : ""} onClick={() => setView(k)}>{l}</button>
        ))}
      </div>

      {view === "feed" && (
        <>
          <div className="lib-bar">
            <span className="muted">Pairs from your shelf, matched on themes, crew, cast and era.</span>
            <button className="filter-btn" style={{ fontSize: 14, flexShrink: 0 }} onClick={() => { setSeed(seed + 1); setShown(10); toTop(true); }}>
              <Icon d={I.shuffle} size={15} sw={2.2} />Shuffle
            </button>
          </div>
          <StreamingPicks films={films} ix={ix} services={services} owned={owned} seed={seed} finish={finish} onOpen={openPair} onServices={() => setServicesOpen(true)} />
          {feed.length === 0 && <div className="empty">Not enough overlap on the shelf to pair anything yet.</div>}
          <div className="dbl-list">
            {feed.slice(0, shown).map((p) => <PairCard key={p.key} p={p} finish={finish} onOpen={onNight} />)}
          </div>
          {shown < feed.length && <button className="btn btn-outline" onClick={() => setShown(shown + 10)}>Show more pairs</button>}
        </>
      )}

      {view === "build" && (
        <>
          {anchorFilm ? (
            <div className="anchor">
              <Poster path={anchorFilm.posterPath} title={anchorFilm.name} size="w185" />
              <div className="grow">
                <span className="muted" style={{ fontSize: 13 }}>Starting with{anchorFilm.ext ? " · not on your shelf" : ""}</span>
                <strong>{anchorFilm.name}</strong>
                <span className="muted tnum" style={{ fontSize: 14 }}>{[anchorFull?.year || anchorFilm.year, anchorFull?.directors?.[0], runtimeLabel(anchorFull?.runtime)].filter(Boolean).join(" · ")}</span>
              </div>
              <button className="link" onClick={() => setAnchor(null)}>Change</button>
            </div>
          ) : (
            <label className="search">
              <Icon d={I.search} size={16} sw={2.2} />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search any film to build around" aria-label="Search any film to build around" />
            </label>
          )}

          {!anchorFilm && !query && (
            <div className="stat-section" style={{ gap: 0 }}>
              <div className="section-label">Recently watched</div>
              {recent.map((f) => (
                <button key={f.key} className="film-row" style={{ padding: "6px 0" }} onClick={() => pick(f)}>
                  <Poster path={f.posterPath} title={f.name} size="w92" className="thumb" />
                  <span className="body"><span className="title">{f.name}</span><span className="meta tnum"><span>{f.year}</span><span className="who">{f.directors[0]}</span></span></span>
                </button>
              ))}
            </div>
          )}
          {!anchorFilm && query && (
            <div>
              {matches.length > 0 && <div className="section-label caps">On your shelf</div>}
              {matches.map((f) => (
                <button key={f.key} className="film-row" style={{ padding: "6px 0" }} onClick={() => pick(f)}>
                  <Poster path={f.posterPath} title={f.name} size="w92" className="thumb" />
                  <span className="body"><span className="title">{f.name}</span><span className="meta tnum"><span>{f.year}</span><span className="who">{f.directors[0]}</span></span></span>
                </button>
              ))}
              {(web.busy || webList.length > 0) && <div className="section-label caps" style={{ marginTop: matches.length ? 10 : 0 }}>Not on your shelf</div>}
              {web.busy && webList.length === 0 && <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>Searching TMDB…</div>}
              {webList.map((r) => {
                const year = (r.release_date || "").slice(0, 4);
                return (
                  <button key={r.id} className="film-row" style={{ padding: "6px 0" }} onClick={() => pickWeb(r)}>
                    <Poster path={r.poster_path} title={r.title} size="w92" className="thumb" />
                    <span className="body"><span className="title">{r.title}</span><span className="meta tnum"><span>{year}</span><span className="who">{r.overview}</span></span></span>
                  </button>
                );
              })}
              {!web.busy && matches.length === 0 && webList.length === 0 && (
                <div className="empty">{web.error ? "Couldn't search TMDB right now. Films on your shelf still match above." : `Nothing matches "${q.trim()}".`}</div>
              )}
            </div>
          )}
          {anchorFilm && (
            <div>
              <div className="section-label">Best partners on your shelf</div>
              {anchorFilm.ext && !anchorFull && stream.state !== "error" && <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>Reading the film's credits…</div>}
              {anchorFull && partners.length === 0 && <div className="empty">Nothing on the shelf shares enough with this one. Try another film.</div>}
              {partners.map((p) => {
                const other = p.a.key === anchorFull.key ? p.b : p.a;
                return (
                  <button key={p.key} className="film-row partner" style={{ padding: "6px 0" }} onClick={() => openPair(p)}>
                    <Poster path={other.posterPath} title={other.name} size="w92" className="thumb" />
                    <span className="body">
                      <span className="title">{other.name} <span className="muted tnum" style={{ fontSize: 14 }}>{other.year}</span></span>
                      <span className="meta"><span className="who">{reasonLine(p, 2)}</span></span>
                    </span>
                    <span className="match tnum" aria-label={"Match strength " + Math.round(p.score)}>{Math.round(p.score)}</span>
                  </button>
                );
              })}

              <div className="stat-head" style={{ marginTop: 18, marginBottom: 6 }}>
                <span className="section-label" style={{ margin: 0 }}>Streaming now</span>
                <button className="link" style={{ fontSize: 14 }} onClick={() => setServicesOpen(true)}>{services.length ? services.length + (services.length === 1 ? " service" : " services") : "Any service"}</button>
              </div>
              {!movieId(anchorFilm) && <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>TMDB doesn't list this one as a film, so there's nothing to look up.</div>}
              {movieId(anchorFilm) && stream.state === "loading" && <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>Looking for what's streaming…</div>}
              {stream.state === "error" && (
                <div className="muted" style={{ fontSize: 14, padding: "6px 0" }}>Couldn't load streaming picks. <button className="link" style={{ fontSize: 14 }} onClick={() => setStreamTry((n) => n + 1)}>Try again</button></div>
              )}
              {stream.state === "done" && streamPairs.length === 0 && (
                <div className="empty" style={{ padding: "18px 0" }}>Nothing streaming{services.length ? " on your services" : ""} pairs strongly with this one.{services.length > 0 && <> <button className="link" onClick={() => setServicesOpen(true)}>Change services</button></>}</div>
              )}
              {streamPairs.map((p) => {
                const other = p.a.key === anchorFull.key ? p.b : p.a;
                return (
                  <button key={p.key} className="film-row partner" style={{ padding: "6px 0" }} onClick={() => openPair(p)}>
                    <Poster path={other.posterPath} title={other.name} size="w92" className="thumb" />
                    <span className="body">
                      <span className="title">{other.name} <span className="muted tnum" style={{ fontSize: 14 }}>{other.year}</span></span>
                      <span className="meta"><span className="who">{reasonLine(p, 2)}</span></span>
                      <span className="meta accent"><span className="who">{streamLine(p.stream)}</span></span>
                    </span>
                    <span className="match tnum" aria-label={"Match strength " + Math.round(p.score)}>{Math.round(p.score)}</span>
                  </button>
                );
              })}
              {stream.state === "done" && streamPairs.length > 0 && <p className="foot" style={{ margin: "8px 0 0" }}>Streaming data from JustWatch.</p>}
            </div>
          )}
        </>
      )}

      {view === "saved" && (
        <div>
          {saved.length === 0 && (
            <div className="empty">
              No saved double features yet. Open any pair and tap Save, or build your own around a film.
              <div style={{ marginTop: 12 }}><button className="link" onClick={() => setView("build")}>Build one</button></div>
            </div>
          )}
          {saved.map(({ pr, a, b }) => (
            <button key={pr.id} className="saved-row" onClick={() => onNight({ ...(scorePair(ix, a, b) || { a, b, reasons: [], key: a.key + "+" + b.key }), a, b, program: pr })}>
              <span className="saved-posters">
                <Poster path={a.posterPath} title={a.name} size="w92" />
                <Poster path={b.posterPath} title={b.name} size="w92" />
              </span>
              <span className="body">
                <span className="title">{pr.title || a.name + " + " + b.name}</span>
                <span className="meta">{a.name} then {b.name}</span>
                {pr.note && <span className="meta note">{pr.note}</span>}
                {pr.watched && <span className="meta accent">Watched {fmtDate(pr.watched)}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
      {servicesOpen && <ServicesSheet onClose={() => setServicesOpen(false)} />}
      {streamPair && <StreamSheet pair={streamPair} shelf={byKey} finish={finish} onClose={() => setStreamPair(null)} />}
    </div>
  );
}
// A pair with a film from outside the shelf (one you could stream, or one you searched for): the same night math and
// reasons as a shelf pair, plus where to watch. Nothing to log or save here, since one of the two isn't yours.
function StreamSheet({ pair, shelf, finish, onClose }) {
  const [order, setOrder] = useState(() => [pair.a, pair.b]);
  const [first, second] = order;
  const [brk] = usePref("shelf-break-min", 15);
  const plan = nightPlan(first, second, finish, brk);
  const label = (f) => (shelf.has(f.key) ? "On your shelf" : pair.stream && f.key === pair.outsider ? "Streaming" : "Not on your shelf");
  return (
    <Sheet title="Double feature" onClose={onClose} tall>
      <div className="night-posters">
        {order.map((f, i) => (
          <div key={f.key} className="night-film">
            <span className="night-n">{i + 1}</span>
            <Poster path={f.posterPath} title={f.name} size="w342" />
            <span className="title">{f.name}</span>
            <span className="muted tnum">{[f.year, runtimeLabel(f.runtime)].filter(Boolean).join(" · ")}</span>
            <span className={"night-where" + (shelf.has(f.key) ? "" : " out")}>{label(f)}</span>
          </div>
        ))}
        <button className="night-swap" onClick={() => setOrder([second, first])} aria-label="Swap the running order"><Icon d={I.swap} size={18} sw={2.2} /></button>
      </div>

      {pair.reasons?.length > 0 && (
        <section className="stat-section" style={{ gap: 0 }}>
          <div className="section-label">Why they pair</div>
          {pair.reasons.map((r) => (
            <div key={r.text} className="list-row"><span className={"why-dot why-" + r.kind} aria-hidden="true" /><span className="grow">{r.text.replace(/^\w/, (c) => c.toUpperCase())}</span></div>
          ))}
        </section>
      )}

      {pair.stream && (
        <section className="stat-section" style={{ gap: 0 }}>
          <div className="section-label">Where to watch {pair.a.key === pair.outsider ? pair.a.name : pair.b.name}</div>
          {pair.stream.on.map((p) => (
            <div key={p.id} className="list-row"><span className="grow">{p.name}</span><span className="muted" style={{ fontSize: 13 }}>{p.kind === "flatrate" ? "Subscription" : p.kind === "free" ? "Free" : "Free with ads"}</span></div>
          ))}
          {pair.stream.link && <a className="link" style={{ marginTop: 10, alignSelf: "flex-start" }} href={pair.stream.link} target="_blank" rel="noreferrer">See all the ways to watch</a>}
          <p className="foot" style={{ margin: "8px 0 0" }}>Streaming data from JustWatch. It changes often, so check before you settle in.</p>
        </section>
      )}

      {plan && (
        <section className="stat-section" style={{ gap: 0 }}>
          <div className="section-label">The night</div>
          <div className="list-row"><span className="grow muted">{brk ? `Running time, with a ${brk}-minute break` : "Running time, back to back"}</span><span className="tnum">{runtimeShort(plan.total)}</span></div>
          <div className="list-row"><span className="grow muted">Finish by</span><span>{FINISH.find((x) => x[0] === finish)?.[1]}</span></div>
          <div className="list-row"><span className="grow">Start by</span><span className="tnum accent" style={{ fontWeight: 600 }}>{plan.start}</span></div>
        </section>
      )}
    </Sheet>
  );
}
// One night: the pair, why it works, the math, and saving it as your own program.
export function NightSheet({ pair, programs, finish, setFinish, onSave, onDelete, onLog, onOpenFilm, onClose }) {
  const existing = pair.program || programs.find((p) => (p.a === pair.a.key && p.b === pair.b.key) || (p.a === pair.b.key && p.b === pair.a.key));
  const [order, setOrder] = useState(() => (existing && existing.a === pair.b.key ? [pair.b, pair.a] : [pair.a, pair.b]));
  const [title, setTitle] = useState(existing?.title || "");
  const [note, setNote] = useState(existing?.note || "");
  const [logged, setLogged] = useState(false);
  const [first, second] = order;
  const [brk] = usePref("shelf-break-min", 15);
  const plan = nightPlan(first, second, finish, brk);
  const save = () => onSave({ id: existing?.id || newId(), a: first.key, b: second.key, title: title.trim(), note: note.trim() });
  // Sharing swaps this sheet's contents for the card studio (Back returns, Done closes both), instead of a second
  // sheet: closing a sheet stacked in its place slid this one away and back in.
  const [sharing, setSharing] = useState(false);
  if (sharing) return (
    <Sheet title="Share the night" onClose={onClose} tall left={<button className="left" onClick={() => setSharing(false)}>Back</button>}>
      <DoubleShare night={{ a: first, b: second, title: title.trim(), reasons: (pair.reasons || []).map((r) => r.text), start: plan?.start, total: plan?.total, brk }} />
    </Sheet>
  );
  return (
    <Sheet title="Double feature" onClose={onClose} tall
      foot={(
        <div className="btn-row">
          <button className="btn btn-outline" onClick={() => { onLog(first, second, existing && { ...existing, a: first.key, b: second.key, title: title.trim(), note: note.trim() }); setLogged(true); }} disabled={logged}>
            {logged ? "Logged both" : "Watched both"}
          </button>
          <button className="btn btn-primary" onClick={() => { save(); onClose(); }}>{existing ? "Save changes" : "Save"}</button>
        </div>
      )}>
      <div className="night-posters">
        {order.map((f, i) => (
          <button key={f.key} className="night-film" onClick={() => onOpenFilm(f)}>
            <span className="night-n">{i + 1}</span>
            <Poster path={f.posterPath} title={f.name} size="w342" />
            <span className="title">{f.name}</span>
            <span className="muted tnum">{[f.year, runtimeLabel(f.runtime)].filter(Boolean).join(" · ")}</span>
          </button>
        ))}
        <button className="night-swap" onClick={() => setOrder([second, first])} aria-label="Swap the running order"><Icon d={I.swap} size={18} sw={2.2} /></button>
      </div>

      {pair.reasons?.length > 0 && (
        <section className="stat-section" style={{ gap: 0 }}>
          <div className="section-label">Why they pair</div>
          {pair.reasons.map((r) => (
            <div key={r.text} className="list-row"><span className={"why-dot why-" + r.kind} aria-hidden="true" /><span className="grow">{r.text.replace(/^\w/, (c) => c.toUpperCase())}</span></div>
          ))}
        </section>
      )}

      {plan && (
        <section className="stat-section" style={{ gap: 0 }}>
          <div className="section-label">The night</div>
          <div className="list-row"><span className="grow muted">{brk ? `Running time, with a ${brk}-minute break` : "Running time, back to back"}</span><span className="tnum">{runtimeShort(plan.total)}</span></div>
          <div className="list-row">
            <span className="grow muted">Finish by</span>
            <label className="sort">
              {FINISH.find((x) => x[0] === finish)?.[1]}<Icon d={I.down} size={12} sw={2.6} />
              <select value={finish} onChange={(e) => setFinish(+e.target.value)} aria-label="Finish by">
                {FINISH.map(([h, l]) => <option key={h} value={h}>{l}</option>)}
              </select>
            </label>
          </div>
          <div className="list-row"><span className="grow">Start by</span><span className="tnum accent" style={{ fontWeight: 600 }}>{plan.start}</span></div>
        </section>
      )}

      <button className="btn btn-outline" style={{ height: 46 }} onClick={() => setSharing(true)}>Share the night as a card</button>

      <section className="stat-section">
        <div className="section-label" style={{ marginBottom: 0 }}>Make it yours</div>
        <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name the night, e.g. Paranoia night" aria-label="Program name" maxLength={48} />
        <textarea className="notes" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why these two, snacks, who's coming" aria-label="Program note" />
        {existing && <button className="danger" style={{ alignSelf: "flex-start", fontSize: 15 }} onClick={() => { onDelete(existing.id); onClose(); }}>Delete this double feature</button>}
      </section>
    </Sheet>
  );
}
// The night as a shareable card: a double bill or a marquee, post or story, in any look.
function DoubleShare({ night }) {
  const [layout, setLayout] = usePref("shelf-double-card", "bill");
  const [size, setSize] = usePref("shelf-card-size", "post");
  const [lookPref, setLook] = usePref("shelf-double-look", "");   // "" = match the app
  const look = lookPref || appLookId();
  const [msg, setMsg] = useState("");
  const key = [night.a.key, night.b.key, night.title, night.start, look, size].join("|");
  const card = useCardRender(() => drawDouble(night, { look, size, layout }), [key, layout]);
  const thumbs = useCardRender(async () => {
    const next = {};
    for (const [k] of DOUBLE_LAYOUTS) { try { next[k] = await drawDouble(night, { look, size, layout: k, sc: 0.3 }); } catch {} }
    return next;
  }, [key], { delay: 400 }).url || {};
  const name = night.title || night.a.name + " and " + night.b.name;
  const share = async () => setMsg(await shareImage(card.blob && !card.busy ? card.blob : await card.latest(), fileName(name), name));
  return (
      <div className="stat-section share-studio">
        <div className={"collage-preview" + (card.busy ? " busy" : "") + (size === "story" ? " story" : "")}>
          {card.url ? <img src={card.url} alt={`${name}, a double feature card`} /> : <div className="collage-wait muted">Drawing the card…</div>}
        </div>
        <SizePicker value={size} onChange={setSize} />
        <LayoutPicker layouts={DOUBLE_LAYOUTS} value={layout} onChange={setLayout} thumbs={thumbs} label="Card layout" size={size} />
        <LookPicker look={look} onChange={setLook} label="Card look" />
        <button className="btn btn-primary" style={{ height: 48 }} disabled={!card.url} onClick={share}>Share</button>
        {(msg || card.error) && <span className="muted" style={{ fontSize: 13 }}>{msg || "Couldn't draw the card."}</span>}
      </div>
  );
}
