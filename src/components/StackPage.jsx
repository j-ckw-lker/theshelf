// Full-screen pages that slide over the tabs (lists, film pages), and the class that animates them.
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useSwipeBack, reduceMotion } from "../hooks.js";
import { Icon, I } from "./Icon.jsx";
import { stillMount } from "./Sheet.jsx";

export const stackClass = (nav, below, still, extra = "") =>
  "film-page" + extra + (nav === "leaving" ? " leaving" : "") + (below ? " below" : "") + (still ? " still" : "");
// Whether a page has finished sliding in. Anything that lands on it before then makes the phone redraw the page mid-slide, a visible stutter,
// so what loads late is shown through useHeld: as it was when the page opened until then, then all of it in one go.
const Settled = createContext(true);
export const SettledProvider = Settled.Provider;
export function useSettled(ref, still) {
  const [settled, setSettled] = useState(() => stillMount);   // coming back with its tab: no slide, and full height at once for its scroll to be restored
  useEffect(() => {
    const el = ref.current, done = () => setSettled(true);
    const over = (e) => { if (e.target === el) done(); };
    el.addEventListener("animationend", over);
    const t = setTimeout(done, still || reduceMotion() ? 60 : 900);   // no slide to wait for, or one that never reported its end
    return () => { el.removeEventListener("animationend", over); clearTimeout(t); };
  }, []);
  return settled;
}
export function useHeld(value) {
  const settled = useContext(Settled), first = useRef(value);
  return settled ? value : first.current;
}
export const BackBar = ({ label, onBack }) => (
  <div className="list-bar">
    <button className="back" onClick={() => onBack()}><Icon d={I.back} size={20} sw={2.4} /><span>{label}</span></button>
  </div>
);
// A page pushed onto the stack with a back button and swipe-back: the You tab's rows open these.
export function StackPage({ nav = "in", below = false, label, backLabel, onBack, children }) {
  const ref = useRef(null);
  const [mountedBelow] = useState(below || stillMount);
  useSwipeBack(ref, onBack);
  return (
    <div className={stackClass(nav, below, mountedBelow, " list-page")} ref={ref} role="dialog" aria-label={label} aria-hidden={below || undefined}>
      <div className="film-inner">
        <BackBar label={backLabel} onBack={onBack} />
        {children}
      </div>
    </div>
  );
}
