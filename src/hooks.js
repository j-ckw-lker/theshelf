// Small React hooks shared across the app.
import { lazy, useEffect, useRef, useCallback } from "react";

// A callback whose identity never changes but always runs the latest code, so memoized tabs
// don't re-render just because the parent made a new function.
export function useEvent(fn) {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback((...args) => ref.current(...args), []);
}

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
      if (e.touches.length !== 1 || e.target.closest(".shelf-row, input, textarea, select, .scrim")) { mode = "off"; return; }
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; t0 = Date.now(); mode = null; dx = 0;
      if (!leaving) uEl = null;
      // Follow the rest of this touch on the element it started on. iOS keeps sending a touch's events
      // to that element even if it's swapped out of the page mid-swipe (a poster or banner finishing
      // loading), and a removed element's events never reach the page, so the page used to get
      // stranded half off screen. Listening on the target itself always hears the end of the swipe.
      follow(e.target);
    };
    const move = (e) => {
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

// A screen loaded on first use: React.lazy for a named export, plus preload() to fetch it ahead of time.
export function lazyScreen(load, name) {
  const Screen = lazy(() => load().then((m) => ({ default: m[name] })));
  Screen.preload = load;
  return Screen;
}
