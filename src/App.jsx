// The app shell: tabs and what each remembers, the stack of pages over them, and the sheets on top.
import { useState, useEffect, useLayoutEffect, useMemo, useRef, memo, startTransition, Suspense } from "react";
import { fkey, todayISO, newId, filmsWord, dayDate, fmtDate } from "./lib.js";
import { KNOWN_LABELS, canonicalLabel } from "./data/copies.js";
import { copiesUpdate, creditedOn } from "./data/film.js";
import { seasonList } from "./data/seasons.js";
import { TAGS, feelList, makeFilters, buildRecipes } from "./data/shelves.js";
import { pairIndex } from "./data/pairs.js";
import "./theme/styles.css";
import "./theme/themes.css";
import "./theme/looks.css";
import "./theme/accents.css";
import "./theme/glow.css";
import "./theme/wide.css";
import { useCollection, isSeedFilm } from "./data/collection.js";
import { useBackgroundChores } from "./data/chores.js";
import { useReviews, canPin } from "./data/reviews.js";
import { copDone } from "./data/challenge.js";
import { entriesOf } from "./data/merge.js";
import { lastWatchOf, liveDeck } from "./data/deck.js";
import { useLetterboxdFeed } from "./services/letterboxd.js";
import { useEvent, useLongPress, lazyScreen, reduceMotion, useWide } from "./hooks.js";
import { whenIdle } from "./services/images.js";
import { loadOverviews } from "./services/film-info.js";
import { pinsFor } from "./data/pins.js";
import { getPref, useStored, usePref } from "./data/prefs.js";
import { useData } from "./data/useData.js";
import { useSync } from "./data/sync.js";
import { useLook } from "./theme/registry.js";
import { Icon, I } from "./components/Icon.jsx";
import { useBodyLock, lockedY, forgetScroll, setStillMount, setLockedY } from "./components/Sheet.jsx";
import { BackToTop, PressMenu, Toast } from "./components/controls.jsx";
import { Sidebar } from "./components/Sidebar.jsx";
import { StackPage } from "./components/StackPage.jsx";
import { deckPairOf, DeckPage, DeckAddSheet } from "./features/Deck.jsx";
import { NO_REVIEWS, ReviewSheet, reviewFilm, ReviewsPage } from "./features/Reviews.jsx";
import { FilmPage, LogSheet, PosterPicker, CopySheet, DetailsSheet } from "./features/Film.jsx";
import { AddSheet, PeekSheet } from "./features/Add.jsx";
import { Library, ListPage } from "./features/Library.jsx";
import { rewindFlow } from "./features/Flow.jsx";
import { Diary } from "./features/Diary.jsx";
import { UpdateBar, Prefs } from "./features/Prefs.jsx";
import { GroupPick, GroupsView, TagsView } from "./features/Tags.jsx";
import { You } from "./features/You.jsx";
import { Home, useHomeState, FilterSheet } from "./features/Home.jsx";

// Screens you open now and then load on first use (fetched quietly once the app is idle, so opening one rarely waits).
const Collage = lazyScreen(() => import("./features/Collage.jsx"), "Collage");
const Wrapped = lazyScreen(() => import("./features/Wrapped.jsx"), "Wrapped");
const Backup = lazyScreen(() => import("./features/Backup.jsx"), "Backup");
const Stats = lazyScreen(() => import("./features/Stats.jsx"), "Stats");
const ThemePage = lazyScreen(() => import("./features/Theme.jsx"), "ThemePage");
const ChallengePage = lazyScreen(() => import("./features/Challenge.jsx"), "ChallengePage");
const DoublesPage = lazyScreen(() => import("./features/Doubles.jsx"), "DoublesPage");
const NightSheet = lazyScreen(() => import("./features/Doubles.jsx"), "NightSheet");
const RARE_SCREENS = [ChallengePage, Collage, Wrapped, Backup, Stats, ThemePage, DoublesPage];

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

const HomeTab = memo(Home), LibraryTab = memo(Library), YouTab = memo(You);

const TABS = [["home", "Home", I.home], ["library", "Library", I.library], ["you", "You", I.you]];
const TAB_NAMES = Object.fromEntries(TABS);

export default function App() {
  useViewportDrift();
  const D = useData();
  const sync = useSync(D);
  const [tab, setTab] = useState("home");
  // Launch draws only the tab on screen. The others are built once the app is idle, in slices that don't hold up taps, and stay
  // built from then on, so switching to them is instant and keeps your place.
  const opened = useRef(new Set());
  opened.current.add(tab);
  const [allTabs, setAllTabs] = useState(false);
  useEffect(() => whenIdle(() => startTransition(() => setAllTabs(true))), []);
  const built = (t) => allTabs || opened.current.has(t);
  const [stack, setStack] = useState([]);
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

  useLook();
  const { films, byKey, removedFilms, shelfFilms, hiddenTags } = useCollection(D);
  const feels = useMemo(() => feelList(D.feelPrefs), [D.feelPrefs]);
  const seasons = useMemo(() => seasonList(D.seasonPrefs), [D.seasonPrefs]);
  const ix = useMemo(() => pairIndex(films), [films]);
  // Poster colors stay a Library sort, not Home shelves.
  const recipes = useMemo(() => buildRecipes(shelfFilms, D.customTags, D.feelPrefs, D.seasonPrefs, dayDate(home.date)), [shelfFilms, D.customTags, D.feelPrefs, D.seasonPrefs, home.date]);
  const [peek, setPeek] = useState(null); // a greyed-out filmography film
  useLetterboxdFeed(films, D);
  useEffect(() => whenIdle(() => { loadOverviews(); RARE_SCREENS.forEach((c) => c.preload()); }, 6000), []);
  useBackgroundChores(D, films);
  const [night, setNight] = useState(null);
  const [finish, setFinish] = useStored("shelf-finishby", 23);
  const defs = useMemo(() => makeFilters(D.customTags, hiddenTags, recipes, feels, seasons), [D.customTags, hiddenTags, recipes, feels, seasons]);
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

  // On deck: what you might watch next. A film stays until you take it off or watch it (deck.js).
  const lastWatch = useMemo(() => lastWatchOf(D.cop), [D.cop]);
  const deck = useMemo(() => {
    const today = todayISO();
    return liveDeck(D.deck, byKey, lastWatch)
      .map((x) => ({ ...x, tonight: x.tonight === today, f: byKey.get(x.key) }));
  }, [D.deck, byKey, lastWatch, home.date]);
  useEffect(() => {
    const live = new Set(deck.map((x) => x.key));
    const gone = new Set(D.deck.map((x) => x.key).filter((k) => !live.has(k))); // only these: a film that just changed key is new to the list
    if (gone.size) D.setDeck((d) => d.filter((x) => !gone.has(x.key)));
  }, [deck]);
  const deckKeys = useMemo(() => new Set(deck.map((x) => x.key)), [deck]);
  const deckPair = useMemo(() => (deck.length > 1 && deck.length <= 30 ? deckPairOf(ix, deck) : null), [deck, ix]);
  const [toast, setToast] = useState(null);
  const toastT = useRef(null);
  // One you can undo stays long enough to read it, realize, and reach it.
  const showToast = (t) => {
    clearTimeout(toastT.current);
    setToast({ ...t, id: Date.now() });
    toastT.current = setTimeout(() => setToast(null), t.action === "Undo" ? 7000 : 2800);
  };
  const undoable = (text, run) => showToast({ text, action: "Undo", run });
  const [press, setPress] = useState(null);   // long-pressed film key
  const pressed = press && byKey.get(press);
  const [logFor, setLogFor] = useState(null); // Log a watch from outside a film page
  const [deckAdd, setDeckAdd] = useState(false);
  const toggleDeck = (f, quiet) => {
    const on = deckKeys.has(f.key), backOnDeck = deckSpot(f.key);
    D.toggleDeck(f.key, lastWatch(f));
    if (quiet) return;
    if (on) undoable(f.name + " is off deck", backOnDeck);
    else showToast({ text: `${f.name} is on deck · ${filmsWord(deck.length + 1)} up next`, action: "View", go: "deck" });
  };
  const pinDeck = (x) => D.pinTonight(x.tonight ? null : x.key);
  // Puts a film back in its place on deck, if it was there.
  const deckSpot = (key) => {
    const at = D.deck.findIndex((x) => x.key === key), spot = D.deck[at];
    return () => spot && D.setDeck((d) => (d.some((x) => x.key === key) ? d : [...d.slice(0, at), spot, ...d.slice(at)]));
  };
  const removeFilm = (f) => {
    const backOnDeck = deckSpot(f.key);
    D.updateFilm(f.key, { removed: todayISO() });
    undoable(f.name + " removed from your collection", () => { restoreFilm(f.key); backOnDeck(); });   // removing it took it off deck too
  };
  // Everything else you can delete, each with its way back. Undo works on the film as it is by then, so an edit in between stays.
  const setCopies = useEvent((key, change) => { const f = byKey.get(key); if (f) D.updateFilm(key, copiesUpdate(f, change(f.copies))); });
  const deleteCopy = (f, copy) => {
    const at = f.copies.findIndex((c) => c.id === copy.id);
    setCopies(f.key, (cs) => cs.filter((c) => c.id !== copy.id));
    undoable(`${copy.format || "Copy"} of ${f.name} deleted`, () => setCopies(f.key, (cs) => [...cs.slice(0, at), copy, ...cs.slice(at)]));
  };
  const unlogFilm = (f, date) => {
    const entry = entriesOf(D.watchLog[f.key]).find((e) => e.date === date);
    D.unlogWatch(f.key, date);
    if (entry) undoable("Watch on " + fmtDate(date) + " removed", () => D.relogWatch(f.key, entry));
  };
  const deleteReview = (id) => {
    const r = D.reviews.find((x) => x.id === id);
    D.removeReview(id);
    if (r?.text.trim()) undoable("Review draft deleted", () => D.saveReview(r));
  };
  const deleteDouble = (id) => {
    const p = D.programs.find((x) => x.id === id);
    D.removeProgram(id);
    if (p) undoable((p.title || "Double feature") + " deleted", () => D.saveProgram(p));
  };
  const restoreFilm = (key) => D.updateFilm(key, { removed: undefined });
  // Blocked from Home's shelves: still in the Library, search and Tonight. Undone here, from the same menu, or in Preferences.
  const setBlocked = (key, on) => D.updateFilm(key, { offShelves: on || undefined });
  const toggleBlocked = (f) => {
    const on = !f.offShelves;
    setBlocked(f.key, on);
    showToast({ text: f.name + (on ? " won't show on Home's shelves" : " can show on Home's shelves again"), action: "Undo", run: () => setBlocked(f.key, !on) });
  };
  // A few words typed while logging start a review draft for that watch.
  const logFilm = (key, date, rating, words) => {
    D.logWatch(key, date, rating);
    if (rating !== undefined) D.updateFilm(key, { rating });
    if (words?.trim()) {
      const rewatch = !!byKey.get(key)?.views.some((d) => d < date);
      const id = "d:" + newId();
      D.saveReview({ id, key, date, text: words.trim(), status: "draft", ...(rating != null ? { rating } : {}), ...(rewatch ? { rewatch } : {}) });
      showToast({ text: "Review draft saved", action: "Open", run: () => setReviewing({ key, id }) });
    }
  };
  const { reviews, reviewsByKey, postedCount, logNos } = useReviews(D, films);
  const [reviewing, setReviewing] = useState(null); // { key, id }, plus fresh: true for one not saved yet
  const reviewList = (reviewing && reviewsByKey.get(reviewing.key)) || NO_REVIEWS, reviewFor = reviewing && reviewFilm(reviewing.key, byKey);
  const reviewOpen = reviewing && (reviewList.find((r) => r.id === reviewing.id)
    || (reviewing.fresh ? { id: reviewing.id, key: reviewing.key, date: todayISO(), text: "", status: "draft" } : null));
  // The review a film's page leads with, instead of the newest (data/reviews.js). One per film: pinning another takes its place.
  const pinReview = (f, r, on) => {
    const set = (date) => D.updateFilm(f.key, { pinnedReview: date || undefined });
    set(on && r.date);
    showToast({ text: on ? `Pinned to ${f.name}'s page` : "Unpinned. The newest review leads again", action: "Undo", run: () => set(f.pinnedReview) });
  };
  useLongPress((key) => { if (byKey.has(key)) setPress(key); });

  // The stack holds film keys (strings) and pushed lists ({ id, kind, label, test }).
  const top = stack.length ? stack[stack.length - 1] : null;
  const entryName = (e) => (typeof e === "string" ? byKey.get(e)?.name || "Back" : e.label);
  const listSeq = useRef(0);
  // A laptop has a sidebar instead of the tab bar, and opens films from the Library in a panel beside the wall, which stays live.
  // Everywhere else, and once a panel is expanded, a page takes the whole window (`roomy`).
  const wide = useWide();
  const [searchSlot, setSearchSlot] = useState(null), [filterSlot, setFilterSlot] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const panel = wide && tab === "library" && stack.length > 0, beside = panel && !expanded, roomy = wide && !beside;
  useEffect(() => { if (!panel) setExpanded(false); }, [panel]);
  // The wall has fewer columns with the panel open. Keep the film you clicked (or the first one in view) where it was on screen.
  const held = useRef(null);
  const holdWall = (key) => {
    if (!wide || tab !== "library") return;
    const seen = [...document.querySelectorAll(".under main:not([hidden]) [data-key]")].map((el) => [el, el.getBoundingClientRect()]).filter(([, b]) => b.bottom > 80 && b.top < window.innerHeight);
    const at = seen.find(([el]) => el.dataset.key === key) || seen[0];
    held.current = at ? { el: at[0], top: at[1].top } : null;
  };
  useLayoutEffect(() => {
    const h = held.current; held.current = null;
    if (h?.el.isConnected) window.scrollBy(0, h.el.getBoundingClientRect().top - h.top);
  }, [panel]);
  useBodyLock((!!top && !beside) || !!peek || !!adding || !!picking || showFilters || !!copyEdit || !!detailsFor || !!night || !!press || !!logFor || deckAdd);

  // Film pages use a plain iOS-style push: the page slides in the instant you tap (no screen snapshot
  // to wait for, unlike a view transition) and slides back out to the right.
  const [leaving, setLeaving] = useState(null);   // "page": the top page goes; "all": every page goes, and only the top one is seen leaving
  // The tabs sit "under" the stack: pushed a third of the way left and dimmed while any film is open.
  const covered = leaving === "all" ? false : stack.length > (leaving ? 1 : 0);
  // A page on its way out: `next` is the stack without it, put in place when the slide ends, or at once if you go somewhere else first.
  const sliding = useRef(null);
  const settle = () => sliding.current?.done();
  const slideOut = (next, what = "page") => {
    if (reduceMotion()) { holdWall(top); return setStack(next); }
    const done = () => { clearTimeout(sliding.current.t); sliding.current = null; holdWall(top); setStack(next); setLeaving(null); };
    setLeaving(what);
    sliding.current = { next, done, t: setTimeout(done, 330) };
  };
  const openFilm = (f) => {
    settle();
    setStack((s) => (s[s.length - 1] === f.key ? s : [...s, f.key]));
  };
  // From the Library with its panel open, a film takes the panel over instead of stacking up on the last one.
  const openFromWall = (f) => {
    if (!stack.length) { holdWall(f.key); return openFilm(f); }
    if (!beside) return openFilm(f);
    settle();
    if (stack.length === 1 && top === f.key) return;
    setStillMount(true);
    setStack([f.key]);
  };
  useLayoutEffect(() => setStillMount(false), [stack]);
  const pushList = (entry) => {
    settle();
    setStack((s) => [...s, { ...entry, id: "list:" + ++listSeq.current }]);
  };
  const back = (opts) => {
    if (!stack.length || leaving) return;
    const less = (s) => s.slice(0, -1);
    if (opts?.swiped) setStack(less); else slideOut(less);
  };
  // A film removed while its page is open, here or on another device, takes its page with it.
  const here = (e) => typeof e !== "string" || byKey.has(e);
  useLayoutEffect(() => {
    if (!stack.every(here)) { settle(); setStack((s) => s.filter(here)); }
  }, [byKey, stack]);
  // Each tab remembers where you were for TAB_MEMORY_MS: its open pages (You → Preferences), how far down you
  // were (the page and each open page), and the Library's search and filters (that tab stays mounted).
  // After that it resets to the tab's root.
  const tabMem = useRef({});
  const restoreSeq = useRef(0);
  const leaveTab = () => {
    const pages = [...document.querySelectorAll(".film-page:not(.leaving)")].map((el) => el.scrollTop);
    tabMem.current[tab] = { stack: sliding.current ? sliding.current.next(stack) : stack, y: stack.length && !beside ? lockedY : window.scrollY, pages, at: Date.now() };
    settle();
  };
  // Land in tab t: what it remembered if that's recent, otherwise its root (and a clean Library).
  const enterTab = (t) => {
    const m = tabMem.current[t];
    delete tabMem.current[t];
    const fresh = !!m && Date.now() - m.at < TAB_MEMORY_MS;
    if (m && !fresh && t === "library") setLibReset((n) => n + 1);
    setStillMount(fresh && m.stack.length > 0);
    setStack(fresh ? m.stack.filter(here) : []);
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
      // The tab you're on: the first tap closes every open page, animated like iOS, and leaves you exactly where you were
      // (in the Library, same spot, search and filters). Then a tap scrolls to the top (in Cover Flow, to the first film), and in the Library one more at
      // the top is the full reset (no search, no filters).
      if (stack.length) { if (!leaving) slideOut(() => [], "all"); }
      else if (t === "library" && rewindFlow()) return;
      else if (t !== "library" || window.scrollY > 4) window.scrollTo({ top: 0, behavior: "smooth" });
      else { forgetScroll(); setLibReset((n) => n + 1); }
      return;
    }
    leaveTab();
    forgetScroll();
    // Switching tabs is instant, even with a film open: no slide back underneath.
    document.querySelectorAll(".under, .nav-dim").forEach((e) => { e.style.transition = "none"; });
    requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll(".under, .nav-dim").forEach((e) => { e.style.transition = ""; })));
    enterTab(t);
  };
  // Home's search button: the Library from the top, ready to type.
  const searchLibrary = () => {
    if (tab !== "library") leaveTab(); else settle();
    forgetScroll();
    delete tabMem.current.library;
    setStack([]); setTab("library"); setRestore({ n: ++restoreSeq.current, y: 0, pages: [] });
    setSearchFocus((n) => n + 1);
  };
  const onPerson = (name) => pushList({ kind: "person", label: name, test: (f) => creditedOn(f).includes(name) });
  const openDeck = () => pushList({ kind: "deck", label: "On deck" });
  const openCollage = (init) => pushList({ kind: "collage", label: "Collage", init });
  const buildAround = (f) => { setNight(null); pushList({ kind: "doubles", label: "Double features", view: "build", anchor: f.key }); };
  const logBoth = (a, b, program) => {
    D.logWatch(a.key); D.logWatch(b.key);
    if (program) D.saveProgram({ ...program, watched: todayISO() });
  };
  // Typing in the sidebar's search from another tab, or under a page that covers the wall, goes to the Library.
  const onTypingE = useEvent(() => { if (tab !== "library" || (stack.length && !beside)) searchLibrary(); });
  const onEscape = useEvent((e) => {
    if (e.key === "Escape" && stack.length && !e.defaultPrevented && !e.target.closest("input, textarea, select") && !document.querySelector(".scrim, .press-scrim")) back();
  });
  useEffect(() => { document.addEventListener("keydown", onEscape); return () => document.removeEventListener("keydown", onEscape); }, []);
  const openFilmE = useEvent(openFilm), openFromWallE = useEvent(openFromWall);
  const onSeeAllE = useEvent((s) => pushList({ kind: "shelf", label: s.title, test: s.test }));
  const onSearchE = useEvent(searchLibrary);
  const onFiltersE = useEvent((x) => (x === "reset" ? setFilters({}) : setShowFilters(true)));
  const onAddE = useEvent(() => setAdding({}));
  // Hold a chip to pin or unpin it (Library filters, Tonight's row): the same feedback everywhere.
  const onPinE = useEvent((surface, key, label) => {
    const was = pinsFor(D.pins, surface).includes(key);
    D.togglePin(surface, key);
    navigator.vibrate?.(10);
    showToast({ text: was ? `Unpinned ${label}` : `Pinned ${label}` });
  });
  const onPinOrderE = useEvent((surface, order) => D.movePins(surface, order));
  const onBulkE = useEvent((patches) => D.updateFilms(patches));
  const onPushE = useEvent(pushList);
  const onFocusedE = useEvent(() => setSearchFocus(0));
  const onLabel = (l) => pushList({ kind: "label", label: l, test: (f) => f.copies.some((c) => c.label === l) });
  const onDeckPinE = useEvent(pinDeck);
  const onDeckRemoveE = useEvent((x) => toggleDeck(x.f));
  const onDeckAllE = useEvent(openDeck);
  const onDeckOrderE = useEvent((keys) => D.orderDeck(keys));

  // The pages the stack can hold, by kind, each given its stack entry. Any other kind is a list of films (ListPage).
  const PAGES = {
    deck: () => <DeckPage deck={deck} pair={deckPair} finish={finish} onOpen={openFilm} onPin={pinDeck} onRemove={onDeckRemoveE}
      onReorder={onDeckOrderE} onMenu={setPress} onAdd={() => setDeckAdd(true)} onPair={setNight} />,
    wrapped: () => <Wrapped films={films} watchLog={D.watchLog} logNos={logNos} onOpen={openFilm} onPerson={onPerson} onBackup={() => pushList({ kind: "backup", label: "Backup & sync" })} onCollage={openCollage} />,
    collage: (e) => <Collage films={films} watchLog={D.watchLog} logNos={logNos} init={e.init} />,
    reviews: () => <ReviewsPage reviews={reviews} byKey={byKey} onOpenFilm={openFilm} onOpenReview={(r) => setReviewing({ key: r.key, id: r.id })} />,
    cop: () => <ChallengePage cop={D.cop} films={films} onUpdate={D.updateCop} onOpen={openFilm} />,
    diary: () => <Diary films={films} watchLog={D.watchLog} logNos={logNos} onOpen={openFilm} />,
    stats: () => <Stats films={shelfFilms} onPerson={onPerson} onLabel={onLabel} onOpen={openFilm} onPeek={setPeek} onCollage={openCollage} />,
    prefs: () => <Prefs finish={finish} setFinish={setFinish} removed={removedFilms} onRestore={restoreFilm}
      blocked={films.filter((f) => f.offShelves)} onUnblock={(key) => setBlocked(key, false)} />,
    themes: () => <ThemePage />,
    tags: () => <TagsView films={films} D={D} />,
    feels: () => <GroupsView kind="feel" films={films} D={D} onPush={onPushE} />,
    feelpick: (e) => <GroupPick kind="feel" id={e.fid} name={e.label} films={films} D={D} />,
    seasons: () => <GroupsView kind="season" films={films} D={D} onPush={onPushE} />,
    seasonpick: (e) => <GroupPick kind="season" id={e.fid} name={e.label} films={films} D={D} />,
    backup: () => <Backup D={D} sync={sync} films={films} />,
    doubles: (e) => <DoublesPage entry={e} films={films} ix={ix} programs={D.programs} onNight={setNight} finish={finish} />,
  };

  return (
    <div className={"app" + (panel ? " paneled" : "") + (beside ? " beside" : "")}>
      {beside && typeof top === "string" && <style>{`.under [data-key="${CSS.escape(top)}"] { --shown: 1; }`}</style>}
      {/* Everything under the film pages. It slides a third of the way left and dims while a film page
          is on top, like an iOS navigation stack, and glides back when you go back. */}
      <div className={"under" + (stack.length && !beside ? " parked" : "") + (covered && !beside ? " covered" : "")}>
      <main hidden={tab !== "home"}>
        <HomeTab films={shelfFilms} defs={defs} recipes={recipes} filters={filters} setFilters={setFilters} pins={D.pins} onPin={onPinE} onPinOrder={onPinOrderE} home={home} setHome={setHome} active={tab === "home"}
          onOpen={openFilmE} onSeeAll={onSeeAllE} onSearch={onSearchE} onFilters={onFiltersE}
          deck={deck} onDeckPin={onDeckPinE} />
      </main>
      <main hidden={tab !== "library"}>{built("library") && <LibraryTab films={films} pins={D.pins} onPin={onPinE} onPinOrder={onPinOrderE} feels={feels} seasons={seasons} onOpen={openFromWallE} searchSlot={wide ? searchSlot : null} filterSlot={wide ? filterSlot : null} onTyping={onTypingE} labels={labels} tags={allTags} onBulk={onBulkE} onAdd={onAddE} searchFocus={searchFocus} onFocused={onFocusedE} reset={libReset} />}</main>
      <main hidden={tab !== "you"}>{built("you") && <YouTab films={shelfFilms} watchLog={D.watchLog} logNos={logNos} programs={D.programs} sync={sync} onOpen={openFilmE} onPush={onPushE} reviewCount={postedCount} copDone={copDone(D.cop)}
        deck={deck} onDeckRemove={onDeckRemoveE} onDeckAll={onDeckAllE} onDeckOrder={onDeckOrderE} />}</main>
      </div>
      <div className={"nav-dim" + (covered && !beside ? " on" : "")} aria-hidden="true" />
      {tab === "library" && (!top || beside) && <BackToTop key={tab} />}

      {stack.slice(leaving === "all" ? -1 : -2).map((e, i, arr) => {
        const isTop = i === arr.length - 1;
        const depth = stack.length - arr.length + i; // position in the whole stack
        const label = depth > 0 ? entryName(stack[depth - 1]) : beside ? "Close" : TAB_NAMES[tab];
        const nav = isTop && leaving ? "leaving" : "in";
        const below = !isTop && !leaving;
        if (typeof e !== "string") {
          const key = depth + ":" + e.id, page = PAGES[e.kind];
          return page
            ? <StackPage key={key} nav={nav} below={below} label={e.label} backLabel={label} onBack={back}><Suspense fallback={null}>{page(e)}</Suspense></StackPage>
            : <ListPage key={key} nav={nav} below={below} entry={e} films={films} backLabel={label} onBack={back} onOpen={openFilm} />;
        }
        const f = byKey.get(e);
        if (!f) return null;
        return (
          <FilmPage key={depth + ":" + e} nav={nav} below={below} roomy={roomy} onExpand={panel ? () => setExpanded(!expanded) : null} onPeek={setPeek}
            deckItem={deck.find((x) => x.key === f.key)} onDeckToggle={toggleDeck} film={f} films={films} watchLog={D.watchLog} ix={ix} onNight={setNight} onBuildAround={buildAround}
            allTags={allTags} onAddTag={D.addTag} onRemoveTag={D.removeTag} feelDefs={feels} onAddFeel={D.feels.add} seasonDefs={seasons} onAddSeason={D.seasons.add}
            onEditCopy={(c) => setCopyEdit({ key: f.key, copy: c })} onEditDetails={() => setDetailsFor(f.key)} backLabel={label} onBack={back} onOpen={openFilm} onPerson={onPerson}
            onUpdate={D.updateFilm} onLog={logFilm} onUnlog={unlogFilm} onRemove={removeFilm} onPicker={(t) => setPicking({ key: f.key, tab: t })}
            reviews={reviewsByKey.get(f.key) || NO_REVIEWS} onReview={(r) => setReviewing(r ? { key: f.key, id: r.id } : { key: f.key, id: "d:" + newId(), fresh: true })} />
        );
      })}

      {wide ? <Sidebar tabs={TABS} tab={tab} onTab={goTab} searchSlot={setSearchSlot} filterSlot={setFilterSlot} /> : (
      <nav className="tabbar" aria-label="Sections">
        <div className="tabbar-inner">
          {TABS.map(([k, l, ic]) => (
            <button key={k} className={"tab" + (tab === k ? " on" : "")} aria-current={tab === k ? "page" : undefined} onClick={() => goTab(k)}>
              <Icon d={ic} size={26} sw={tab === k ? 2 : 1.7} />{l}
            </button>
          ))}
        </div>
      </nav>
      )}

      {night && (
        <Suspense fallback={null}><NightSheet key={night.key} pair={night} programs={D.programs} finish={finish} setFinish={setFinish}
          onSave={D.saveProgram} onDelete={deleteDouble} onLog={logBoth}
          onOpenFilm={(f) => { setNight(null); openFilm(f); }} onClose={() => setNight(null)} /></Suspense>
      )}
      {copyEdit && byKey.get(copyEdit.key) && (
        <CopySheet film={byKey.get(copyEdit.key)} copy={copyEdit.copy} labels={labels} onNewLabel={D.addLabel} onClose={() => setCopyEdit(null)}
          onDelete={(copy) => { deleteCopy(byKey.get(copyEdit.key), copy); setCopyEdit(null); }}
          onSave={(copies) => { D.updateFilm(copyEdit.key, copiesUpdate(byKey.get(copyEdit.key), copies)); setCopyEdit(null); }} />
      )}
      {detailsFor && byKey.get(detailsFor) && <DetailsSheet film={byKey.get(detailsFor)} onUpdate={D.updateFilm} onClose={() => setDetailsFor(null)} />}
      {showFilters && <FilterSheet films={shelfFilms} defs={defs} filters={filters} setFilters={setFilters} pins={D.pins} onClose={() => setShowFilters(false)} />}
      {picking && byKey.get(picking.key) && (
        <PosterPicker key={picking.key} film={byKey.get(picking.key)} startTab={picking.tab} onClose={() => setPicking(null)}
          onPick={(kind, v) => {
            if (kind === "pos") return D.updateFilm(picking.key, { backdropPos: v === "center" ? undefined : v });
            if (kind === "logo") return D.updateFilm(picking.key, { logo: v || undefined });
            D.updateFilm(picking.key, kind === "poster" ? { poster: v } : { backdrop: v, backdropPos: undefined });
            if (kind === "poster") setPicking(null);
          }} />
      )}
      {peek && (
        <PeekSheet f={peek} onOwn={() => { setPeek(null); setAdding({ name: peek.name, year: peek.year }); }} onClose={() => setPeek(null)} />
      )}
      {deckAdd && <DeckAddSheet films={films} onDeck={deckKeys} onToggle={(f) => toggleDeck(f, true)} onClose={() => setDeckAdd(false)} />}
      {reviewOpen && <ReviewSheet key={reviewOpen.id} film={reviewFor} review={reviewOpen} onSave={D.saveReview} onDelete={deleteReview}
        onPin={canPin(reviewFor, reviewList, reviewOpen) ? (on) => pinReview(reviewFor, reviewOpen, on) : undefined} onClose={() => setReviewing(null)} />}
      {logFor && byKey.get(logFor) && <LogSheet film={byKey.get(logFor)} onLog={logFilm} onUnlog={unlogFilm} onClose={() => setLogFor(null)} />}
      {pressed && (
        <PressMenu f={pressed} inDeck={deckKeys.has(press)} onClose={() => setPress(null)} onDeck={() => toggleDeck(pressed)}
          onLog={() => setLogFor(press)} onDouble={() => buildAround(pressed)} onBlock={() => toggleBlocked(pressed)} onOpen={() => openFilm(pressed)} />
      )}
      <UpdateBar />
      <Toast toast={toast} onAction={() => { const t = toast; setToast(null); t?.run?.(); if (t?.go === "deck" && top?.kind !== "deck") openDeck(); }} />
      {adding && <AddSheet prefill={adding} existing={films} onAdd={(f) => {
        if (D.userData[fkey(f)]?.removed) restoreFilm(fkey(f)); // it was removed earlier: bring it back with its notes and copies
        if (!isSeedFilm(fkey(f)) && !D.added.some((x) => fkey(x) === fkey(f))) D.addFilm({ ...f, addedAt: todayISO() });
        setAdding(null);
      }} onClose={() => setAdding(null)} />}
    </div>
  );
}
