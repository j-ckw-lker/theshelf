// Home: tonight's pick, its filters, and today's shelves.
import { useEffect, useState, useRef, useLayoutEffect, useMemo, useCallback } from "react";
import { todayISO, hashStr, rng, shuffled, img, runtimeLabel, stars, peopleLabel, yearsSince } from "../lib.js";
import { useStored, usePref } from "../data/prefs.js";
import { filterTest, activeFilterLabels, dealShelves } from "../shelves.js";
import { seasonActive } from "../seasons.js";
import { logImgProblem, preloadFilm, HERO_SIZES, heroSrcSet, warmHero, whenIdle, logoPng } from "../services/images.js";
import { LOOKS, lookOf } from "../theme/registry.js";
import { Icon, I } from "../components/Icon.jsx";
import { Poster } from "../components/Poster.jsx";
import { LogoTitle } from "../components/LogoTitle.jsx";
import { Sheet } from "../components/Sheet.jsx";

export function useHomeState() {
  const [home, setHome] = useStored("shelf-home", { date: todayISO(), seed: 0, pick: 0 });
  useEffect(() => {
    const check = () => { if (home.date !== todayISO()) setHome({ date: todayISO(), seed: 0, pick: 0 }); };
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [home.date, setHome]);
  return [home, setHome];
}
// Shuffle bag: picks come from films not shown recently, so Pick another works through the whole eligible pool
// before anything repeats (across days too). Seeded by date + n, so the day's pick stays put until you reroll.
function pickFrom(list, date, n, recent) {
  if (!list.length) return null;
  const seen = new Set(recent || []);
  const fresh = list.filter((f) => !seen.has(f.key));
  const last = recent && recent[recent.length - 1];
  // Whole pool shown: start a new round, but never hand back the film that was just on screen.
  const pool = fresh.length ? fresh : list.length > 1 ? list.filter((f) => f.key !== last) : list;
  return pool[Math.floor(rng(hashStr(date + ":pick") + n * 7919)() * pool.length)];
}
const RECENT_PICKS_MAX = 2000;

// ─── Tonight 2.0 ────────────────────────────────────────────────────────
// Everything here lives in shelf-home, which starts over each day: home.time ("90" minutes or "23:30" finish-by),
// home.skip (films waved off for tonight; the collection and watch history never hear about it) and home.short
// (the three-film shortlist, kept by key so choosing one of them doesn't reshuffle the other two).
const minutesLeft = (t, now = new Date()) => {
  if (!t) return null;
  if (/^\d+$/.test(t)) return +t;
  const [h, m] = t.split(":").map(Number);
  const left = h * 60 + m - (now.getHours() * 60 + now.getMinutes());
  return left < 0 ? left + 1440 : left;   // "by 1:00" at 10 pm means tonight, not this morning
};
const clockLabel = (d) => d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?([AP])M$/i, (x, a) => a.toLowerCase() + "m");
// Home's own narrowing on top of Tonight's filters. The filter sheet uses it too, so both counts agree.
export const tonightTest = (home) => {
  const budget = minutesLeft(home.time), skip = new Set(home.skip || []);
  return (f) => !skip.has(f.key) && (budget == null || (!!f.runtime && f.runtime <= budget));
};
// One line on why this film tonight, from what the app already knows: watch history, your rating, season, feel.
function reasonFor(f, defs, timed) {
  const bits = [];
  if (!f.lastWatched) bits.push("Never logged");
  else {
    const y = Math.floor(yearsSince(f.lastWatched));
    if (y >= 1) bits.push(y === 1 ? "Not seen in a year" : `Not seen in ${y} years`);
  }
  if (f.rating === 5) bits.push("5 stars");
  const opts = (key) => defs.find((d) => d[0] === key)?.[2] || [];
  const season = opts("season").find(([id, , t]) => seasonActive(id) && t(f));
  if (season) bits.push(season[1] + " season");
  const feel = opts("feel").find(([id, , t]) => id !== "unfelt" && t(f));
  if (feel) bits.push(feel[1]);
  // With a time limit set, when it ends matters most, so it leads.
  const end = timed && f.runtime ? ["Done by " + clockLabel(new Date(Date.now() + f.runtime * 60000))] : [];
  return [...end, ...bits].slice(0, 3).join(" · ");
}
// Keep the shortlist's films that still fit, the hero first; top up from films not shown lately.
function fillShort(keep, pick, pool, recent, seed) {
  const keys = keep.includes(pick.key) ? keep : [pick.key];
  const seen = new Set(recent);
  const rest = shuffled(pool.filter((f) => !keys.includes(f.key)), rng(seed)).sort((a, b) => seen.has(a.key) - seen.has(b.key));
  return [...keys, ...rest.map((f) => f.key)].slice(0, 3);
}
function usePullToRefresh(onRefresh, enabled) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const pullRef = useRef(0);
  const busy = useRef(false);
  useEffect(() => {
    if (!enabled) return;
    let startY = null, startX = 0, axis = null, pulling = false;
    const set = (v) => { pullRef.current = v; setPull(v); };
    const onStart = (e) => {
      if (busy.current || window.scrollY > 0 || document.body.style.overflow === "hidden") return;
      startY = e.touches[0].clientY; startX = e.touches[0].clientX; axis = null;
    };
    const onMove = (e) => {
      if (startY == null) return;
      // Lock the gesture's direction on its first few pixels: a sideways swipe through a shelf row
      // is never a pull, even if the finger drifts downward along the way.
      if (!axis) {
        const dx = Math.abs(e.touches[0].clientX - startX), dy = Math.abs(e.touches[0].clientY - startY);
        if (dx < 6 && dy < 6) return;
        axis = dx > dy ? "x" : "y";
        if (axis === "x") { startY = null; return; }
      }
      const d = e.touches[0].clientY - startY;
      if (d > 0 && window.scrollY <= 0) {
        pulling = true;
        set(Math.min(110, d * 0.5));
        if (e.cancelable) e.preventDefault();
      } else if (pulling) { pulling = false; set(0); }
    };
    const onEnd = () => {
      if (startY == null) return;
      startY = null;
      if (!pulling) return;
      pulling = false;
      if (pullRef.current >= 64) {
        busy.current = true; setRefreshing(true); set(56);
        setTimeout(() => { onRefresh(); busy.current = false; setRefreshing(false); set(0); }, 650);
      } else set(0);
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [onRefresh, enabled]);
  return { pull, refreshing, dragging: pull > 0 && !refreshing };
}
export function Home({ films, defs, recipes, filters, setFilters, home, setHome, onOpen, onSeeAll, onSearch, onScan, onFilters, active, deck = [], deckDays = 7, onDeckPin, onDeckRemove, onDeckPick, onDeckAll }) {
  const [lookId] = usePref("shelf-look", "archive");
  const look = lookOf(lookId);
  const budget = minutesLeft(home.time);
  const skipKey = (home.skip || []).join();
  const eligible = useMemo(() => { const ok = tonightTest(home); return films.filter((f) => filterTest(defs, filters)(f) && ok(f)); },
    [films, defs, filters, budget, skipKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // A film pinned for tonight from On deck takes the hero; otherwise it's the day's pick.
  const tonight = deck.find((x) => x.tonight);
  const [failedHero, setFailedHero] = useState(null);   // backdrop path that failed once; it gets one plain retry
  const [recent, setRecent] = useStored("shelf-pick-recent", []);   // film keys already shown as the pick, oldest first
  // The current pick is pinned by key so marking it seen doesn't reshuffle it; a new one is drawn when the day,
  // the reroll counter or the filters move it off the shelf.
  const held = home.key && eligible.find((f) => f.key === home.key);
  const daily = held || pickFrom(eligible, home.date, home.pick, recent);
  const pick = tonight ? tonight.f : daily;
  const heroRetry = pick && failedHero === pick.backdrop ? 1 : 0;
  const extra = home.more || 0;
  const [deal] = usePref("shelf-deal-count", 6);
  const [pins, setPins] = useStored("shelf-pinned-shelves", []);   // shelf ids that stay at the top of Today's shelves
  const shelves = useMemo(() => {
    const seed = hashStr(home.date) + home.seed * 104729;
    return dealShelves(recipes, seed, deal + extra * 3, pins);
  }, [recipes, home.date, home.seed, extra, deal, pins]);
  const dealt = shelves.filter((s) => !s.pinned).length;
  const canDealMore = dealt === deal + extra * 3 && recipes.length > shelves.length;
  // Pinning moves a shelf to the top of the list. Keep the page where it was instead of letting the view follow the shelf up.
  const pinY = useRef(null);
  const togglePin = (id) => { pinY.current = window.scrollY; setPins((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); };
  useLayoutEffect(() => { if (pinY.current != null) { window.scrollTo(0, pinY.current); pinY.current = null; } }, [pins]);
  const labels = activeFilterLabels(defs, filters);
  const filterLabel = labels.length === 0 ? "Filters" : labels.length === 1 ? labels[0] : labels[0] + " +" + (labels.length - 1);

  const [three, setThree] = usePref("shelf-tonight-three", false);
  const byKey = useMemo(() => new Map(eligible.map((f) => [f.key, f])), [eligible]);
  const showShort = three && pick && !tonight && eligible.length > 1;
  const shortKeys = useMemo(() => !showShort ? [] : fillShort((home.short || []).filter((k) => byKey.has(k)), pick, eligible, recent, hashStr(home.date + ":short") + home.pick),
    [showShort, byKey, pick && pick.key, home.short]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (showShort && shortKeys.join() !== (home.short || []).join()) setHome((h) => ({ ...h, short: shortKeys })); }, [shortKeys.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const skip = (f) => setHome((h) => ({ ...h, skip: [...(h.skip || []), f.key], short: (h.short || []).filter((k) => k !== f.key), ...(f.key === pick.key ? { key: null, pick: h.pick + 1 } : {}) }));
  const setTime = (t) => setHome((h) => ({ ...h, time: t || undefined, key: null }));
  const toggle = (key, o) => setFilters({ ...filters, [key]: filters[key] === o ? "any" : o });
  const by = home.time && home.time.includes(":") ? home.time : null;

  // Remember what's been shown. When every eligible film has had its turn, start a fresh round (minus the current one).
  useEffect(() => {
    if (!daily) return;
    if (home.key !== daily.key) setHome((h) => ({ ...h, key: daily.key }));
    setRecent((r) => {
      if (r[r.length - 1] === daily.key) return r;
      const had = new Set(r);
      const done = eligible.every((f) => f.key === daily.key || had.has(f.key));
      // A finished round only forgets this pool's films, so a narrow filter doesn't wipe the rest of the history.
      const pool = done && new Set(eligible.map((f) => f.key));
      const next = [...r.filter((k) => k !== daily.key && !(pool && pool.has(k))), daily.key];
      return next.length > RECENT_PICKS_MAX ? next.slice(-RECENT_PICKS_MAX) : next;
    });
  }, [daily && daily.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Quietly fetch the hero art for the next few "Pick another" films, one at a time while the phone is idle,
  // so the banner and title are already there when you tap.
  const nextKey = !tonight && daily && eligible.length > 1 ? pickFrom(eligible, home.date, home.pick + 1, recent)?.key : null;
  useEffect(() => {
    if (!nextKey || !active) return;
    let stop = false, n = 1;
    const step = () => {
      if (stop || n > 5) return;
      const f = pickFrom(eligible, home.date, home.pick + n++, recent);
      if (f && f.key !== daily.key) warmHero(f);
      setTimeout(step, 700);
    };
    const cancel = whenIdle(step);
    return () => { stop = true; cancel(); };
  }, [nextKey, active]); // eslint-disable-line react-hooks/exhaustive-deps
  // Remember this hero so the next cold open can start downloading its art before the app has even booted (see index.html).
  useEffect(() => {
    if (!pick) return;
    try { localStorage.setItem("shelf-hero", JSON.stringify({ b: pick.backdrop || null, l: pick.logo ? logoPng(pick.logo) : null })); } catch {}
  }, [pick && pick.key, pick && pick.backdrop, pick && pick.logo]); // eslint-disable-line react-hooks/exhaustive-deps

  const another = () => {
    if (eligible.length < 2) return;
    setHome({ ...home, pick: home.pick + 1, key: null });
  };
  const refresh = useCallback(() => {
    setHome((h) => ({ ...h, seed: h.seed + 1, more: 0 }));
  }, [setHome]);
  const { pull, refreshing, dragging } = usePullToRefresh(refresh, active);

  return (
    <>
      <div className="ptr" aria-live="polite" style={{ opacity: refreshing ? 1 : Math.min(1, pull / 64) }}>
        <div className={"ptr-ring" + (refreshing ? " spinning" : "")}>
          <span style={{ display: "grid", transform: `rotate(${pull >= 64 && !refreshing ? 180 : 0}deg)` }}><Icon d={I.arrow} size={15} sw={2.6} /></span>
        </div>
        <span>{refreshing ? "Dealing a fresh shelf" : pull >= 64 ? "Release to refresh" : pull > 0 ? "Pull to refresh" : ""}</span>
      </div>

      <div style={{ transform: `translateY(${pull}px)`, transition: dragging ? "none" : "transform 0.3s cubic-bezier(.2,.9,.3,1)" }}>
        <div className="hero">
          <div className="hero-bg">
            {pick && pick.backdrop && (
              <img key={pick.backdrop + heroRetry} style={{ objectPosition: "center " + pick.backdropPos }}
                {...(heroRetry
                  ? { src: img(pick.backdrop, "w780") + "?r=" + heroRetry }   // after a failure: one plain request under a new address, so nothing stale can answer it
                  : { src: img(pick.backdrop, "w780"), srcSet: heroSrcSet(pick.backdrop), sizes: HERO_SIZES, fetchPriority: "high", decoding: "async" })}
                onError={(e) => { logImgProblem(e.currentTarget.currentSrc || e.currentTarget.src, heroRetry ? "hero retry failed" : "hero"); if (!heroRetry) setFailedHero(pick.backdrop); }} alt="" />
            )}
          </div>
          <div className="hero-top">
            <span className="brand">{look === LOOKS.archive ? "The Shelf" : <>{look.brand[0]} <em>{look.brand[1]}</em></>}</span>
            <span style={{ display: "flex", gap: 10 }}>
              <button className="icon-btn glass" onClick={onScan} aria-label="Store mode: scan a barcode"><Icon d={I.scan} size={18} sw={2} /></button>
              <button className="icon-btn glass" onClick={onSearch} aria-label="Search the library"><Icon d={I.search} size={17} sw={2.2} /></button>
            </span>
          </div>
          <div className="hero-bottom">
            {tonight && <span className="caps-badge solid">Tonight</span>}
            {pick ? (
              <button className="hero-title" onClick={() => onOpen(pick)} aria-label={"Open " + pick.name}>
                <LogoTitle key={pick.key} film={pick} />
              </button>
            ) : (
              <span style={{ fontSize: 22, fontWeight: 700 }}>Nothing on the shelf fits every filter.</span>
            )}
            {pick && pick.rating != null && <span className="hero-stars">{stars(pick.rating)}</span>}
          </div>
        </div>

        <div style={{ padding: "6px 20px 0", display: "flex", flexDirection: "column", gap: 14 }}>
          {pick ? (
            <>
              <div className="pick-meta tnum">
                <span>{pick.year}</span>
                {pick.runtime && <span>{runtimeLabel(pick.runtime)}</span>}
                {pick.directors.length > 0 && <span>{peopleLabel(pick.directors)}</span>}
                {pick.rating != null && <span className="accent rating">{stars(pick.rating)}</span>}
              </div>
              {!tonight && !showShort && (() => { const r = reasonFor(pick, defs, budget != null); return r && <div className="pick-why">{r}</div>; })()}
              <div className="btn-row">
                <button className="btn btn-primary" onClick={() => onOpen(pick)}>Details</button>
                {tonight
                  ? <button className="btn btn-outline" onClick={() => onDeckPin(tonight)}>Not tonight</button>
                  : <button className="btn btn-outline btn-another" onClick={another} disabled={eligible.length < 2}><span className="btn-ico"><Icon d={I.shuffle} size={16} sw={2.2} /></span>{look.another}</button>}
              </div>
            </>
          ) : (
            <div className="btn-row">
              <button className="btn btn-primary" onClick={onFilters}>Loosen filters</button>
              <button className="btn btn-outline" onClick={() => { onFilters("reset"); setTime(null); }}>Reset all</button>
            </div>
          )}
          <div className="fmt-pills tonight-presets" role="group" aria-label="Quick picks">
            <button className={"chip" + (home.time === "90" ? " on" : "")} aria-pressed={home.time === "90"} onClick={() => setTime(home.time === "90" ? null : "90")}>90 minutes</button>
            <label className={"chip chip-time" + (by ? " on" : "")}>
              {by ? "Done by " + clockLabel(new Date("2000-01-01T" + by)) : "Finish by…"}
              <input type="time" value={by || ""} onChange={(e) => setTime(e.target.value)} aria-label="Finish by" />
            </label>
            <button className={"chip" + (filters.mood === "comfort" ? " on" : "")} aria-pressed={filters.mood === "comfort"} onClick={() => toggle("mood", "comfort")}>Comfort</button>
            <button className={"chip" + (filters.seen === "never" ? " on" : "")} aria-pressed={filters.seen === "never"} onClick={() => toggle("seen", "never")}>Unseen</button>
          </div>
          <div className="tonight-line">
            <span className="tnum">{eligible.length === 1 ? "1 film fits" : eligible.length + " films fit"}{labels.length || budget != null ? "" : " tonight"}</span>
            <span style={{ display: "flex", gap: 16 }}>
              {!tonight && eligible.length > 1 && <button className="filter-btn" onClick={() => setThree(!three)} aria-pressed={!!three}>{three ? "Just one" : "Shortlist 3"}</button>}
              <button className="filter-btn" onClick={onFilters}>{filterLabel}<Icon d={I.down} size={11} sw={2.8} /></button>
            </span>
          </div>
          {showShort && (
            <div className="shortlist">
              {shortKeys.map((k) => byKey.get(k)).filter(Boolean).map((f) => {
                const on = f.key === pick.key;
                return (
                  <div key={f.key} className="deck-row">
                    <button className="deck-row-main" onClick={() => (on ? onOpen(f) : setHome((h) => ({ ...h, key: f.key })))} onPointerDown={() => preloadFilm(f)}
                      aria-label={on ? "Open " + f.name : "Make " + f.name + " tonight's pick"}>
                      <span className={"deck-thumb" + (on ? " on" : "")}><Poster path={f.posterPath} title={f.name} size="w92" className="thumb" /></span>
                      <span className="body">
                        <span className="title">{f.name} <span className="muted tnum">{f.year}</span></span>
                        <span className="meta">{[runtimeLabel(f.runtime), peopleLabel(f.directors)].filter(Boolean).join(" · ")}</span>
                        <span className={"meta small" + (on ? " accent" : "")}>{reasonFor(f, defs, budget != null) || "On your shelf"}</span>
                      </span>
                    </button>
                    <button className="deck-ib" onClick={() => skip(f)} aria-label={"Not tonight: " + f.name}><Icon d={I.close} size={16} sw={2.6} /></button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="deal-head">
          <span>Today's shelves</span>
          <button className="filter-btn" style={{ fontSize: 14 }} onClick={refresh}><Icon d={I.shuffle} size={15} sw={2.2} />Shuffle shelves</button>
        </div>
        {shelves.map((s) => (
          <section className={"shelf" + (s.pinned ? " pinned" : "")} key={s.id} aria-label={s.title}>
            <div className="shelf-head">
              <div>
                <h2>{s.title}</h2>
                <p>{`${s.films.length} ${s.kind === "person" ? "on your shelf" : "films"}`}</p>
              </div>
              <span className="shelf-links">
                <button className={"shelf-pin" + (s.pinned ? " on" : "")} onClick={() => togglePin(s.id)} aria-pressed={!!s.pinned}
                  aria-label={(s.pinned ? "Unpin " : "Pin ") + s.title + (s.pinned ? "" : " to Home")}><Icon d={I.pin} size={16} sw={2} /></button>
                <button className="link" onClick={(e) => onSeeAll(s, e.currentTarget)}>See all</button>
              </span>
            </div>
              <div className="shelf-row">
                {s.deal.map((f) => (
                  <button key={f.key} data-key={f.key} className="shelf-item" onPointerDown={() => preloadFilm(f)} onClick={(e) => onOpen(f, e)}>
                    <Poster path={f.posterPath} title={f.name} size="w185" />
                    <span>{s.sub(f)}</span>
                  </button>
                ))}
              </div>
          </section>
        ))}
        {canDealMore && (
          <div className="deal-more">
            <button className="btn btn-outline" onClick={() => setHome((h) => ({ ...h, more: (h.more || 0) + 1 }))}>
              <Icon d={I.plus} size={16} sw={2.4} />Deal three more
            </button>
          </div>
        )}
      </div>
    </>
  );
}
export function FilterSheet({ films, defs, filters, setFilters, onClose, extra = () => true }) {
  films = films.filter(extra);
  const matching = films.filter(filterTest(defs, filters)).length;
  const groups = useMemo(() => defs.map(([key, label, opts]) => {
    const base = films.filter(filterTest(defs, filters, key === "feel" ? null : key)); // feel counts keep the feels already picked, since each pick narrows
    return { key, label, opts: opts.map(([o, l, test]) => ({ o, l, n: base.filter(test).length })) };
  }), [films, defs, filters]);
  // Feel takes several picks (films must have all of them); every other group takes one.
  const picks = (key) => [].concat(filters[key] && filters[key] !== "any" ? filters[key] : []);
  const isOn = (key, o) => picks(key).includes(o);
  const set = (key, o) => setFilters({ ...filters, [key]: key === "feel" ? (isOn(key, o) ? picks(key).filter((x) => x !== o) : [...picks(key), o]) : (filters[key] === o ? "any" : o) });
  // Long groups (People, Shelf) show their first dozen plus whatever's picked, with the rest one tap away.
  const [open, setOpen] = useState({});
  const CAP = 12;
  const shownGroups = groups.filter((g) => g.opts.length);
  return (
    <Sheet title="Tonight's filters" onClose={onClose} tall
      left={<button className="left" onClick={() => setFilters({})}>Reset</button>}
      sub={<nav className="fjump" aria-label="Jump to a section">
        {shownGroups.map((g) => {
          const n = picks(g.key).length;
          return (
            <button key={g.key} className={n ? "on" : ""} onClick={() => document.getElementById("tf-" + g.key)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              {g.label.split(" ")[0]}{n > 0 && <span className="tnum"> {n}</span>}
            </button>
          );
        })}
      </nav>}
      foot={<button className="btn btn-primary" onClick={onClose} disabled={!matching}>{matching ? `Pick from ${matching} films` : "Nothing matches yet"}</button>}>
      {shownGroups.map((g) => (
        <div key={g.key} id={"tf-" + g.key} className="tf-group">
          <div className="section-label">{g.label}</div>
          <div className="tag-row">
            {g.opts.filter((x, i) => open[g.key] || i < CAP || isOn(g.key, x.o)).map(({ o, l, n }) => {
              const on = isOn(g.key, o);
              return (
                <button key={o} className={"chip tnum" + (on ? " on" : "") + (!on && n === 0 ? " dim" : "")} aria-pressed={on} onClick={() => set(g.key, o)}>
                  {l} · {n}
                </button>
              );
            })}
            {g.opts.length > CAP && (
              <button className="chip chip-more" onClick={() => setOpen({ ...open, [g.key]: !open[g.key] })} aria-expanded={!!open[g.key]}>
                {open[g.key] ? "Fewer" : `All ${g.opts.length}`}
              </button>
            )}
          </div>
        </div>
      ))}
    </Sheet>
  );
}
