// Full-screen pages that slide over the tabs (lists, film pages), and the class that animates them.
import { useState, useRef } from "react";
import { useSwipeBack } from "../hooks.js";
import { Icon, I } from "./Icon.jsx";
import { stillMount } from "./Sheet.jsx";

export const stackClass = (nav, below, still, extra = "") =>
  "film-page" + extra + (nav === "leaving" ? " leaving" : "") + (below ? " below" : "") + (still ? " still" : "");
// A page pushed onto the stack with a back button and swipe-back: the You tab's rows open these.
export function StackPage({ nav = "in", below = false, label, backLabel, onBack, children }) {
  const ref = useRef(null);
  const [mountedBelow] = useState(below || stillMount);
  useSwipeBack(ref, onBack);
  return (
    <div className={stackClass(nav, below, mountedBelow, " list-page")} ref={ref} role="dialog" aria-label={label} aria-hidden={below || undefined}>
      <div className="film-inner">
        <div className="list-bar">
          <button className="back" onClick={() => onBack()}><Icon d={I.back} size={20} sw={2.4} /><span>{backLabel}</span></button>
        </div>
        {children}
      </div>
    </div>
  );
}
