// The Library as Cover Flow: the film in the middle faces you, its neighbors tilt back. Tap the middle one and it turns over, like the back of the case.
// What you swipe is an empty native scroller on top, so the flick is the phone's own; the covers underneath follow its position, drawn by the
// engine below without React. React draws the words.
import { useState, useEffect, useLayoutEffect, useRef, memo } from "react";
import { img } from "../services/tmdb.js";
import { preloadFilm } from "../services/images.js";
import { useOverview } from "../services/film-info.js";
import { useFilmColor } from "../services/poster-colors.js";
import { useEvent, reduceMotion } from "../hooks.js";
import { stars, fmtDate, runtimeLabel, peopleLabel } from "../lib.js";
import { flowColorOf, lookOf, useLookId } from "../theme/registry.js";
import { Icon, I } from "../components/Icon.jsx";
import { FilmWash } from "./FilmColor.jsx";

const STEP = 92;                  // how far a finger travels per film
const REACH = 8, SLOTS = 17;      // covers each side of the middle, and the elements that take turns being them
const KEEP = 44;                  // posters held ready
const REST_MS = 160;              // still for this long: the film you stopped on
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), mix = (a, b, t) => a + (b - a) * t;
const make = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });
let live = null;                  // the engine on screen, for the tab bar
let lastKey = null;               // where you were, for when the Library comes back to this view

// A poster ready to show, its reflection drawn once so nothing is masked or blurred while it moves.
const picture = async (path, size) => { const im = new Image(); im.alt = ""; im.src = img(path, size); await im.decode(); return im; };
function reflection(im) {
  const cv = make("canvas", "flow-floor"), W = cv.width = 220, H = cv.height = 86, x = cv.getContext("2d"), cut = im.naturalHeight * 0.26;
  x.save(); x.translate(0, H); x.scale(1, -1); x.drawImage(im, 0, im.naturalHeight - cut, im.naturalWidth, cut, 0, 0, W, H); x.restore();
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "rgba(0, 0, 0, 0.42)"); g.addColorStop(1, "rgba(0, 0, 0, 0)");
  x.globalCompositeOperation = "destination-in"; x.fillStyle = g; x.fillRect(0, 0, W, H);
  return cv;
}

// Its colors as a few soft, darkened spots: stretched over the page they're the blur, which as a CSS filter was half the cost of a scroll.
function colorsOf(im) {
  let from = im, cv;
  for (let n = 32; n >= 1; n /= 2) {   // halved step by step: Safari picks stray pixels when it shrinks a picture in one go
    cv = make("canvas"); cv.width = 5 * n; cv.height = 7 * n;
    cv.getContext("2d").drawImage(from, 0, 0, cv.width, cv.height); from = cv;
  }
  const x = cv.getContext("2d"); x.fillStyle = "rgba(0, 0, 0, 0.38)"; x.fillRect(0, 0, 5, 7);
  return cv;
}

// Back to the first film; false if you're there already (or in another view). Tapping the Library tab does this before it clears anything.
export const rewindFlow = () => !!live?.rewind();

function flowEngine({ root, stage, scroller, wash, back }, { onAt, onRest, onFlip }) {
  const calm = reduceMotion();
  let films = [], at = -1, pos = 0, rested = null, stillSince = 0, W = 200, room = 390, grow = 1.4;
  let flip = 0, flipTo = 0, frame = 0, last = 0, lit = null, litSince = 0, dead = false;
  const slots = Array.from({ length: SLOTS }, () => {
    const el = make("div", "flow-cover"), face = make("div", "flow-face"), veil = make("div", "flow-veil");
    el.append(face, veil); stage.append(el);
    return { el, face, veil, floor: null, path: undefined, filled: false, z: null };
  });
  const art = new Map();          // poster path -> { im, floor, colors, failed }, the least recently used first
  const artOf = (path) => {
    let a = art.get(path);
    if (a) art.delete(path);
    else {
      a = {};
      picture(path, "w342").then((im) => { a.im = im; a.floor = reflection(im); a.colors = colorsOf(im); }, () => { a.failed = true; }).then(kick);
    }
    art.set(path, a);
    if (art.size > KEEP) art.delete(art.keys().next().value);
    return a;
  };
  // The one you stopped on gets a sharper copy: in the middle it's bigger than the wall's file.
  const sharpen = (path) => {
    const a = art.get(path);
    if (!a?.im || a.sharp) return;
    a.sharp = true;
    picture(path, "w500").then((im) => { const c = slots.find((s) => s.path === path && s.filled); a.im = im; if (c) c.face.replaceChildren(im); }, () => {});
  };
  const empty = (c, text) => { c.face.replaceChildren(); if (text) c.face.append(Object.assign(make("div", "poster-empty"), { textContent: text })); c.floor?.remove(); c.floor = null; };
  const fill = (c, f, load) => {
    if (c.path !== f.posterPath || c.key !== f.key) { c.path = f.posterPath; c.key = f.key; c.filled = !f.posterPath; empty(c, f.posterPath ? "" : f.name); }
    if (c.filled) return;
    const a = art.has(c.path) || load ? artOf(c.path) : null;
    if (a?.im) { c.face.replaceChildren(a.im); c.el.append(c.floor = a.floor); c.filled = true; }
    else if (a?.failed) { empty(c, f.name); c.filled = true; art.delete(c.path); }
  };
  // The page takes on the film's colors a little each frame: keeping up with a hard flick would strobe.
  const shine = (now, dt) => {
    const f = films[at], a = f?.posterPath && art.get(f.posterPath);
    if (!wash.current || !a?.im) return false;
    if (lit !== f.posterPath) { lit = f.posterPath; litSince = now; }
    const t = (now - litSince) / 1400, x = wash.current.getContext("2d");
    if (t > 1.1) return false;
    x.globalAlpha = calm ? 1 : Math.min(1, Math.max(1 - Math.exp(-dt / 260), t));
    x.imageSmoothingQuality = "high";
    x.drawImage(a.colors, 0, 0, 40, 60);
    return true;
  };
  const draw = (now) => {
    frame = 0;
    if (dead || !films.length || !scroller.clientWidth) return;   // another tab is open
    const dt = clamp(now - last, 1, 64), p = scroller.scrollLeft / STEP, moved = Math.abs(p - pos);
    last = now; pos = p;
    const i0 = clamp(Math.round(pos), 0, films.length - 1);
    if (i0 !== at) { at = i0; lastKey = films[at].key; onAt(at); }
    if (moved > 0.0005) stillSince = now;
    if (flip !== flipTo) { flip = calm ? flipTo : flipTo ? Math.min(1, flip + dt / 420) : Math.max(0, flip - dt / 340); if (!flip) onFlip(false); }
    const turn = flip * flip * (3 - 2 * flip), side = W * 0.19, gap = W * 0.61;
    for (let i = at - REACH; i <= at + REACH; i++) {
      const c = slots[((i % SLOTS) + SLOTS) % SLOTS], f = films[i];
      if (!f) { c.el.style.visibility = "hidden"; continue; }
      fill(c, f, moved < 1.5);    // racing along the letters: don't fetch what's only passing
      const d = i - pos, a = clamp(d, -1, 1), n = Math.abs(a), far = Math.abs(d), mid = i === at;
      let x = a * gap + (d - a) * side, tilt = -a * 64, size = 1 - n * 0.14;
      if (mid) { tilt += turn * 180; size *= mix(1, grow, turn); } else x += Math.sign(d) * turn * W * 0.35;
      c.el.style.visibility = mid && turn >= 0.5 ? "hidden" : "";   // Safari shows the front mirrored past the halfway point
      c.el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) perspective(900px) rotateY(${tilt.toFixed(2)}deg) scale(${size.toFixed(4)})`;
      c.veil.style.opacity = mid && turn ? 0 : Math.min(0.86, n * 0.3 + Math.max(0, far - 1) * 0.1 + turn * 0.3).toFixed(3);
      if (c.floor) c.floor.style.opacity = (1 - n * 0.45) * (1 - turn * (mid ? 1 : 0.5));
      const z = 50 - Math.round(far);
      if (c.z !== z) c.el.style.zIndex = c.z = z;
    }
    if (moved < 1.5) for (let k = 1; k <= 4; k++) for (const i of [at + REACH + k, at - REACH - k]) if (films[i]?.posterPath) artOf(films[i].posterPath);
    root.classList.toggle("turned", flipTo === 1);
    if (back.current) {
      back.current.style.visibility = turn < 0.5 ? "hidden" : "visible";
      back.current.style.transform = `perspective(1100px) rotateY(${((turn - 1) * 180).toFixed(2)}deg) scale(${mix(1 / grow, 1, turn).toFixed(4)})`;
    }
    const resting = now - stillSince > REST_MS;
    if (resting && rested !== films[at]) { rested = films[at]; onRest(rested); }
    if (resting && rested.posterPath) sharpen(rested.posterPath);
    if (shine(now, dt) || !resting || flip !== flipTo) kick();
  };
  const kick = () => { if (!frame && !dead) frame = requestAnimationFrame(draw); };
  const goTo = (i, smooth) => scroller.scrollTo({ left: clamp(i, 0, films.length - 1) * STEP, behavior: smooth && !calm ? "smooth" : "instant" });
  const turnOver = (on) => { flipTo = on ? 1 : 0; if (on) onFlip(true); kick(); };
  // Fits the posters to the room between the Library's header and the tab bar.
  const measure = () => {
    const top = root.getBoundingClientRect().top + window.scrollY;
    if (!root.clientWidth) return;
    root.style.setProperty("--flow-top", top + "px");
    const high = root.clientHeight; room = root.clientWidth;
    const H = Math.round(clamp(high - 144, 150, Math.min(room, 430) * 0.82)), y = Math.max(6, Math.round((high - H - 138) / 2));
    W = Math.round((H * 2) / 3);
    const bw = Math.min(room - 48, 330), bh = Math.min(high - 12, Math.max(H + 40, 350));
    grow = bw / W;
    Object.entries({ w: W, h: H, y, "back-w": bw, "back-h": bh, "back-y": clamp(y + H / 2 - bh / 2, 4, high - bh - 4) }).forEach(([k, v]) => root.style.setProperty("--flow-" + k, v + "px"));
    kick();
  };
  const onScroll = () => { if (flipTo && Math.abs(scroller.scrollLeft / STEP - at) > 0.3) flipTo = 0; kick(); };
  scroller.addEventListener("scroll", onScroll, { passive: true });
  // The room changes when search opens in the header above, and when the tab comes back: hidden, the scroller forgets its place.
  let resized = 0;
  const watch = new ResizeObserver(() => { cancelAnimationFrame(resized); resized = requestAnimationFrame(() => { if (!dead) { measure(); goTo(at); } }); });
  watch.observe(root); watch.observe(root.parentElement.querySelector(".page"));
  return {
    goTo, turnOver,
    step: (by) => goTo(at + by, true),
    rewind() {
      if (!at || !scroller.clientWidth) return false;
      if (at > REACH) goTo(REACH);   // from far off, only the last stretch glides: hundreds of posters flying by is a strobe
      goTo(0, true);
      return true;
    },
    // A new list keeps you on the film you were on, if it's still there.
    setFilms(list) {
      const i = list.findIndex((f) => f.key === lastKey);
      if (i < 0 || list[i].key !== films[at]?.key) { flip = flipTo = 0; onFlip(false); }
      const from = at;
      films = list; at = Math.max(0, i); lastKey = films[at].key; rested = null; stillSince = performance.now();
      onAt(at); measure();
      if (at !== from) goTo(at);   // same place: leave a scroll that's under way alone
    },
    // The film under a tap: the middle one, else the nearest cover there.
    hit(x, y) {
      for (let k = 0; k <= REACH; k++) for (const i of k ? [at + k, at - k] : [at]) {
        const b = films[i] && slots[i % SLOTS].face.getBoundingClientRect();
        if (b && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) return i;
      }
      return -1;
    },
    stop() { dead = true; cancelAnimationFrame(frame); watch.disconnect(); scroller.removeEventListener("scroll", onScroll); stage.replaceChildren(); },
  };
}

const Track = memo(({ n }) => <div className="flow-track">{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>);

// Back of the case: enough to decide on, and the way into the film page.
function CaseBack({ film, innerRef, onClose, onOpen }) {
  const text = useOverview(film), box = useRef(null);
  useLayoutEffect(() => { const p = box.current; p.firstChild.style.webkitLineClamp = Math.max(1, Math.floor(p.clientHeight / 20)); });   // whole lines only
  const rows = [["Directed by", peopleLabel(film.directors)], ["Starring", film.cast.slice(0, 2).join(", ")], ["Length", runtimeLabel(film.runtime)], ["Your rating", stars(film.rating)], ["Last watched", film.lastWatched && fmtDate(film.lastWatched)]];
  return (
    <div className="flow-back" ref={innerRef} role="dialog" aria-label={film.name} onClick={onClose}>
      <h2>{film.name}</h2>
      <div className="flow-text" ref={box}><p>{text}</p></div>
      <dl>{rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="tnum">{v}</dd></div>)}</dl>
      <button className="btn btn-primary" onPointerDown={() => preloadFilm(film)} onClick={(e) => { e.stopPropagation(); onOpen(film, e); }}>Open film page</button>
    </div>
  );
}

// `split`: how the current sort divides up (Library's SECTIONS), for the letters under the posters; null when it doesn't.
export function Flow({ films, split, onOpen, reset }) {
  const root = useRef(null), stage = useRef(null), scroller = useRef(null), wash = useRef(null), back = useRef(null), engine = useRef(null);
  const [at, setAt] = useState(0);
  const [rested, setRested] = useState(null);
  const [turned, setTurned] = useState(false);
  useLayoutEffect(() => {
    engine.current = live = flowEngine({ root: root.current, stage: stage.current, scroller: scroller.current, wash, back }, { onAt: setAt, onRest: setRested, onFlip: setTurned });
    return () => { engine.current.stop(); live = null; };
  }, []);
  useLayoutEffect(() => { engine.current.setFilms(films); }, [films]);
  const fresh = useRef(true);
  useEffect(() => { if (fresh.current) fresh.current = false; else { lastKey = null; engine.current.rewind(); } }, [reset]);   // the untouched Library starts at its first film

  const film = films[Math.min(at, films.length - 1)], kind = flowColorOf(lookOf(useLookId()[0]));
  const color = useFilmColor(kind === "band" ? rested?.posterPath : null);
  const marks = [];
  if (split && films.length >= 20) films.forEach((f, i) => { const id = split.of(f); if (marks[marks.length - 1]?.id !== id) marks.push({ id, i }); });
  const here = marks.filter((m) => m.i <= at).pop();
  const scrub = (e) => {
    const b = e.currentTarget.getBoundingClientRect(), t = clamp((e.clientX - b.left) / b.width, 0, 0.9999) * marks.length, k = Math.floor(t);
    engine.current.goTo(Math.floor(mix(marks[k].i, marks[k + 1]?.i ?? films.length, t - k)));
  };
  const tap = (e) => {
    if (turned) return engine.current.turnOver(false);
    const i = engine.current.hit(e.clientX, e.clientY);
    if (i === at) engine.current.turnOver(true); else if (i >= 0) engine.current.goTo(i, true);
  };
  const onKey = useEvent((e) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (by) engine.current.step(by); else if (e.key === "Enter" || e.key === " ") engine.current.turnOver(!turned); else if (e.key === "Escape") engine.current.turnOver(false); else return;
    e.preventDefault();
  });
  return (
    <>
      <FilmWash film={rested || film} live={wash} />
      <div className={"flow" + (kind === "band" ? " band" : "")} ref={root} style={color ? { "--film-color": color } : undefined}>
        <div className="flow-stage" ref={stage} aria-hidden="true" />
        <div className="flow-scroller" ref={scroller} data-key={film.key} tabIndex={0} role="group" aria-label={`${film.name} (${film.year}), ${at + 1} of ${films.length}. Swipe for more, tap to turn over`}
          onPointerDown={() => preloadFilm(film)} onClick={tap} onKeyDown={onKey}><Track n={films.length} /></div>
        <div className="flow-words">
          <strong>{film.name}</strong>
          <span className="tnum">{[film.year, peopleLabel(film.directors)].filter(Boolean).join(" · ")}</span>
          <em>{stars(film.rating)}</em>
        </div>
        {marks.length > 1 && (
          <div className="flow-rail" aria-hidden="true" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); scrub(e); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e); }}>
            {marks.map((m) => <span key={m.i} className={m === here ? "on" : undefined}>{split.rail(m.id)}</span>)}
          </div>
        )}
        <button className={"to-top to-first" + (at > 2 && !turned ? " on" : "")} aria-label="Back to the first film" aria-hidden={at <= 2 || turned} tabIndex={at > 2 && !turned ? 0 : -1} onClick={rewindFlow}>
          <Icon d={I.back} size={15} sw={2.6} />First
        </button>
        {turned && <CaseBack film={film} innerRef={back} onClose={() => engine.current.turnOver(false)} onOpen={onOpen} />}
      </div>
    </>
  );
}
