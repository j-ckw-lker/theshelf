// The You tab: the hub for diary, deck, stats and settings.
import { Icon, I } from "../components/Icon.jsx";
import { useMemo } from "react";
import { thisYear, fmtDate, stars } from "../lib.js";
import { preloadFilm } from "../services/images.js";
import { useWatchArt, useWatchBanner } from "../services/art.js";
import { getPref } from "../data/prefs.js";
import { lookOf } from "../theme/registry.js";
import { Poster, Banner } from "../components/Poster.jsx";
import { allWatches } from "../data/watches.js";
import { PickInfo } from "./FilmColor.jsx";
import { DeckShelf } from "./Deck.jsx";
import { COP_NAME, COP_TOTAL } from "../data/challenge.js";

const YouRow = ({ icon, label, value, dot, onClick, plain }) => (
  <button className="you-row" onClick={onClick}>
    <span className={"you-ic" + (plain ? " plain" : "")}><Icon d={icon} size={17} sw={2} /></span>
    <span className="you-rb">
      <span className="you-lbl">{label}</span>
      {value != null && <span className="you-val tnum">{dot && <i className={"you-dot " + dot} />}{value}</span>}
      <Icon d={I.chev} size={14} sw={2.6} />
    </span>
  </button>
);
export function You({ films, watchLog = {}, programs, sync, onOpen, onPush, drafts = 0, reviewCount = 0, copDone = 0, deck = [], deckDays = 7, onDeckPin, onDeckRemove, onDeckAll, onDeckOrder }) {
  const yr = String(thisYear());
  // Same source as the Diary: your shelf's history plus every logged or Letterboxd-synced watch, owned or not.
  const watches = useMemo(() => allWatches(films, watchLog), [films, watchLog]);
  const watchedThisYear = useMemo(() => new Set(watches.filter((w) => w.date.startsWith(yr)).map((w) => w.title + "|" + w.year)).size, [watches, yr]);
  const rated = films.filter((f) => f.rating != null);
  const avg = rated.length ? rated.reduce((n, f) => n + f.rating, 0) / rated.length : null;
  const recent = useMemo(() => watches.slice(0, 4), [watches]);
  const art = useWatchArt(recent);   // posters for films that aren't on the shelf
  const posterOf = (w) => (w.film ? w.film.posterPath : art[w.title + "|" + w.year]);
  const openWatch = (w) => (w.film ? onOpen(w.film) : onPush({ kind: "diary", label: "Diary" }));
  const last = recent[0];   // its picture opens the page
  const banner = useWatchBanner(last, last && posterOf(last));
  const st = sync.status;
  const syncVal = !sync.on ? "Off" : st.state === "error" ? "Not synced" : st.state === "syncing" ? "Syncing" : "Synced";
  const syncDot = !sync.on ? "off" : st.state === "error" ? "bad" : st.state === "syncing" ? "busy" : "ok";
  return (
    <div className="page you">
      <header className="you-top">
        <div className="hero you-hero">
          <div className="hero-bg">{banner && <Banner key={banner} path={banner} pos={last.film?.backdropPos} sharp />}</div>
          <div className="hero-bottom">
            <div className="you-who">
              <h1>Jack</h1>
              <a href="https://letterboxd.com/j_ck/" target="_blank" rel="noopener noreferrer">@j_ck on Letterboxd</a>
            </div>
            {last && <button className="you-last" onPointerDown={() => last.film && preloadFilm(last.film)} onClick={() => openWatch(last)}>Last watched<b>{last.title}</b></button>}
          </div>
        </div>
        <PickInfo backdrop={banner}>
          <div className="strip you-strip">
            <div><b>{films.length}</b><span>On the shelf</span></div>
            <div><b>{watchedThisYear}</b><span>Watched in {yr}</span></div>
            <div><b>{avg != null ? avg.toFixed(1) + "★" : "—"}</b><span>Your average</span></div>
          </div>
        </PickInfo>
      </header>
      <DeckShelf deck={deck} days={deckDays} onOpen={onOpen} onRemove={onDeckRemove} onSeeAll={onDeckAll} onReorder={onDeckOrder} />
      {recent.length > 0 && (
        <section className="you-recent">
          <div className="dir-sub">
            <span className="section-label caps">Recently watched</span>
            <button className="link" style={{ fontSize: 15 }} onClick={() => onPush({ kind: "diary", label: "Diary" })}>Diary</button>
          </div>
          <div className="you-recent-row">
            {recent.map((w) => (
              <button key={w.id} className="you-recent-item" onPointerDown={() => w.film && preloadFilm(w.film)}
                onClick={() => openWatch(w)}
                aria-label={`${w.title}, watched ${fmtDate(w.date)}${w.film ? "" : ", not on your shelf"}`}>
                <Poster path={posterOf(w)} title={w.title} size="w185" />
                <span className="tnum">{fmtDate(w.date).replace(/, \d{4}$/, "")}</span>
                {w.rating != null && <span className="accent stars-sm rating">{stars(w.rating)}</span>}
              </button>
            ))}
          </div>
        </section>
      )}
      <div className="you-group">
        <YouRow icon={I.calendar} label="Diary" value={`${watchedThisYear} this year`} onClick={() => onPush({ kind: "diary", label: "Diary" })} />
        <YouRow icon={I.pen} label="Reviews" value={drafts ? `${drafts} draft${drafts === 1 ? "" : "s"}` : reviewCount ? `${reviewCount} posted` : "None yet"} onClick={() => onPush({ kind: "reviews", label: "Reviews" })} />
        <YouRow icon={I.doubles} label="Double features" value={programs.length ? `${programs.length} saved` : "None saved"} onClick={() => onPush({ kind: "doubles", label: "Double features", view: programs.length ? "saved" : "feed" })} />
        <YouRow icon={I.list} label={COP_NAME} value={`${copDone} of ${COP_TOTAL}`} onClick={() => onPush({ kind: "cop", label: COP_NAME })} />
        <YouRow icon={I.stats} label="Stats" onClick={() => onPush({ kind: "stats", label: "Stats" })} />
        <YouRow icon={I.star} label={thisYear() + " in review"} onClick={() => onPush({ kind: "wrapped", label: thisYear() + " in review" })} />
      </div>
      <div>
        <div className="section-label caps" style={{ padding: "0 4px 8px" }}>Settings</div>
        <div className="you-group">
          <YouRow plain icon={I.palette} label="Theme" value={lookOf(getPref("shelf-look", "")).name} onClick={() => onPush({ kind: "themes", label: "Theme" })} />
          <YouRow plain icon={I.sliders} label="Preferences" onClick={() => onPush({ kind: "prefs", label: "Preferences" })} />
          <YouRow plain icon={I.heart} label="Feels" onClick={() => onPush({ kind: "feels", label: "Feels" })} />
          <YouRow plain icon={I.leaf} label="Seasons" onClick={() => onPush({ kind: "seasons", label: "Seasons" })} />
          <YouRow plain icon={I.tag} label="Tags & labels" onClick={() => onPush({ kind: "tags", label: "Tags & labels" })} />
          <YouRow plain icon={I.cloud} label="Backup & sync" value={syncVal} dot={syncDot} onClick={() => onPush({ kind: "backup", label: "Backup & sync" })} />
        </div>
      </div>
      <p className="foot" style={{ textAlign: "center" }}>The Shelf · Film data and images from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </div>
  );
}
