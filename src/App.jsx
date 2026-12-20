import { useState, useEffect, useLayoutEffect, useMemo, useRef, memo } from "react";
import SEED_COLLECTION from "./collection.json";
import { store, fkey, tmdb, shapeTmdbMovie, todayISO, KNOWN_LABELS, canonicalLabel, newId, isDigital, dayDiff, filmsWord } from "./lib.js";
import { seasonList } from "./seasons.js";
import { TAGS, THEMES, feelList, makeFilters, buildRecipes } from "./shelves.js";
import { pairIndex } from "./pairs.js";
import "./theme/styles.css";
import "./theme/themes.css";
import "./theme/looks.css";
import "./theme/accents.css";
import { loadBundledReviews, combineReviews, reviewOrder } from "./reviews.js";
import { warmPosterCache } from "./offline.js";
import { wantId } from "./wantlist.js";
import { bestDigital, deriveFilm } from "./data/film.js";
import { normTitle, loadHistory, findHistory } from "./data/history.js";
import { whenIdle } from "./services/images.js";
import { useLetterboxdFeed } from "./services/letterboxd.js";
import { useEvent, useLongPress } from "./hooks.js";
import { pinsFor } from "./data/pins.js";
import { getPref, useStored, usePref } from "./data/prefs.js";
import { useData } from "./data/useData.js";
import { useSync } from "./data/sync.js";
import { accentOf, TONED, darkMQ, applyLook } from "./theme/registry.js";
import { reduceMotion, transition, posterFor, onScreen } from "./components/motion.js";
import { Icon, I } from "./components/Icon.jsx";
import { useBodyLock, lockedY, forgetScroll, setStillMount, setLockedY } from "./components/Sheet.jsx";
import { BackToTop, PressMenu, Toast } from "./components/controls.jsx";
import { StackPage } from "./components/StackPage.jsx";
import { StoreSheet } from "./features/Store.jsx";
import { Collage } from "./features/Collage.jsx";
import { Wrapped } from "./features/Wrapped.jsx";
import { Backup } from "./features/Backup.jsx";
import { Stats } from "./features/Stats.jsx";
import { deckPairOf, DeckPage, DeckAddSheet } from "./features/Deck.jsx";
import { NO_REVIEWS, ReviewSheet, reviewFilm, ReviewsPage } from "./features/Reviews.jsx";
import { FilmPage, LogSheet, PosterPicker, CopySheet, DetailsSheet } from "./features/Film.jsx";
import { AddSheet } from "./features/Add.jsx";
import { Library, ListPage } from "./features/Library.jsx";
import { Diary } from "./features/Diary.jsx";
import { ThemePage } from "./features/Theme.jsx";
import { UpdateBar, Prefs } from "./features/Prefs.jsx";
import { DoublesPage, NightSheet } from "./features/Doubles.jsx";
import { Wishlist, WantSheet, NewWantSheet, PeekSheet } from "./features/Wishlist.jsx";
import { FeelPick, FeelsView, SeasonPick, SeasonsView, TagsView } from "./features/Tags.jsx";
import { You } from "./features/You.jsx";
import { Home, useHomeState, FilterSheet } from "./features/Home.jsx";

// ════════════════════════════════════════════════════════════════════════
//  THE SHELF — j_ck's physical collection. "Archive" design.
//  Film data and images from TMDB (proxied through /api/tmdb).
// ════════════════════════════════════════════════════════════════════════

// Each bottom tab remembers where you were (open pages, scroll, the Library's search and filters) for this long.
const TAB_MEMORY_MS = 20 * 60 * 1000;
// iOS (notably iOS 26) sometimes leaves everything pinned to the bottom of the screen (tab bar, toasts,
// pages) stranded partway up after the keyboard closes, until something forces a re-layout. Self-heal:
// an invisible marker pinned to the bottom tells us where iOS thinks the bottom is; when that's above the
// real visible bottom, --drift pushes the pinned layer back down, and a 1px scroll nudge after typing
// asks iOS to fix its own layout.
function useViewportDrift() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const probe = document.createElement("div");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:fixed;left:0;bottom:0;width:1px;height:0;pointer-events:none;visibility:hidden";
    document.body.appendChild(probe);
    const root = document.documentElement;
    let raf = 0, cur = 0;
    const typing = () => { const a = document.activeElement; return !!a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.isContentEditable); };
    const measure = () => {
      raf = 0;
      let d = 0;
      if (!typing() && Math.abs((vv.scale || 1) - 1) < 0.01) {
        d = Math.round(vv.offsetTop + vv.height - probe.getBoundingClientRect().bottom);
        if (d < 3 || d > window.innerHeight) d = 0;
      }
      if (d !== cur) { cur = d; root.style.setProperty("--drift", d + "px"); }
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(measure); };
    const timers = [];
    const afterKeyboard = () => {
      setTimeout(() => {
        if (typing() || document.documentElement.style.overflow === "hidden") return kick();
        const y = window.scrollY;
        window.scrollTo(0, y + 1); window.scrollTo(0, y);
        kick();
      }, 120);
      timers.push(setTimeout(kick, 400), setTimeout(kick, 1000));
    };
    vv.addEventListener("resize", kick);
    vv.addEventListener("scroll", kick);
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    document.addEventListener("focusout", afterKeyboard);
    document.addEventListener("visibilitychange", afterKeyboard);
    window.addEventListener("pageshow", afterKeyboard);
    window.addEventListener("orientationchange", afterKeyboard);
    measure();
    return () => {
      cancelAnimationFrame(raf); timers.forEach(clearTimeout); probe.remove();
      vv.removeEventListener("resize", kick); vv.removeEventListener("scroll", kick);
      window.removeEventListener("scroll", kick); window.removeEventListener("resize", kick);
      document.removeEventListener("focusout", afterKeyboard); document.removeEventListener("visibilitychange", afterKeyboard);
      window.removeEventListener("pageshow", afterKeyboard); window.removeEventListener("orientationchange", afterKeyboard);
    };
  }, []);
}

// ─── LIBRARY ────────────────────────────────────────────────────────────
   // ─── YOU ────────────────────────────────────────────────────────────────
// ─── COLLAGE ────────────────────────────────────────────────────────────
  // ─── ON DECK ────────────────────────────────────────────────────────────
// ─── REVIEWS ────────────────────────────────────────────────────────────
const HomeTab = memo(Home), LibraryTab = memo(Library), YouTab = memo(You);

// ─── ROOT ───────────────────────────────────────────────────────────────
const TABS = [["home", "Home", I.home], ["library", "Library", I.library], ["you", "You", I.you]];
const TAB_NAMES = Object.fromEntries(TABS.map(([k, l]) => [k, l]));

export default function App() {
  useViewportDrift();
  const D = useData();
  const sync = useSync(D);
  const [tab, setTab] = useState("home");
  const [stack, setStack] = useState([]);
  const [extra, setExtra] = useState(null);
  const [adding, setAdding] = useState(null);
  const [picking, setPicking] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [searchFocus, setSearchFocus] = useState(0);
  const [libReset, setLibReset] = useState(0);
  const [restore, setRestore] = useState(null);
  const [filters, setFilters] = useStored("shelf-filters", {});
  const [home, setHome] = useHomeState();
  // Preference: a fresh Home pick every time the app opens, instead of one pick per day.
  useEffect(() => { if (getPref("shelf-random-pick", false)) setHome((h) => ({ ...h, pick: h.pick + 1 + Math.floor(Math.random() * 7), key: null })); }, []);

  const [theme] = usePref("shelf-theme", "mix");
  useEffect(() => {
    document.documentElement.dataset.theme = theme === "champagne" ? "champagne" : "mix";
      }, [theme]);
  const [look] = usePref("shelf-look", "archive");
  const [tone] = usePref("shelf-catalog-tone", "light");
  const [npAccent] = usePref("shelf-np-accent", "green");
  const [accents] = usePref("shelf-accents", "");
  useEffect(() => {   // the look's accent color: Now Playing's own pref, or the per-look choice (empty = the look's own color)
    const a = look === "nowplaying" ? npAccent : accentOf(look, accents);
    if (a) document.documentElement.dataset.accent = a; else delete document.documentElement.dataset.accent;
  }, [look, npAccent, accents]);
  useEffect(() => {
    applyLook(look, tone);
    if (!TONED.has(look) || tone !== "auto" || !darkMQ) return;
    const on = () => applyLook(look, tone);
    darkMQ.addEventListener?.("change", on);
    return () => darkMQ.removeEventListener?.("change", on);
  }, [look, tone]);
  const [hiddenTagsPref] = usePref("shelf-hidden-tags", "");
  const hiddenTags = useMemo(() => hiddenTagsPref.split(",").filter(Boolean), [hiddenTagsPref]);
  const films = useMemo(() => {
    const seedKeys = new Set(SEED_COLLECTION.map(fkey));
    // A removed film (any film: imported or added here) is flagged in its own data, which syncs and can be undone;
    // its watch history stays in the diary.
    return [...SEED_COLLECTION, ...D.added.filter((f) => !seedKeys.has(fkey(f)))]
      .filter((f) => !D.userData[fkey(f)]?.removed)
      .map((f) => deriveFilm(f, D.userData, D.watchLog, hiddenTags, D.feelPrefs.custom || []));
  }, [D.added, D.userData, D.watchLog, hiddenTags, D.feelPrefs.custom]);
  const feels = useMemo(() => feelList(D.feelPrefs), [D.feelPrefs]);
  const seasons = useMemo(() => seasonList(D.seasonPrefs), [D.seasonPrefs]);
  const removedFilms = useMemo(() => {
    const seedKeys = new Set(SEED_COLLECTION.map(fkey));
    return [...SEED_COLLECTION, ...D.added.filter((f) => !seedKeys.has(fkey(f)))]
      .filter((f) => D.userData[fkey(f)]?.removed)
      .map((f) => ({ key: fkey(f), name: f.name, year: f.year, on: D.userData[fkey(f)].removed }))
      .sort((a, b) => b.on.localeCompare(a.on) || a.name.localeCompare(b.name));
  }, [D.added, D.userData]);
  useMemo(() => { [...films].sort((a, b) => b.recency - a.recency).forEach((f, i) => { f.recentRank = i + 1; }); }, [films]);
  const byKey = useMemo(() => new Map(films.map((f) => [f.key, f])), [films]);
  // "The shelf" for counts, Home and Stats: digital-only films join only if you say so in Preferences.
  const [countDigital] = usePref("shelf-count-digital", false);
  const [hideSell] = usePref("shelf-hide-sell", false);
  const shelfFilms = useMemo(() => films.filter((f) => (countDigital || !f.digitalOnly) && (!hideSell || !f.tags.includes("sell"))), [films, countDigital, hideSell]);
  const ix = useMemo(() => pairIndex(films), [films]);
  // Poster colors stay a Library sort, not Home shelves.
  const recipes = useMemo(() => buildRecipes(shelfFilms, D.customTags, D.feelPrefs, D.seasonPrefs, new Date(home.date + "T12:00:00")), [shelfFilms, D.customTags, D.feelPrefs, D.seasonPrefs, home.date]);
  const [wantOpen, setWantOpen] = useState(null); // a want's id, for its sheet
  const [peek, setPeek] = useState(null); // a greyed-out filmography film
  const wanted = useMemo(() => new Set(D.want.filter((w) => !w.bought).map((w) => wantId(w).toLowerCase())), [D.want]);
  // Pull in the Orbit + Amazon wishlists once per device. The import file only loads on a device that hasn't had it
  // (a fresh install), so everyone else stops downloading 1,000 lines of October wishlists on every launch.
  useEffect(() => {
    if (store.get("shelf-import-orbit-amazon-2026-10") && store.get("shelf-import-amazon-full-2026-10-12")) return;
    import("./imports.js").then(({ IMPORTED_WANTS, IMPORT_ID, IMPORT2_ID, IMPORT2_ADD, IMPORT2_PATCH }) => {
      if (!store.get("shelf-import-" + IMPORT_ID)) { D.importWants(IMPORTED_WANTS); store.set("shelf-import-" + IMPORT_ID, "1"); }
      if (!store.get("shelf-import-" + IMPORT2_ID)) {
        D.importWants(IMPORT2_PATCH, { addNew: false }); // fill blanks on wants you already have; never re-add removed ones
        D.importWants(IMPORT2_ADD);
        store.set("shelf-import-" + IMPORT2_ID, "1");
      }
    });
  }, []);
  useLetterboxdFeed(films, D);
  // Digital used to be stored as a copy; fold any such copies into the film's digital setting, once.
  useEffect(() => {
    Object.entries(D.userData).forEach(([k, u]) => {
      if (!(u.copies || []).some(isDigital)) return;
      const qs = u.copies.filter(isDigital).map((c) => c.format.replace(/^Digital\s*/, ""));
      D.updateFilm(k, { copies: u.copies.filter((c) => !isDigital(c)), ...(u.digital === undefined ? { digital: bestDigital(qs) } : {}) });
    });
  }, [D.userData]);
  // Films you add (scanned or typed) pick up your Letterboxd rating and watch dates, once each.
  useEffect(() => {
    const todo = D.added.filter((f) => !f.histChecked);
    if (!todo.length) return;
    loadHistory().then((idx) => todo.forEach((f) => {
      const v = findHistory(idx, f.name, f.year);
      D.patchAdded(fkey(f), {
        ...(v && f.rating == null && v[0] != null ? { rating: v[0] } : {}),
        ...(v && v.length > 1 && !(f.views || []).length ? { views: v.slice(1) } : {}),
        histChecked: true,
      });
      D.adoptLog(fkey(f), f.name, f.year);
    })).catch(() => {});
  }, [D.added]);
  const offlinePosterKey = useMemo(() => films.map((f) => f.posterPath || "").join("\n"), [films]);
  // Offline: once the service worker is running, quietly save a small copy of every owned poster (about 3 MB),
  // so the Library and store mode still have pictures with no signal. Cache Storage, not a fulfilled fetch, is truth.
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("caches" in window)) return;
    let t, running;
    const schedule = () => {
      if (!navigator.serviceWorker.controller || !navigator.onLine || running) return;
      clearTimeout(t);
      t = setTimeout(async () => {
        running = new AbortController();
        try { await warmPosterCache(films.map((f) => f.posterPath), { signal: running.signal }); }
        finally { running = null; }
      }, 12000);
    };
    schedule();
    navigator.serviceWorker.addEventListener("controllerchange", schedule);
    window.addEventListener("online", schedule);
    return () => {
      clearTimeout(t); running?.abort();
      navigator.serviceWorker.removeEventListener("controllerchange", schedule);
      window.removeEventListener("online", schedule);
    };
  }, [offlinePosterKey]);
  const [night, setNight] = useState(null);
  const [finish, setFinish] = useStored("shelf-finishby", 23);
  const defs = useMemo(() => makeFilters(D.customTags, hiddenTags, recipes, feels, seasons), [D.customTags, hiddenTags, recipes, feels, seasons]);
  const themeDefs = useMemo(() => [...THEMES.map(([id, l]) => [id, l]), ...feels], [feels]);
  const allTags = useMemo(() => [...Object.entries(TAGS).filter(([k]) => !hiddenTags.includes(k)), ...D.customTags.map((t) => [t, t])], [D.customTags, hiddenTags]);
  // Label chips for copies: the ones you use most, then ones you've typed, then the usual boutique and studio labels.
  const labels = useMemo(() => {
    const used = new Map();
    films.forEach((f) => f.copies.forEach((c) => c.label && used.set(c.label, (used.get(c.label) || 0) + 1)));
    const byUse = [...used].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((x) => x[0]);
    return [...new Set([...byUse, ...D.labels.map(canonicalLabel), ...KNOWN_LABELS])];
  }, [films, D.labels]);
  const [copyEdit, setCopyEdit] = useState(null);
  const [detailsFor, setDetailsFor] = useState(null);

  // On deck: what's still in the running this week. Films drop off after the chosen number of days.
  const [deckDays] = usePref("shelf-deck-days", 7);
  const deck = useMemo(() => {
    const today = todayISO();
    return D.deck.filter((x) => byKey.has(x.key) && dayDiff(x.added) < deckDays)
      .map((x) => ({ ...x, tonight: x.tonight === today, f: byKey.get(x.key) }));
  }, [D.deck, byKey, deckDays, home.date]);
  useEffect(() => {
    const live = new Set(deck.map((x) => x.key));
    if (D.deck.some((x) => !live.has(x.key))) D.setDeck((d) => d.filter((x) => live.has(x.key)));
  }, [deck]);
  const deckKeys = useMemo(() => new Set(deck.map((x) => x.key)), [deck]);
  const deckPair = useMemo(() => (deck.length > 1 && deck.length <= 30 ? deckPairOf(ix, deck) : null), [deck, ix]);
  const [toast, setToast] = useState(null);
  const toastT = useRef(null);
  const showToast = (t) => {
    clearTimeout(toastT.current);
    setToast({ ...t, id: Date.now() });
    toastT.current = setTimeout(() => setToast(null), 2800);
  };
  const [press, setPress] = useState(null);   // long-pressed film key
  const [logFor, setLogFor] = useState(null); // Log a watch from outside a film page
  const [deckAdd, setDeckAdd] = useState(false);
  const toggleDeck = (f, quiet) => {
    const on = deckKeys.has(f.key);
    D.toggleDeck(f.key);
    if (quiet) return;
    if (on) showToast({ text: f.name + " is off deck" });
    else showToast({ text: `${f.name} is on deck · ${filmsWord(deck.length + 1)} this week`, action: "View", go: "deck" });
  };
  const pinDeck = (x) => D.pinTonight(x.tonight ? null : x.key);
  const removeFilm = (f) => {
    D.updateFilm(f.key, { removed: todayISO() });
    showToast({ text: f.name + " removed from your collection", action: "Undo", run: () => D.updateFilm(f.key, { removed: undefined }) });
  };
  const restoreFilm = (key) => D.updateFilm(key, { removed: undefined });
  // A few words typed while logging start a review draft for that watch.
  const logFilm = (key, date, rating, words) => {
    D.logWatch(key, date, rating);
    if (rating !== undefined) D.updateFilm(key, { rating });
    if (words?.trim()) {
      const rewatch = !!byKey.get(key)?.diary.some((e) => e.date < date);
      const id = "d:" + newId();
      D.saveReview({ id, key, date, text: words.trim(), status: "draft", ...(rating != null ? { rating } : {}), ...(rewatch ? { rewatch } : {}) });
      showToast({ text: "Review draft saved", action: "Open", run: () => setReviewing({ key, id }) });
    }
  };
  // Reviews: the Letterboxd export arrives once the app is idle; drafts and feed reviews are in D.reviews.
  const [lbReviews, setLbReviews] = useState(null);
  useEffect(() => whenIdle(() => { loadBundledReviews().then(setLbReviews, () => {}); }, 8000), []);
  // Reviews are keyed by Letterboxd's title and year; a film added in the app can carry TMDB's ("Se7en" vs "Seven",
  // a year off), so anything that doesn't hit a shelf key exactly is matched the way watch history is.
  const reviews = useMemo(() => {
    const loose = new Map(films.map((f) => [normTitle(f.name) + "|" + f.year, f.key]));
    const shelfKey = (k) => {
      if (byKey.has(k)) return k;
      const i = k.lastIndexOf("|"), t = normTitle(k.slice(0, i)), y = +k.slice(i + 1);
      return loose.get(t + "|" + y) || loose.get(t + "|" + (y - 1)) || loose.get(t + "|" + (y + 1)) || k;
    };
    return combineReviews(lbReviews || [], D.reviews).map((r) => { const k = shelfKey(r.key); return k === r.key ? r : { ...r, key: k }; });
  }, [lbReviews, D.reviews, films, byKey]);
  const reviewsByKey = useMemo(() => {
    const m = new Map();
    reviews.forEach((r) => (m.get(r.key) || m.set(r.key, []).get(r.key)).push(r));
    m.forEach((list) => list.sort(reviewOrder));
    return m;
  }, [reviews]);
  const [reviewing, setReviewing] = useState(null); // { key, id }, plus fresh: true for one not saved yet
  const reviewOpen = reviewing && (() => {
    const list = reviewsByKey.get(reviewing.key) || [];
    return list.find((r) => r.id === reviewing.id) || (reviewing.fresh ? { id: reviewing.id, key: reviewing.key, date: todayISO(), text: "", status: "draft" } : null);
  })();
  const draftCount = useMemo(() => D.reviews.filter((r) => r.status === "draft" && byKey.has(r.key)).length, [D.reviews, byKey]);
  useLongPress((key) => { if (byKey.has(key)) setPress(key); });

  // Films added by hand in the old app have no TMDB data yet: look them up once.
  const tried = useRef(new Set());
  useEffect(() => {
    D.added.filter((f) => !f.tmdb && !tried.current.has(fkey(f))).forEach(async (f) => {
      tried.current.add(fkey(f));
      try {
        const res = await tmdb("/search/movie", { query: f.name, year: f.year });
        const hit = (res.results || []).find((r) => (r.release_date || "").startsWith(f.year)) || res.results?.[0];
        if (!hit) return;
        const d = await tmdb(`/movie/${hit.id}`, { append_to_response: "credits,images,keywords", include_image_language: "en,null" });
        D.patchAdded(fkey(f), shapeTmdbMovie(d));
      } catch {}
    });
  }, [D.added]);

  // The stack holds film keys (strings) and pushed lists ({ id, kind, label, test }).
  const top = stack.length ? stack[stack.length - 1] : null;
  const entryName = (e) => (typeof e === "string" ? byKey.get(e)?.name || "Back" : e.label);
  const listSeq = useRef(0);
  useBodyLock(!!top || !!wantOpen || !!peek || !!adding || !!picking || showFilters || !!copyEdit || !!detailsFor || !!night || !!press || !!logFor || deckAdd);

  // Film pages use a plain iOS-style push: the page slides in the instant you tap (no screen snapshot
  // to wait for, unlike a view transition) and slides back out to the right.
  const [leaving, setLeaving] = useState(false);
  // The tabs sit "under" the stack: pushed a third of the way left and dimmed while any film is open.
  const covered = stack.length > 1 || (stack.length === 1 && !leaving);
  const openFilm = (f) => {
    setLeaving(false);
    setStack((s) => (s[s.length - 1] === f.key ? s : [...s, f.key]));
  };
  const pushList = (entry) => {
    setLeaving(false);
    setStack((s) => [...s, { ...entry, id: "list:" + ++listSeq.current }]);
  };
  const back = (opts) => {
    if (!stack.length || leaving) return;
    const pop = () => { setStack((s) => s.slice(0, -1)); setLeaving(false); };
    if (opts?.swiped || reduceMotion()) return pop();
    setLeaving(true);
    setTimeout(pop, 330);
  };
  // Each tab remembers where you were for TAB_MEMORY_MS: its open pages (You → Preferences), how far down you
  // were (the page and each open page), and the Library's search and filters (that tab stays mounted).
  // After that it resets to the tab's root.
  const tabMem = useRef({});
  const restoreSeq = useRef(0);
  const leaveTab = () => {
    const pages = [...document.querySelectorAll(".film-page:not(.leaving)")].map((el) => el.scrollTop);
    tabMem.current[tab] = { stack: leaving ? [] : stack, y: stack.length ? lockedY : window.scrollY, pages, at: Date.now() };
  };
  // Land in tab t: what it remembered if that's recent, otherwise its root (and a clean Library).
  const enterTab = (t) => {
    const m = tabMem.current[t];
    delete tabMem.current[t];
    const fresh = !!m && Date.now() - m.at < TAB_MEMORY_MS;
    if (m && !fresh && t === "library") { setExtra(null); setLibReset((n) => n + 1); }
    setStillMount(fresh && m.stack.length > 0);
    setStack(fresh ? m.stack : []);
    setTab(t);
    setRestore({ n: ++restoreSeq.current, y: fresh ? m.y : 0, pages: fresh && m.stack.length ? m.pages : [] });
  };
  // After the new tab is on screen: put the scroll back, and bring remembered pages up without sliding in.
  useLayoutEffect(() => {
    if (!restore) return;
    setStillMount(false);
    window.scrollTo(0, restore.y);
    setLockedY(restore.y);
    document.querySelectorAll(".film-page").forEach((el, i) => { el.scrollTop = restore.pages[i] || 0; });
  }, [restore]);
  const goTab = (t) => {
    if (t === tab) {
      // Library tab, while in the Library: from a film page, the first tap closes the pages and leaves you exactly
      // where you were (same spot, search and filters). On the Library itself, a tap scrolls to the top; a tap when
      // you're already at the top is the full reset (no search, no filters).
      if (t === "library") {
        if (stack.length) {
          if (leaving) return;
          setStack((s) => s.slice(-1)); setLeaving(true);
          setTimeout(() => { setStack([]); setLeaving(false); }, reduceMotion() ? 0 : 330);
        } else if (window.scrollY > 4) window.scrollTo({ top: 0, behavior: "smooth" });
        else { forgetScroll(); setExtra(null); setLibReset((n) => n + 1); }
        return;
      }
      // Other tabs: pop straight back to the root, animated like iOS; tap again to scroll up.
      if (stack.length) {
        if (leaving) return;
        setStack((s) => s.slice(-1)); setLeaving(true);
        setTimeout(() => { setStack([]); setLeaving(false); }, reduceMotion() ? 0 : 330);
      } else window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    leaveTab();
    forgetScroll();
    // Switching tabs is instant, even with a film open: no slide back underneath.
    document.querySelectorAll(".under, .nav-dim").forEach((e) => { e.style.transition = "none"; });
    requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll(".under, .nav-dim").forEach((e) => { e.style.transition = ""; })));
    transition("tab", () => enterTab(t));
  };
  // From a Home shelf's "See all": the shelf's visible posters fly to their spots in the Library
  // grid and the shelf title becomes the filter chip. Anything that can't be matched just fades.
  const toLibrary = (filter, from) => {
    if (tab !== "library") leaveTab();
    forgetScroll();
    const update = () => { delete tabMem.current.library; setExtra(filter); setStack([]); setTab("library"); setRestore({ n: ++restoreSeq.current, y: 0, pages: [] }); };
    const shelf = from?.closest?.("section.shelf");
    if (!shelf) return update();
    const named = [];
    const name = (el, n) => { el.style.viewTransitionName = n; named.push(el); };
    const clear = () => named.splice(0).forEach((el) => { el.style.viewTransitionName = ""; });
    const items = [...shelf.querySelectorAll("[data-key]")].filter(onScreen).slice(0, 8);
    items.forEach((b, i) => name(b.querySelector(".poster"), "see-" + i));
    const title = shelf.querySelector("h2");
    if (title) name(title, "see-title");
    const t = transition("seeall", () => { clear(); update(); }, () => {
      items.forEach((b, i) => { const el = posterFor(b.dataset.key); if (el) name(el, "see-" + i); });
      const chip = document.querySelector(".lib-filter .chip.on");
      if (chip) name(chip, "see-title");
    });
    if (t) t.finished.finally(clear); else clear();
  };
  const onPerson = (name) => pushList({ kind: "person", label: name, test: (f) => f.directors.includes(name) || f.dop.includes(name) || f.music.includes(name) || f.cast.includes(name) });
  const buildAround = (f) => { setNight(null); pushList({ kind: "doubles", label: "Double features", view: "build", anchor: f.key }); };
  const logBoth = (a, b, program) => {
    D.logWatch(a.key); D.logWatch(b.key);
    if (program) D.saveProgram({ ...program, watched: todayISO() });
  };
  const openFilmE = useEvent(openFilm);
  const onSeeAllE = useEvent((s) => pushList({ kind: "shelf", label: s.title, test: s.test, sort: s.listSort }));
  const onSearchE = useEvent(() => { toLibrary(null); setSearchFocus((n) => n + 1); });
  const [scanning, setScanning] = useState(false);
  const onScanE = useEvent(() => setScanning(true));
  const onFiltersE = useEvent((x) => (x === "reset" ? setFilters({}) : setShowFilters(true)));
  const onOpenWantE = useEvent((w) => setWantOpen(wantId(w)));
  const onNewWantE = useEvent(() => setWantOpen("new"));
  const onAddE = useEvent(() => setAdding({}));
  // Hold a chip to pin or unpin it (Library filters, Tonight's row): the same feedback everywhere.
  const onPinE = useEvent((surface, key, label) => {
    const was = pinsFor(D.pins, surface).includes(key);
    D.togglePin(surface, key);
    navigator.vibrate?.(10);
    showToast({ text: was ? `Unpinned ${label}` : `Pinned ${label}` });
  });
  const onPushE = useEvent(pushList);
  const onFocusedE = useEvent(() => setSearchFocus(0));
  const onPersonE = useEvent(onPerson);
  const onLabelE = useEvent((l) => pushList({ kind: "label", label: l, test: (f) => f.copies.some((c) => c.label === l) }));
  const onDeckPinE = useEvent(pinDeck);
  const onDeckRemoveE = useEvent((x) => D.removeDeck(x.key));
  const onDeckAllE = useEvent(() => pushList({ kind: "deck", label: "On deck" }));
  const onDeckOrderE = useEvent((keys) => D.orderDeck(keys));

  return (
    <div className="app">
      {/* Everything under the film pages. It slides a third of the way left and dims while a film page
          is on top, like an iOS navigation stack, and glides back when you go back. */}
      <div className={"under" + (covered ? " covered" : "")}>
      <main hidden={tab !== "home"}>
        <HomeTab films={shelfFilms} defs={defs} recipes={recipes} filters={filters} setFilters={setFilters} pins={D.pins} onPin={onPinE} home={home} setHome={setHome} active={tab === "home"}
          onOpen={openFilmE} onSeeAll={onSeeAllE} onSearch={onSearchE} onScan={onScanE} onFilters={onFiltersE}
          deck={deck} deckDays={deckDays} onDeckPin={onDeckPinE} onDeckRemove={onDeckRemoveE} onDeckAll={onDeckAllE} />
      </main>
      {/* Tabs stay built in the background, so switching back is instant and keeps your place. */}
      <main hidden={tab !== "library"}><LibraryTab films={films} customTags={D.customTags} pins={D.pins} onPin={onPinE} feels={feels} seasons={seasons} extra={extra} setExtra={setExtra} onOpen={openFilmE} onAdd={onAddE} searchFocus={searchFocus} onFocused={onFocusedE} reset={libReset} /></main>
      <main hidden={tab !== "you"}><YouTab films={shelfFilms} watchLog={D.watchLog} want={D.want} programs={D.programs} sync={sync} onOpen={openFilmE} onPush={onPushE} drafts={draftCount} reviewCount={reviews.length}
        deck={deck} deckDays={deckDays} onDeckPin={onDeckPinE} onDeckRemove={onDeckRemoveE} onDeckAll={onDeckAllE} onDeckOrder={onDeckOrderE} /></main>
      </div>
      <div className={"nav-dim" + (covered ? " on" : "")} aria-hidden="true" />
      {tab === "library" && !top && <BackToTop key={tab} />}

      {stack.slice(-2).map((e, i, arr) => {
        const isTop = i === arr.length - 1;
        const depth = stack.length - arr.length + i; // position in the whole stack
        const label = depth > 0 ? entryName(stack[depth - 1]) : TAB_NAMES[tab];
        const nav = isTop && leaving ? "leaving" : "in";
        const below = !isTop && !leaving;
        const page = (children) => <StackPage key={depth + ":" + e.id} nav={nav} below={below} label={e.label} backLabel={label} onBack={back}>{children}</StackPage>;
        if (typeof e !== "string" && e.kind === "deck") return page(<DeckPage deck={deck} days={deckDays} pair={deckPair} finish={finish} onOpen={openFilm} onPin={pinDeck}
          onRemove={(x) => D.removeDeck(x.key)} onKeep={(x) => D.keepDeck(x.key)} onAdd={() => setDeckAdd(true)} onPair={setNight} />);
        if (typeof e !== "string" && e.kind === "wishlist") return page(<Wishlist want={D.want} films={films} onOpenWant={onOpenWantE} onNew={onNewWantE} />);
        if (typeof e !== "string" && e.kind === "wrapped") return page(<Wrapped films={films} watchLog={D.watchLog} want={D.want} onOpen={openFilm} onPerson={onPerson} onBackup={() => pushList({ kind: "backup", label: "Backup & sync" })} onCollage={(init) => pushList({ kind: "collage", label: "Collage", init })} />);
        if (typeof e !== "string" && e.kind === "collage") return page(<Collage films={films} watchLog={D.watchLog} init={e.init} />);
        if (typeof e !== "string" && e.kind === "reviews") return page(<ReviewsPage reviews={reviews} byKey={byKey} onOpenFilm={openFilm} onOpenReview={(r) => setReviewing({ key: r.key, id: r.id })} />);
        if (typeof e !== "string" && e.kind === "diary") return page(<Diary films={films} watchLog={D.watchLog} onOpen={openFilm} />);
        if (typeof e !== "string" && e.kind === "stats") return page(<Stats films={shelfFilms} onPerson={onPerson} onLabel={onLabelE} onOpen={openFilm} onPeek={setPeek} onCollage={(init) => pushList({ kind: "collage", label: "Collage", init })} />);
        if (typeof e !== "string" && e.kind === "prefs") return page(<Prefs finish={finish} setFinish={setFinish} removed={removedFilms} onRestore={restoreFilm} onThemes={() => pushList({ kind: "themes", label: "Theme" })} />);
        if (typeof e !== "string" && e.kind === "themes") return page(<ThemePage />);
        if (typeof e !== "string" && e.kind === "tags") return page(<TagsView films={films} D={D} />);
        if (typeof e !== "string" && e.kind === "feels") return page(<FeelsView films={films} D={D} onPush={onPushE} />);
        if (typeof e !== "string" && e.kind === "feelpick") return page(<FeelPick id={e.fid} name={e.label} films={films} D={D} />);
        if (typeof e !== "string" && e.kind === "seasons") return page(<SeasonsView films={films} D={D} onPush={onPushE} />);
        if (typeof e !== "string" && e.kind === "seasonpick") return page(<SeasonPick id={e.fid} name={e.label} films={films} D={D} />);
        if (typeof e !== "string" && e.kind === "backup") return page(<div className="page"><div className="page-head"><h1>Backup &amp; sync</h1></div><Backup bare D={D} sync={sync} films={films} /></div>);
        if (typeof e !== "string" && e.kind === "doubles") {
          return <DoublesPage key={depth + ":" + e.id} nav={nav} below={below} entry={e} films={films} ix={ix} programs={D.programs} onNight={setNight} finish={finish} backLabel={label} onBack={back} />;
        }
        if (typeof e !== "string") {
          return <ListPage key={depth + ":" + e.id} nav={nav} below={below} entry={e} films={films} backLabel={label} onBack={back} onOpen={openFilm} />;
        }
        const f = byKey.get(e);
        if (!f) return null;
        return (
          <FilmPage key={depth + ":" + e} nav={nav} below={below} onPeek={setPeek} wanted={wanted}
            deckItem={deck.find((x) => x.key === f.key)} deckDays={deckDays} onDeckToggle={(film) => toggleDeck(film)} film={f} films={films} ix={ix} onNight={setNight} onBuildAround={buildAround} allTags={allTags} onAddTag={D.addTag} onRemoveTag={D.removeTag} themeDefs={themeDefs} onAddFeel={D.addFeel} seasonDefs={seasons} onAddSeason={D.addSeason}
            onEditCopy={(c) => setCopyEdit({ key: f.key, copy: c })} onEditDetails={() => setDetailsFor(f.key)} backLabel={label} onBack={back} onOpen={openFilm} onPerson={onPerson}
            onUpdate={D.updateFilm} onLog={logFilm} onUnlog={D.unlogWatch} onRemove={removeFilm} onPicker={(t) => setPicking({ key: f.key, tab: t })}
            reviews={reviewsByKey.get(f.key) || NO_REVIEWS} onReview={(r) => setReviewing(r ? { key: f.key, id: r.id } : { key: f.key, id: "d:" + newId(), fresh: true })} />
        );
      })}

      <nav className="tabbar" aria-label="Sections">
        <div className="tabbar-inner">
          {TABS.map(([k, l, ic]) => (
            <button key={k} className={"tab" + (tab === k ? " on" : "")} aria-current={tab === k ? "page" : undefined} onClick={() => goTab(k)}>
              <Icon d={ic} size={26} sw={tab === k ? 2 : 1.7} />{l}
            </button>
          ))}
        </div>
      </nav>

      {night && (
        <NightSheet key={night.key} pair={night} programs={D.programs} finish={finish} setFinish={setFinish}
          onSave={D.saveProgram} onDelete={D.removeProgram} onLog={logBoth}
          onOpenFilm={(f) => { setNight(null); openFilm(f); }} onClose={() => setNight(null)} />
      )}
      {copyEdit && byKey.get(copyEdit.key) && (
        <CopySheet film={byKey.get(copyEdit.key)} copy={copyEdit.copy} labels={labels} onNewLabel={D.addLabel} onClose={() => setCopyEdit(null)}
          onSave={(copies) => { const f0 = byKey.get(copyEdit.key); D.updateFilm(copyEdit.key, { copies: copies.filter((c) => !isDigital(c)), ...(f0 ? { digital: f0.digital } : {}) }); setCopyEdit(null); }} />
      )}
      {detailsFor && byKey.get(detailsFor) && <DetailsSheet film={byKey.get(detailsFor)} onUpdate={D.updateFilm} onClose={() => setDetailsFor(null)} />}
      {showFilters && <FilterSheet films={films} defs={defs} filters={filters} setFilters={setFilters} pins={D.pins} onClose={() => setShowFilters(false)} />}
      {picking && byKey.get(picking.key) && (
        <PosterPicker key={picking.key} film={byKey.get(picking.key)} startTab={picking.tab} onClose={() => setPicking(null)}
          onPick={(kind, v) => {
            if (kind === "pos") return D.updateFilm(picking.key, { backdropPos: v === "center" ? undefined : v });
            if (kind === "logo") return D.updateFilm(picking.key, { logo: v || undefined });
            D.updateFilm(picking.key, kind === "poster" ? { poster: v } : { backdrop: v, backdropPos: undefined });
            if (kind === "poster") setPicking(null);
          }} />
      )}
      {scanning && (
        <StoreSheet films={films} wants={D.want} onClose={() => setScanning(false)}
          onOpenFilm={(f) => { setScanning(false); openFilmE(f); }}
          onOpenWant={(w) => { setScanning(false); setWantOpen(wantId(w)); }}
          onAddWant={(w) => { D.addWant(w); }}
          onAddShelf={(p) => { setScanning(false); if (p.wantId) D.updateWant(p.wantId, { bought: true, boughtAt: todayISO() }); setAdding(p); }} />
      )}
      {wantOpen === "new" && <NewWantSheet onAdd={(w) => { D.addWant(w); setWantOpen(null); }} onClose={() => setWantOpen(null)} />}
      {wantOpen && wantOpen !== "new" && D.want.find((w) => wantId(w) === wantOpen) && (() => {
        const w = D.want.find((x) => wantId(x) === wantOpen);
        return (
          <WantSheet key={wantOpen} w={w} films={films} onUpdate={(patch) => D.updateWant(wantOpen, patch)} onRemove={() => D.removeWant(wantOpen)}
            onGot={() => {
              D.updateWant(wantOpen, { bought: true, boughtAt: todayISO() }); setWantOpen(null);
              const mine = films.find((f) => (f.name + "|" + f.year).toLowerCase() === wantOpen.toLowerCase());
              if (mine) setCopyEdit({ key: mine.key, copy: null }); // an upgrade: log the new copy on the film you have
              else if (!w.set) setAdding({ name: w.film, year: w.year, label: w.label });
            }}
            onOpenFilm={(f) => { setWantOpen(null); openFilm(f); }} onClose={() => setWantOpen(null)} />
        );
      })()}
      {peek && (
        <PeekSheet f={peek} wanted={wanted.has((peek.name + "|" + peek.year).toLowerCase())}
          onWant={() => D.addWant({ film: peek.name, year: peek.year, poster: peek.posterPath || undefined, tmdb: peek.tmdb, store: "", label: "" })}
          onOwn={() => { setPeek(null); setAdding({ name: peek.name, year: peek.year }); }} onClose={() => setPeek(null)} />
      )}
      {deckAdd && <DeckAddSheet films={films} onDeck={deckKeys} onToggle={(f) => toggleDeck(f, true)} onClose={() => setDeckAdd(false)} />}
      {reviewOpen && <ReviewSheet key={reviewOpen.id} film={reviewFilm(reviewing.key, byKey)} review={reviewOpen} onSave={D.saveReview} onDelete={D.removeReview} onClose={() => setReviewing(null)} />}
      {logFor && byKey.get(logFor) && <LogSheet film={byKey.get(logFor)} onLog={logFilm} onUnlog={D.unlogWatch} onClose={() => setLogFor(null)} />}
      {press && byKey.get(press) && (() => {
        const f = byKey.get(press);
        return (
          <PressMenu f={f} inDeck={deckKeys.has(f.key)} onClose={() => setPress(null)} onDeck={() => toggleDeck(f)}
            onLog={() => setLogFor(f.key)} onDouble={() => buildAround(f)} onOpen={() => openFilm(f)} />
        );
      })()}
      <UpdateBar />
      <Toast toast={toast} onAction={() => { const t = toast; setToast(null); t?.run?.(); if (t?.go === "deck" && !(top && top.kind === "deck")) pushList({ kind: "deck", label: "On deck" }); }} />
      {adding && <AddSheet prefill={adding} existing={films} onAdd={(f) => {
        if (D.userData[fkey(f)]?.removed) restoreFilm(fkey(f)); // it was removed earlier: bring it back with its notes and copies
        if (!SEED_COLLECTION.some((x) => fkey(x) === fkey(f)) && !D.added.some((x) => fkey(x) === fkey(f))) D.addFilm({ ...f, addedAt: todayISO() });
        setAdding(null);
      }} onClose={() => setAdding(null)} />}
    </div>
  );
}
