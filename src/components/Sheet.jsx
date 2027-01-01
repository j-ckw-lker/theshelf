// Bottom sheets and the body scroll lock they share with full-screen pages.
import { useState, useEffect, useRef, useCallback, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { reduceMotion } from "../hooks.js";

export function Sheet({ title, onClose, left, right, tall, children, foot, sub }) {
  const sheetRef = useRef(null);
  const scrimRef = useRef(null);
  const opener = useRef(document.activeElement);   // read before an autofocused field inside takes it
  const [leaving, setLeaving] = useState(false);
  // Close with a slide down instead of vanishing.
  const close = useCallback(() => {
    if (reduceMotion()) return onClose();
    setLeaving(true);
    setTimeout(onClose, 270);
  }, [onClose]);
  // Keys belong to the sheet on top: Escape closes it, and Tab goes round its own controls, never the page behind.
  useEffect(() => {
    const onKey = (e) => {
      if ([...document.querySelectorAll(".scrim")].pop() !== scrimRef.current) return;
      if (e.key === "Escape") return close();
      if (e.key !== "Tab") return;
      const all = [...sheetRef.current.querySelectorAll("button, a[href], input, select, textarea, [tabindex='0']")].filter((x) => !x.disabled && x.offsetParent);
      const edge = e.shiftKey ? all[0] : all[all.length - 1], at = document.activeElement;
      if (at !== edge && at !== sheetRef.current && sheetRef.current.contains(at)) return;
      if (at === sheetRef.current && !e.shiftKey) return;
      e.preventDefault();
      (e.shiftKey ? all[all.length - 1] : all[0])?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);
  // Opening moves focus in, so a screen reader starts here, and closing puts it back (never into a text field: that would raise the keyboard).
  useEffect(() => {
    const sheet = sheetRef.current, from = opener.current;
    if (!sheet.contains(document.activeElement)) sheet.focus({ preventScroll: true });
    return () => { if (from?.isConnected && !from.matches("input, textarea") && document.activeElement === document.body) from.focus({ preventScroll: true }); };
  }, []);
  const onCloseRef = useRef(onClose); onCloseRef.current = onClose;
  // Drag down to dismiss, from the header only (grabber and title bar). The body just scrolls,
  // so scrolling back up through a form can never close the sheet by accident. The sheet trails
  // your finger with some resistance and needs a real pull (or a hard flick) to let go.
  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    let y0 = 0, t0 = 0, dy = 0, raw = 0, mode = null;
    const start = (e) => {
      if (e.touches.length !== 1 || !e.target.closest(".sheet-head") || e.target.closest("button, input, .fjump")) { mode = "off"; return; }
      y0 = e.touches[0].clientY; t0 = Date.now(); dy = 0; raw = 0; mode = null;
    };
    const move = (e) => {
      if (mode === "off") return;
      const d = e.touches[0].clientY - y0;
      if (mode == null) { if (Math.abs(d) < 8) return; mode = d > 0 ? "drag" : "off"; if (mode === "off") return; }
      raw = Math.max(0, d);
      dy = raw * 0.75; // a little weight
      if (e.cancelable) e.preventDefault();
      el.style.transition = "none";
      el.style.transform = `translateY(${dy}px)`;
    };
    const end = () => {
      if (mode !== "drag") { mode = null; if (el.style.transform && !el.parentElement.classList.contains("leaving")) { el.style.transition = "transform 0.3s cubic-bezier(.2,.9,.3,1)"; el.style.transform = ""; } return; }
      mode = null;
      const fast = raw / Math.max(1, Date.now() - t0) > 1 && raw > 90;
      el.style.transition = "transform 0.3s cubic-bezier(.2,.9,.3,1)";
      if (raw > Math.max(170, el.offsetHeight * 0.33) || fast) {
        el.style.transform = "translateY(100%)";
        el.parentElement.classList.add("leaving");
        setTimeout(() => onCloseRef.current(), 260);
      } else el.style.transform = "";
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
    };
  }, []);
  // iOS hands a scroll to the whole screen whenever the sheet's list can't scroll any further that way
  // (already at the top, or too short to scroll at all), and the whole sheet slides down with your finger,
  // worst with the keyboard up. So inside a sheet, a vertical drag only ever scrolls the sheet's list: at
  // its ends, or anywhere outside it, the drag is swallowed. Sideways drags (chip rows) pass through.
  useEffect(() => {
    const scrim = scrimRef.current;
    if (!scrim) return;
    let x = 0, y = 0, body = null, axis = null;
    const ts = (e) => {
      if (e.touches.length !== 1) return;
      x = e.touches[0].clientX; y = e.touches[0].clientY; axis = null;
      body = e.target.closest(".sheet-body");
    };
    const tm = (e) => {
      if (!e.cancelable || e.touches.length !== 1) return;
      const nx = e.touches[0].clientX, ny = e.touches[0].clientY;
      const dx = nx - x, dy = ny - y;
      if (axis == null && Math.abs(dx) + Math.abs(dy) > 4) axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      x = nx; y = ny;
      if (axis !== "y") return;
      if (e.target.closest(".sheet-head")) return; // the header's own drag-to-dismiss handles itself
      const ta = e.target.closest("textarea");
      if (ta && ta.scrollHeight > ta.clientHeight) return;
      if (!body) { e.preventDefault(); return; }
      const atTop = body.scrollTop <= 0;
      const atEnd = body.scrollTop + body.clientHeight >= body.scrollHeight - 1;
      if ((dy > 0 && atTop) || (dy < 0 && atEnd)) e.preventDefault();
    };
    scrim.addEventListener("touchstart", ts, { passive: true });
    scrim.addEventListener("touchmove", tm, { passive: false });
    return () => { scrim.removeEventListener("touchstart", ts); scrim.removeEventListener("touchmove", tm); };
  }, []);
  // When the keyboard is up, iOS shrinks only the *visible* part of the screen and shoves the page up to
  // make room, which pushed the sheet's header off the top. Pin the sheet's backdrop to exactly the
  // visible area above the keyboard instead, so the whole sheet fits and nothing needs to move.
  useEffect(() => {
    const vv = window.visualViewport, scrim = scrimRef.current;
    if (!vv || !scrim) return;
    const fit = () => {
      const full = document.documentElement.clientHeight || window.innerHeight;
      const kb = full - vv.height > 80;
      scrim.classList.toggle("kb", kb);
      if (kb) {
        scrim.style.top = vv.offsetTop + "px";
        scrim.style.height = vv.height + "px";
        scrim.style.bottom = "auto";
        scrim.style.setProperty("--vvh", vv.height + "px");
      } else {
        scrim.style.top = scrim.style.height = scrim.style.bottom = "";
        scrim.style.removeProperty("--vvh");
      }
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); };
  }, []);
  // Rendered at the top of the page, so a sheet opened from inside a film page still covers the tab bar.
  return createPortal(
    <div ref={scrimRef} className={"scrim" + (leaving ? " leaving" : "")} onClick={close}>
      <div ref={sheetRef} className={"sheet" + (tall ? " tall" : "") + (leaving ? " leaving" : "")} role="dialog" tabIndex={-1} aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div className="grabber" />
          <div className="sheet-bar">
            <span>{left}</span>
            <h2>{title}</h2>
            <span style={{ justifySelf: "end" }}>{right || <button className="right" onClick={close}>Done</button>}</span>
          </div>
          {sub}
        </div>
        <div className="sheet-body">{children}</div>
        {foot && <div className="sheet-foot">{foot}</div>}
      </div>
    </div>,
    document.body
  );
}
// Freeze the page behind overlays, and remember exactly where you were so closing the overlay
// puts you back (iOS can lose the position on its own). Counted, so a sheet over a film page
// doesn't unlock the page underneath. No position:fixed on body: in the home-screen app that
// shifts fixed elements and leaves a gap under the tab bar.
let locks = 0;
export let lockedY = 0;
// Leaving for somewhere else (another tab) — land at the top instead of the old spot.
export const forgetScroll = () => { lockedY = 0; };
// True while a tab is restoring its remembered pages: they appear in place instead of sliding in.
export let stillMount = false;
export const setStillMount = (v) => { stillMount = v; };
export const setLockedY = (y) => { if (locks > 0) lockedY = y; };
export const useBodyLock = (on) => useLayoutEffect(() => {
  if (!on) return;
  // The iOS keyboard can nudge the page while a field is focused; put it back when the field closes.
  const settle = () => setTimeout(() => { if (locks > 0 && Math.abs(window.scrollY - lockedY) > 1) window.scrollTo(0, lockedY); }, 60);
  document.addEventListener("focusout", settle);
  if (locks++ === 0) {
    lockedY = window.scrollY;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
  }
  return () => {
    document.removeEventListener("focusout", settle);
    if (--locks === 0) {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      window.scrollTo(0, lockedY);
    }
  };
}, [on]);
