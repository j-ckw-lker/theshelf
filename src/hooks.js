// Small React hooks shared across the app.
import { lazy, useEffect, useRef, useState, useCallback, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

export const reduceMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// A laptop-sized window gets the wide layout (theme/wide.css has the same number, and so does index.html). No phone is this wide, even on its side.
const wideMQ = typeof window !== "undefined" ? window.matchMedia?.("(min-width: 1000px)") : null;
export const isWide = () => !!wideMQ?.matches;
const onWide = (fn) => { wideMQ?.addEventListener?.("change", fn); return () => wideMQ?.removeEventListener?.("change", fn); };
export const useWide = () => useSyncExternalStore(onWide, isWide);

// A callback whose identity never changes but always runs the latest code, so memoized tabs
// don't re-render just because the parent made a new function.
export function useEvent(fn) {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback((...args) => ref.current(...args), []);
}

// A text field that saves itself: spread the result on an input or textarea. Until you type it shows the live value; what you
// type is saved after a pause, on leaving the field, and when the page goes away with the keyboard still up (no blur then).
export function useDraft(value, onSave) {
  const [draft, setDraft] = useState(null);
  const unsaved = useRef(null), timer = useRef(null);
  const save = useEvent(() => {
    clearTimeout(timer.current);
    const t = unsaved.current; unsaved.current = null;
    if (t != null && t !== value) onSave(t);
  });
  useEffect(() => save, []);
  return {
    value: draft ?? value,
    onChange: (e) => { unsaved.current = e.target.value; setDraft(e.target.value); clearTimeout(timer.current); timer.current = setTimeout(save, 800); },
    onBlur: () => { save(); setDraft(null); },
  };
}

// A form that survives being closed by accident: reopening it brings back what you'd entered. `id` names the form, and `base` is what it was
// opened over: once that has changed, the old entry is dropped. Call `forget` when it's saved or cancelled on purpose. In memory only.
const unfinished = new Map();
export function useUnfinished(id, base, blank) {
  const [start] = useState(() => { const k = unfinished.get(id); return k?.base === base ? k : { base, blank: blank() }; });
  const [value, setValue] = useState(start.value ?? start.blank);
  const [resumed, setResumed] = useState(!!start.value);
  useEffect(() => {
    if (JSON.stringify(value) === JSON.stringify(start.blank)) unfinished.delete(id);
    else unfinished.set(id, { ...start, value });
  }, [value]);
  const forget = () => unfinished.delete(id);
  return { value, setValue, forget, resumed, startOver: () => { setValue(start.blank); setResumed(false); } };
}

// Is the finger on a row that scrolls sideways (inside `page`)? Then a sideways swipe is the row's, all the way to its ends.
const inSideScroller = (node, page) => {
  for (let n = node; n && n !== page; n = n.parentElement) if (n.scrollWidth > n.clientWidth && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true;
  return false;
};
// Swipe-back for anything pushed on the navigation stack (film pages, people, labels, shelves).
export function useSwipeBack(ref, onBack) {
  // Swipe right anywhere on the page to go back, like iOS. The listeners are attached once and read
  // the latest onBack through a ref: re-attaching them on every render (a photo loading, a sync check)
  // could drop a swipe midway and leave the page stuck half off screen.
  const onBackRef = useRef(onBack); onBackRef.current = onBack;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let sx = 0, sy = 0, t0 = 0, mode = null, dx = 0, leaving = false, uEl = null;
    // The screen underneath (previous film page, or the tabs) slides back in step with your finger.
    const under = () => {
      const prev = el.previousElementSibling;
      return prev && prev.classList.contains("film-page") ? prev : document.querySelector(".under");
    };
    const set = (x, animate, done) => {
      const w = el.clientWidth || window.innerWidth;
      const t = animate ? "0.3s cubic-bezier(.2,.9,.3,1)" : "0s";
      el.style.transition = `transform ${t}`;
      el.style.transform = x ? `translateX(${x}px)` : "";
      // Remember what was underneath when the swipe began: once this page is gone it has no sibling to ask.
      const u = uEl || (uEl = under());
      if (!u) return;
      const dim = u.classList.contains("under") ? document.querySelector(".nav-dim") : null;
      const parts = [u, dim].filter(Boolean);
      if (done === "reset" || (x === 0 && !done)) {
        parts.forEach((p) => { p.style.transition = done === "reset" ? "" : `transform ${t}, filter ${t}, opacity ${t}`; p.style.transform = ""; p.style.filter = ""; p.style.opacity = ""; p.style.visibility = ""; });
        if (done === "reset") uEl = null;
        else setTimeout(() => parts.forEach((p) => { p.style.transition = ""; }), 320);
        return;
      }
      const k = Math.min(1, x / w);
      parts.forEach((p) => { p.style.transition = `transform ${t}, filter ${t}, opacity ${t}`; });
      u.style.transform = `translateX(${-28 * (1 - k)}%)`;
      u.style.visibility = "visible";
      if (dim) dim.style.opacity = String(1 - k);
      else u.style.filter = `brightness(${0.7 + 0.3 * k})`;
    };
    let tgt = null;
    const follow = (t) => {
      unfollow();
      tgt = t;
      tgt.addEventListener("touchmove", move, { passive: false });
      tgt.addEventListener("touchend", end);
      tgt.addEventListener("touchcancel", end);
    };
    const unfollow = () => {
      if (!tgt) return;
      tgt.removeEventListener("touchmove", move);
      tgt.removeEventListener("touchend", end);
      tgt.removeEventListener("touchcancel", end);
      tgt = null;
    };
    // Belt and braces: if a page is ever left parked to the side, the next touch anywhere puts it back.
    const rescue = (e) => {
      if (e.touches.length !== 1 || leaving || !el.style.transform) return;
      unfollow(); mode = null; set(0, true); // a new first finger means any earlier swipe is long over
    };
    const start = (e) => {
      if (e.touches.length !== 1 || e.target.closest("input, textarea, select, .scrim") || inSideScroller(e.target, el)) { mode = "off"; return; }
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; t0 = Date.now(); mode = null; dx = 0;
      if (!leaving) uEl = null;
      // Follow the rest of this touch on the element it started on. iOS keeps sending a touch's events
      // to that element even if it's swapped out of the page mid-swipe (a poster or banner finishing
      // loading), and a removed element's events never reach the page, so the page used to get
      // stranded half off screen. Listening on the target itself always hears the end of the swipe.
      follow(e.target);
    };
    const move = (e) => {
      if (mode == null && tgt.closest(".reordering")) mode = "off";   // the finger is carrying a film up or down a list
      if (mode === "off" || mode === "v") return;
      const x = e.touches[0].clientX - sx, y = e.touches[0].clientY - sy;
      if (mode == null) {
        if (Math.abs(x) < 10 && Math.abs(y) < 10) return;
        mode = x > 0 && Math.abs(x) > Math.abs(y) * 1.4 ? "h" : "v";
        if (mode === "v") return;
      }
      dx = Math.max(0, x);
      if (e.cancelable) e.preventDefault();
      set(dx, false);
    };
    const end = () => {
      unfollow();
      if (mode !== "h") {
        mode = null;
        if (!leaving && el.style.transform) set(0, true); // never leave the page parked off to the side
        return;
      }
      mode = null;
      const w = el.clientWidth || window.innerWidth;
      const fast = dx / Math.max(1, Date.now() - t0) > 0.5 && dx > 40;
      if (dx > w * 0.33 || fast) {
        leaving = true;
        set(w, true, "finish");
        setTimeout(() => { el.style.transition = "none"; onBackRef.current({ swiped: true }); setTimeout(() => set(0, false, "reset"), 30); }, 260);
      } else set(0, true);
    };
    el.addEventListener("touchstart", start, { passive: true });
    document.addEventListener("touchstart", rescue, { passive: true, capture: true });
    return () => {
      unfollow();
      el.removeEventListener("touchstart", start);
      document.removeEventListener("touchstart", rescue, { capture: true });
    };
  }, []);
}
// Hold a finger on anything with a data-key (a film's poster) to open its menu. Cancels if you move,
// and swallows the tap that would otherwise follow. Right-click does the same on a computer.
export function useLongPress(onPress, attr = "key") { // fires with the held element's data-<attr> (default data-key: films)
  const cb = useEvent(onPress);
  useEffect(() => {
    let timer = null, start = null, fired = false;
    const cancel = () => { clearTimeout(timer); timer = null; };
    const target = (e) => { const t = e.target.closest?.(`[data-${attr}]`); return t && !t.closest(".press-scrim, [data-reorder]") ? t : null; };
    const onStart = (e) => {
      fired = false;
      const t = target(e);
      if (!t || e.touches.length > 1) return;
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      cancel();
      timer = setTimeout(() => { timer = null; fired = true; cb(t.dataset[attr]); }, 460);
    };
    const onMove = (e) => {
      if (!timer) return;
      const p = e.touches[0];
      if (Math.hypot(p.clientX - start.x, p.clientY - start.y) > 9) cancel();
    };
    const onEnd = (e) => { cancel(); if (fired && e.cancelable) e.preventDefault(); };
    const onClick = (e) => { if (fired) { fired = false; e.preventDefault(); e.stopPropagation(); } };
    const onCtx = (e) => { const t = target(e); if (!t) return; e.preventDefault(); cancel(); if (!fired) cb(t.dataset[attr]); };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: true });
    document.addEventListener("touchend", onEnd, { passive: false });
    document.addEventListener("touchcancel", cancel);
    document.addEventListener("scroll", cancel, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("contextmenu", onCtx);
    return () => {
      cancel();
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", cancel);
      document.removeEventListener("scroll", cancel, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("contextmenu", onCtx);
    };
  }, []);
}

// Press and hold an item to lift it, slide it along, let go to drop it there. Works along a row that scrolls itself (On deck
// tiles, pinned chips) or, with `vertical`, down a list on a page that scrolls (the On deck page) or on a tab, where the window
// does (Home's pinned shelves; the list's scroll-margin says what covers the window's top and foot). Items can differ in size; a
// neighbour gives way once the lifted item's leading edge passes its middle. It scrolls when the finger nears an edge. Let go
// without moving and `onHold(key)` runs instead (chips: unpin; On deck page: the film's menu), as does a right-click on a
// computer. A mouse needs no hold: it drags as soon as it moves. The row needs data-reorder so the global long-press menu leaves it alone
// (unless `skip` covers everything that has one). Its .reordering class may shrink the items: the lifted one stays under the finger.
export function useDragReorder(row, { item, skip, keys, onReorder, onHold, vertical = false }) {
  const live = useRef(); live.current = { keys, onReorder, onHold };
  useEffect(() => {
    if (!row) return;
    let timer = null, start = null, drag = null, raf = 0;
    // Everything below is along one axis: `start` and `end` are left/right, or top/bottom when vertical.
    const page = vertical && row.closest(".film-page"), scroller = vertical ? page || document.scrollingElement : row;
    const scrollKey = vertical ? "scrollTop" : "scrollLeft", move = vertical ? "translateY" : "translateX";
    const at = (p) => (vertical ? p.y : p.x);
    const span = (el) => { const r = el.getBoundingClientRect(); return vertical ? { start: r.top, end: r.bottom } : { start: r.left, end: r.right }; };
    const view = () => {   // the part of the scroller you can see
      if (!vertical) return span(row);
      if (page) return { start: page.querySelector(".list-bar").getBoundingClientRect().bottom, end: span(page).end };   // the back bar covers its top
      const s = getComputedStyle(row);
      return { start: parseFloat(s.scrollMarginTop), end: window.innerHeight - parseFloat(s.scrollMarginBottom) };
    };
    const reordering = (el, on) => {   // `el` keeps its place on screen if this changes the items' sizes
      const was = span(el).start;
      row.classList.toggle("reordering", on);
      const by = span(el).start - was;
      if (by) scroller[scrollKey] += by;
    };
    const place = () => {
      const { el, ts, from, box, x, x0, scroll0 } = drag;
      // Stay between the first and last item: a lifted item past the end widens the row, and auto-scroll would chase it forever.
      const min = box[0].start - box[from].start, max = box.at(-1).end - box[from].end;
      const dx = Math.min(max, Math.max(min, x - x0 + scroller[scrollKey] - scroll0));
      const gap = ts.length > 1 ? box[1].start - box[0].end : 0, shift = box[from].end - box[from].start + gap;
      const mid = (i) => (box[i].start + box[i].end) / 2;
      let to = from;
      for (let i = from + 1; i < ts.length && box[from].end + dx > mid(i); i++) to = i;
      for (let i = from - 1; i >= 0 && box[from].start + dx < mid(i); i--) to = i;
      drag.to = to;
      drag.atEnd = dx === max ? 1 : dx === min ? -1 : 0;
      if (Math.abs(x - x0) > 9) drag.moved = true;
      ts.forEach((t, i) => {
        t.style.transform = t === el ? `${move}(${dx}px)` : from < i && i <= to ? `${move}(${-shift}px)` : to <= i && i < from ? `${move}(${shift}px)` : "";
      });
    };
    const edge = (now) => {   // auto-scroll while the finger rests near an end it has moved toward (not just picked up there)
      if (!drag) return;
      // The speed is per 60th of a second, however often the screen redraws (Low Power Mode halves it on iPhone). Whole pixels only: Safari drops the rest,
      // so `scroll` carries it over.
      const ticks = Math.min(4, (now - (drag.frame ?? now)) / (1000 / 60)); drag.frame = now;
      const r = view(), zone = 44, { x, x0, el, atEnd } = drag;
      const v = x < x0 && x < r.start + zone ? -(r.start + zone - x) / 4 : x > x0 && x > r.end - zone ? (x - r.end + zone) / 4 : 0;
      // A page goes on past its list: once the item is in the first or last slot and in view, there's nothing left to scroll to.
      const there = vertical && v && Math.sign(v) === atEnd && (v > 0 ? span(el).end <= r.end : span(el).start >= r.start);
      if (v && !there) { drag.scroll += v * ticks; scroller[scrollKey] += Math.trunc(drag.scroll); drag.scroll %= 1; place(); }
      raf = requestAnimationFrame(edge);
    };
    const lift = (el) => {
      reordering(el, true);
      const ts = [...row.querySelectorAll(item)];
      const box = ts.map((t) => (vertical ? { start: t.offsetTop, end: t.offsetTop + t.offsetHeight } : { start: t.offsetLeft, end: t.offsetLeft + t.offsetWidth }));
      drag = { el, ts, box, from: ts.indexOf(el), to: ts.indexOf(el), x: at(start), x0: at(start), scroll0: scroller[scrollKey], moved: false, atEnd: 0, scroll: 0 };
      el.classList.add("lifted");
      navigator.vibrate?.(8);
      raf = requestAnimationFrame(edge);
    };
    const drop = () => {
      cancelAnimationFrame(raf);
      const { ts, from, to, el, moved } = drag;
      drag = null;
      const { keys, onReorder, onHold } = live.current;
      const order = [...keys];
      if (to !== from) order.splice(to, 0, order.splice(from, 1)[0]);
      // Commit the new order and clear the offsets in the same frame, so nothing jumps back for a beat.
      if (to !== from) flushSync(() => onReorder(order));
      ts.forEach((t) => { t.style.transition = "none"; t.style.transform = ""; });
      el.classList.remove("lifted"); reordering(el, false);
      requestAnimationFrame(() => ts.forEach((t) => { t.style.transition = ""; }));
      if (!moved && onHold) onHold(keys[from]);
    };
    const onStart = (e) => {
      const el = e.target.closest(item);
      if (!el || !row.contains(el) || (skip && e.target.closest(skip)) || e.touches.length > 1) return;
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      clearTimeout(timer);
      timer = setTimeout(() => { timer = null; lift(el); }, 420);
    };
    const onMove = (e) => {
      const p = e.touches[0];
      if (drag) { e.preventDefault(); drag.x = at({ x: p.clientX, y: p.clientY }); place(); return; }
      if (timer && Math.hypot(p.clientX - start.x, p.clientY - start.y) > 9) { clearTimeout(timer); timer = null; }
    };
    const onEnd = (e) => {
      clearTimeout(timer); timer = start = null;
      if (!drag) return;
      if (e.cancelable) e.preventDefault();   // no tap (film page, chip toggle) from the drop
      drop();
    };
    const onCancel = () => { clearTimeout(timer); timer = start = null; if (drag) { drag.moved = true; drop(); } };   // never a hold
    // With a mouse: press, slide, let go. The click that follows a drag isn't one.
    const onDown = (e) => {
      const el = e.button === 0 && e.target.closest(item);
      if (!el || (skip && e.target.closest(skip))) return;
      start = { x: e.clientX, y: e.clientY, el };
      window.addEventListener("mousemove", onSlide); window.addEventListener("mouseup", onUp);
    };
    const onSlide = (e) => {
      if (!start) return;
      if (!drag) { if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return; lift(start.el); drag.moved = true; }
      drag.x = at({ x: e.clientX, y: e.clientY }); place();
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onSlide); window.removeEventListener("mouseup", onUp);
      start = null;
      if (!drag) return;
      const eat = (e) => { e.preventDefault(); e.stopPropagation(); };
      window.addEventListener("click", eat, { capture: true, once: true }); setTimeout(() => window.removeEventListener("click", eat, true));
      drop();
    };
    const noGhost = (e) => e.preventDefault();   // the browser's own picture dragging
    row.addEventListener("mousedown", onDown); row.addEventListener("dragstart", noGhost);
    const opts = { passive: false };
    row.addEventListener("touchstart", onStart, { passive: true });
    row.addEventListener("touchmove", onMove, opts);
    row.addEventListener("touchend", onEnd, opts);
    row.addEventListener("touchcancel", onCancel);
    const onCtx = (e) => {
      e.preventDefault();   // no iOS callout under the held finger
      const el = !start && e.target.closest(item);   // a right-click, not a touch
      if (el && !(skip && e.target.closest(skip))) live.current.onHold?.(live.current.keys[[...row.querySelectorAll(item)].indexOf(el)]);
    };
    row.addEventListener("contextmenu", onCtx);
    return () => {
      clearTimeout(timer); cancelAnimationFrame(raf);
      row.removeEventListener("mousedown", onDown); row.removeEventListener("dragstart", noGhost);
      window.removeEventListener("mousemove", onSlide); window.removeEventListener("mouseup", onUp);
      row.removeEventListener("touchstart", onStart);
      row.removeEventListener("touchmove", onMove, opts);
      row.removeEventListener("touchend", onEnd, opts);
      row.removeEventListener("touchcancel", onCancel);
      row.removeEventListener("contextmenu", onCtx);
    };
  }, [row, item, skip, vertical]);
}

// A screen loaded on first use: React.lazy for a named export, plus preload() to fetch it ahead of time.
export function lazyScreen(load, name) {
  const Screen = lazy(() => load().then((m) => ({ default: m[name] })));
  Screen.preload = load;
  return Screen;
}
