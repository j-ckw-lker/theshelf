// Motion: reduced-motion check, view transitions, and the Library reflow animation.
import { flushSync } from "react-dom";
import { hashStr } from "../lib.js";

// ─── MOTION ─────────────────────────────────────────────────────────────
// Screen changes run through the View Transitions API where the browser has it (iOS 18+):
// the poster you tapped flies into the film page and back, tabs crossfade, the tab bar stays put.
// Older browsers and Reduce Motion just get the instant change (plus the CSS push on film pages).
export const reduceMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
// Where view transitions run, they own the film-page entrance; the CSS slide-in is only a fallback.
// (Toggling it per transition replayed the slide-in the moment a transition ended: a visible jitter.)
if (typeof document !== "undefined" && document.startViewTransition && !reduceMotion()) document.documentElement.dataset.vtOn = "";
// Native-feeling navigation: tab switches, See all and filter changes are instant, the way iOS
// apps behave. Film pages animate with the push below instead. Add a kind here to animate it again.
export const ANIMATED_KINDS = new Set();
export function transition(kind, update, after) {
  if (!ANIMATED_KINDS.has(kind) || !document.startViewTransition || reduceMotion()) { update(); after?.(); return; }
  const root = document.documentElement;
  root.dataset.vt = kind;
  let t;
  try {
    t = document.startViewTransition(() => { flushSync(update); after?.(); });
  } catch { delete root.dataset.vt; update(); return; }
  t.finished.finally(() => { if (root.dataset.vt === kind) delete root.dataset.vt; });
  return t;
}
export const posterFor = (key) => {
  const el = document.querySelector(`main:not([hidden]) [data-key="${CSS.escape(key)}"] .poster`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < window.innerHeight && r.width > 0 ? el : null;
};
// Change the Library's contents while keeping track of the posters on screen: each one glides to
// its new spot (or fades if it's no longer in view), and newly revealed posters fade in.
export const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.right > 0 && r.left < window.innerWidth && r.bottom > 0 && r.top < window.innerHeight; };
export function reflow(update) {
  const named = [];
  const name = (el, n) => { if (el) { el.style.viewTransitionName = n; named.push(el); } };
  const clear = () => named.splice(0).forEach((el) => { el.style.viewTransitionName = ""; });
  const find = (k) => document.querySelector(`main:not([hidden]) [data-key="${CSS.escape(k)}"] .poster`);
  const keys = [...document.querySelectorAll("main:not([hidden]) [data-key]")].filter(onScreen).slice(0, 60).map((b) => b.dataset.key);
  // Anchor on the top-most film you could see: after the change, scroll so it sits exactly where it was.
  const anchorKey = keys.find((k) => find(k)?.getBoundingClientRect().top >= 0) || keys[0];
  const anchorTop = anchorKey ? find(anchorKey).getBoundingClientRect().top : 0;
  keys.forEach((k) => name(find(k), "r" + hashStr(k)));
  const t = transition("reflow", () => { clear(); update(); }, () => {
    const el = anchorKey && find(anchorKey);
    if (el) window.scrollBy(0, el.getBoundingClientRect().top - anchorTop);
    keys.forEach((k) => name(posterFor(k), "r" + hashStr(k)));
  });
  if (t) t.finished.finally(clear); else clear();
}
