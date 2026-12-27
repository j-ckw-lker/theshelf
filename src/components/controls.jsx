// Small shared controls: switches, picker rows, segmented rows, stars, bars, toast, press menu, back-to-top.
import { useState, useEffect } from "react";
import { Icon, I } from "./Icon.jsx";
import { createPortal } from "react-dom";
import { Poster } from "./Poster.jsx";
import { fmtDate } from "../lib.js";

// Floating "back to top" once you're a couple of screens down.
export function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > window.innerHeight * 1.5);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <button className={"to-top" + (show ? " on" : "")} aria-label="Back to top" aria-hidden={!show} tabIndex={show ? 0 : -1}
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
      <Icon d={I.up} size={15} sw={2.6} />Top
    </button>
  );
}
// iOS-style switch and value pickers for Preferences.
export const Switch = ({ on, onChange, label }) => (
  <button className="pref-cell" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
    <span className="grow">{label}</span><span className={"switch" + (on ? " on" : "")}><i /></span>
  </button>
);
export const PickRow = ({ label, value, options, onChange }) => (
  <label className="pref-cell">
    <span className="grow">{label}</span>
    <span className="pref-val">{options.find((o) => String(o[0]) === String(value))?.[1]}<Icon d={I.down} size={12} sw={2.6} /></span>
    <select value={value} onChange={(e) => onChange(typeof options[0][0] === "number" ? +e.target.value : e.target.value)} aria-label={label}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </label>
);
export const SegRow = ({ label, value, options, onChange }) => (
  <div className="pref-cell">
    <span className="grow">{label}</span>
    <div className="seg pref-seg" role="group" aria-label={label}>
      {options.map(([v, l]) => <button key={v} className={value === v ? "on" : ""} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  </div>
);
// The year on a page's title line, tapped to change it.
export const YearPick = ({ value, years, onChange }) => (
  <label className="chip chip-x diary-year">
    {value}<Icon d={I.down} size={11} sw={2.8} />
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Year">
      {years.map((y) => <option key={y} value={y}>{y}</option>)}
    </select>
  </label>
);
// The section links under a filter sheet's title. sections: [[element id, name, how many are picked in it], …].
export const JumpNav = ({ sections }) => (
  <nav className="fjump" aria-label="Jump to a section">
    {sections.map(([id, name, n]) => (
      <button key={id} className={n ? "on" : ""} onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
        {name.split(" ")[0]}{n > 0 && <span className="tnum"> {n}</span>}
      </button>
    ))}
  </nav>
);
// A list row you can tap.
export const RowButton = ({ style, ...rest }) => <button className="list-row" style={{ width: "100%", textAlign: "left", ...style }} {...rest} />;
// A date box; empty, it says "Pick a date". The picker's Clear sends "".
export const DateField = ({ value, onChange, className = "", ...input }) => (
  <div className={"field date-field " + (value ? "" : "empty ") + className}>
    {value ? fmtDate(value) : "Pick a date"}
    <input type="date" value={value || ""} onChange={(e) => onChange(e.target.value)} {...input} />
  </div>
);
// Half-star rating: each star is two tap targets (left half, right half).
export function StarPicker({ value, onChange }) {
  const star = <path d="M12 2.8l2.75 5.9 6.45.75-4.78 4.4 1.3 6.37L12 17.02 6.28 20.2l1.3-6.37L2.8 9.45l6.45-.75Z" />;
  return (
    <div className="stars-pick" role="group" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = value == null ? 0 : Math.max(0, Math.min(1, value - (n - 1)));
        return (
          <span key={n} className="star-cell">
            <svg viewBox="0 0 24 24" className="star-bg" aria-hidden="true">{star}</svg>
            <svg viewBox="0 0 24 24" className="star-fg" aria-hidden="true" style={{ clipPath: `inset(0 ${100 - fill * 100}% 0 0)` }}>{star}</svg>
            {[n - 0.5, n].map((v, i) => (
              <button key={v} className={"star-hit " + (i ? "r" : "l")} aria-label={`${v} stars`} aria-pressed={value === v}
                onClick={() => onChange(value === v ? null : v)} />
            ))}
          </span>
        );
      })}
    </div>
  );
}
export function Bars({ data, height, sel, setSel, label }) {
  const max = Math.max(...data.map((d) => d.n), 1);
  return (
    <>
      <div className="bars" role="group" aria-label={label} style={{ height }}>
        {data.map((d, i) => (
          <button key={d.label} className={i === sel ? "on" : ""} onClick={() => setSel(i)} aria-label={`${d.label}: ${d.n} films`} aria-pressed={i === sel}>
            <i style={{ height: (d.n / max) * 100 + "%" }} />
          </button>
        ))}
      </div>
      <div className="bar-labels">{data.map((d) => <span key={d.label}>{d.short}</span>)}</div>
    </>
  );
}
// Long-press any poster: the film lifts out with a short menu, like iOS.
export function PressMenu({ f, inDeck, onDeck, onLog, onDouble, onBlock, onOpen, onClose }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const item = (label, icon, fn, cls = "") => (
    <button role="menuitem" className={"press-item " + cls} onClick={() => { onClose(); fn(); }}>{label}<Icon d={icon} size={18} sw={2.2} /></button>
  );
  return createPortal(
    <div className="press-scrim" onClick={onClose}>
      <div className="press-box" onClick={(e) => e.stopPropagation()}>
        <div className="press-poster"><Poster path={f.posterPath} title={f.name} size="w342" /></div>
        <div className="press-menu" role="menu" aria-label={f.name}>
          {item(inDeck ? "Remove from On deck" : "Add to On deck", inDeck ? I.close : I.plus, onDeck, "lead")}
          {item("Log a watch", I.calendar, onLog)}
          {item("Double it up", I.doubles, onDouble)}
          {item(f.offShelves ? "Unblock from shelves" : "Block from shelves", f.offShelves ? I.eye : I.block, onBlock)}
          {item("Open", I.chev, onOpen)}
        </div>
      </div>
    </div>,
    document.body,
  );
}
export function Toast({ toast, onAction }) {
  if (!toast) return null;
  return (
    <div className="toast" role="status" key={toast.id}>
      <span className="grow">{toast.text}</span>
      {toast.action && <button className="link" onClick={onAction}>{toast.action}</button>}
    </div>
  );
}
