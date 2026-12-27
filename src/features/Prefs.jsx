// Preferences: streaming services, Home and Library settings, About (build, update, image problems).
import { useState, useEffect, useSyncExternalStore } from "react";
import { store, textMatch, reloadToNew } from "../lib.js";
import { img, tmdb } from "../services/tmdb.js";
import { loadProviders } from "../services/streaming.js";
import { useServices, useHiddenTags, usePref } from "../data/prefs.js";
import { hasUnsaved, onUnsaved, retrySaves } from "../data/saves.js";
import { Icon, I } from "../components/Icon.jsx";
import { Sheet } from "../components/Sheet.jsx";
import { IMG_PROBLEMS_KEY, readImgProblems } from "../services/images.js";
import { FINISH } from "../data/pairs.js";
import { SegRow, Switch, PickRow } from "../components/controls.jsx";
import { FADE_MODES, useFade, SORTS, LIBRARY_VIEWS } from "./Library.jsx";

// Pick the streaming services you have. The list is TMDB's own for your region, most prominent first.
export function ServicesSheet({ onClose }) {
  const [picked, setPicked] = useServices();
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    let dead = false;
    loadProviders(tmdb).then((l) => !dead && setList(l)).catch((e) => !dead && setError(e.message || "Couldn't load the list."));
    return () => { dead = true; };
  }, []);
  const toggle = (id) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  const query = textMatch(q);
  const shown = (list || []).filter((p) => !query || query(p.name));
  return (
    <Sheet title="Streaming services" tall onClose={onClose}>
      <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.4 }}>Double feature picks only suggest films playing on the services you choose. Choose none to see anything that streams. Streaming data from JustWatch.</p>
      <label className="search" style={{ margin: 0 }}>
        <Icon d={I.search} size={16} sw={2.2} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a service" aria-label="Find a streaming service" />
      </label>
      {!list && !error && <div className="empty">Loading services…</div>}
      {error && <div className="empty">{error}</div>}
      <div className="deck-add-list">
        {shown.map((p) => {
          const on = picked.includes(p.id);
          return (
            <button key={p.id} className="film-row" onClick={() => toggle(p.id)} aria-pressed={on}>
              <span className="svc-logo">{p.logo && <img src={img(p.logo, "w92")} alt="" loading="lazy" />}</span>
              <span className="body"><span className="title">{p.name}</span></span>
              <span className={"deck-check" + (on ? " on" : "")}><Icon d={on ? I.check : I.plus} size={16} sw={2.6} /></span>
            </button>
          );
        })}
        {list && shown.length === 0 && <div className="empty">No service matches "{q.trim()}".</div>}
      </div>
    </Sheet>
  );
}
// Is a newer build live? An installed app can sit suspended on an old build for days; this asks the server which build is current.
const BUILD = typeof __BUILD__ !== "undefined" ? __BUILD__ : { id: "dev", at: "" };
async function liveBuildId() {
  try { const r = await fetch("/version.json?t=" + Date.now(), { cache: "no-store" }); return r.ok ? (await r.json()).id || null : null; } catch { return null; }
}
// About > Image problems: the last pictures that failed to load, newest last. Cleared with one tap.
function ImgProblemsRow() {
  const [list, setList] = useState(readImgProblems);
  if (!list.length) return <div className="pref-cell"><span className="grow">Image problems</span><span className="muted">None</span></div>;
  const last = list[list.length - 1];
  return (
    <div className="pref-cell" style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
      <span className="grow">Image problems ({list.length})</span>
      <button className="link" onClick={() => { store.set(IMG_PROBLEMS_KEY, "[]"); setList([]); }}>Clear</button>
      <span className="muted" style={{ flexBasis: "100%", fontSize: 12, wordBreak: "break-all" }}>
        {last.note} · {last.url} · {new Date(last.t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · {last.online ? "online" : "offline"} · {last.sw ? "SW on" : "SW off"}
      </span>
    </div>
  );
}
// The bar at the top of the screen. A save that failed outranks a new version: reloading would lose what's only in memory.
export function UpdateBar() {
  const unsaved = useSyncExternalStore(onUnsaved, hasUnsaved);
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (BUILD.id === "dev") return;
    let alive = true;
    const check = async () => { const id = await liveBuildId(); if (alive && id && id !== BUILD.id) setStale(true); };
    const onVis = () => { if (document.visibilityState === "visible") check(); };
    const t0 = setTimeout(check, 4000), tick = setInterval(check, 10 * 60 * 1000);
    document.addEventListener("visibilitychange", onVis);
    return () => { alive = false; clearTimeout(t0); clearInterval(tick); document.removeEventListener("visibilitychange", onVis); };
  }, []);
  if (unsaved) return <div className="update-bar" role="alert"><span>Not saved yet. Keep the app open.</span><button className="link" onClick={retrySaves}>Try again</button></div>;
  if (!stale) return null;
  return <div className="update-bar" role="status"><span>A new version is ready.</span><button className="link" onClick={reloadToNew}>Reload</button></div>;
}
// A row that opens into a list of films, each with one thing to do to it.
function FilmsCell({ label, films, action, onAction }) {
  const [open, setOpen] = useState(false);
  const count = films.length + (films.length === 1 ? " film" : " films");
  return (
    <>
      <button className="pref-cell" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="grow">{label || count}</span>
        <span className="pref-val">{label ? count : open ? "Hide" : "Show"}<Icon d={I.down} size={12} sw={2.6} /></span>
      </button>
      {open && films.map((f) => (
        <div className="pref-cell" key={f.key}>
          <span className="grow">{f.name} <span className="muted tnum">{f.year}</span></span>
          <button className="link" onClick={() => onAction(f.key)}>{action}</button>
        </div>
      ))}
    </>
  );
}
export function Prefs({ finish, setFinish, removed = [], onRestore, blocked = [], onUnblock }) {
  const [view, setView] = usePref("shelf-libview", "wall");
  const [sort, setSort] = usePref("shelf-sort", "az");
  const [cols, setCols] = usePref("shelf-wallcols", 4);
  const fadeState = useFade();
  const [randomPick, setRandomPick] = usePref("shelf-random-pick", false);
  const [deal, setDeal] = usePref("shelf-deal-count", 6);
  const [brk, setBrk] = usePref("shelf-break-min", 15);
  const [countDigital, setCountDigital] = usePref("shelf-count-digital", false);
  const [hideSell, setHideSell] = usePref("shelf-hide-sell", false);
  const [deckDays, setDeckDays] = usePref("shelf-deck-days", 7);
  const sellRemoved = useHiddenTags()[0].includes("sell");
  const [services] = useServices();
  const [servicesOpen, setServicesOpen] = useState(false);
  const [checked, setChecked] = useState(null);
  return (
    <div className="page prefs">
      <div className="page-head"><h1>Preferences</h1></div>
      <section>
        <div className="section-label caps pref-sec">Library</div>
        <div className="you-group">
          <PickRow label="Opens as" value={view} options={LIBRARY_VIEWS} onChange={setView} />
          <PickRow label="Sort by" value={SORTS[sort] ? sort : "az"} options={Object.entries(SORTS).map(([k, [l]]) => [k, l])} onChange={setSort} />
          <SegRow label="Poster size" value={cols} options={[[3, "L"], [4, "M"], [5, "S"]]} onChange={setCols} />
          <PickRow label="Fade watched films" value={fadeState.fade} options={FADE_MODES} onChange={fadeState.choose} />
        </div>
      </section>
      <section>
        <div className="section-label caps pref-sec">Home</div>
        <div className="you-group">
          <Switch label="New pick every time you open the app" on={randomPick} onChange={setRandomPick} />
          <PickRow label="Shelves per deal" value={deal} options={[[3, "3"], [6, "6"], [9, "9"]]} onChange={setDeal} />
          {blocked.length > 0 && <FilmsCell label="Blocked from shelves" films={blocked} action="Unblock" onAction={onUnblock} />}
        </div>
        <p className="foot pref-foot">Off: Home keeps the same pick all day until you tap Pick another. To block a film from Home's shelves, hold its poster.</p>
      </section>
      <section>
        <div className="section-label caps pref-sec">On deck</div>
        <div className="you-group">
          <PickRow label="Films stay on deck" value={deckDays} options={[[3, "3 days"], [5, "5 days"], [7, "7 days"], [10, "10 days"], [14, "14 days"]]} onChange={setDeckDays} />
        </div>
        <p className="foot pref-foot">A film also leaves the moment you log a watch of it.</p>
      </section>
      <section>
        <div className="section-label caps pref-sec">Double features</div>
        <div className="you-group">
          <PickRow label="Finish by" value={finish} options={FINISH} onChange={setFinish} />
          <PickRow label="Break between films" value={brk} options={[[0, "None"], [10, "10 min"], [15, "15 min"], [20, "20 min"], [30, "30 min"]]} onChange={setBrk} />
          <button className="pref-cell" onClick={() => setServicesOpen(true)}>
            <span className="grow">Streaming services</span>
            <span className="pref-val">{services.length ? services.length + " chosen" : "Any"}<Icon d={I.chev} size={12} sw={2.6} /></span>
          </button>
        </div>
        <p className="foot pref-foot">Streaming picks in the double feature builder only suggest films playing on these. Pick none to see anything that streams.</p>
        {servicesOpen && <ServicesSheet onClose={() => setServicesOpen(false)} />}
      </section>
      <section>
        <div className="section-label caps pref-sec">Collection</div>
        <div className="you-group">
          <Switch label="Count digital-only films" on={countDigital} onChange={setCountDigital} />
          {!sellRemoved && <Switch label="Hide films tagged Sell" on={hideSell} onChange={setHideSell} />}
        </div>
        <p className="foot pref-foot">Off: films you only own digitally stay out of your shelf count, Home and Stats. Filter the Library by Digital to see them.</p>
      </section>
      {removed.length > 0 && (
        <section>
          <div className="section-label caps pref-sec">Removed from collection</div>
          <div className="you-group">
            <FilmsCell films={removed} action="Restore" onAction={onRestore} />
          </div>
          <p className="foot pref-foot">Restoring brings a film back with its copies, tags and notes. Watch history was never touched.</p>
        </section>
      )}
      <section>
        <div className="section-label caps pref-sec">About</div>
        <div className="you-group">
          <div className="pref-cell"><span className="grow">Version</span><span className="muted tnum">{BUILD.id}{BUILD.at ? " · " + new Date(BUILD.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""}</span></div>
          <div className="pref-cell"><span className="grow">{checked === null ? "Running the latest?" : checked === "same" ? "You're on the latest build" : checked === "new" ? "A newer build is live" : "Couldn't check (offline?)"}</span><button className="link" onClick={async () => { const id = await liveBuildId(); setChecked(!id ? "err" : id === BUILD.id ? "same" : "new"); if (id && id !== BUILD.id) reloadToNew(); }}>{checked === "new" ? "Reloading…" : "Check"}</button></div>
          <ImgProblemsRow />
        </div>
      </section>
    </div>
  );
}
