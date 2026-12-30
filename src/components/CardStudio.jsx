// The controls every share card uses: layout thumbnails, size (post or story), and its style (look and accent).
import { useMemo } from "react";
import { cardPalette, appLookId, COLLAGE_LOOKS } from "../theme/registry.js";
import { CARD_ACCENTS } from "../theme/card-accents.js";
import { usePref } from "../data/prefs.js";
import { CARD_SIZES } from "./sharecard.js";

// Live thumbnails of each layout, so you're choosing between pictures, not names. fits(k) false = shown but disabled.
export function LayoutPicker({ layouts, value, onChange, thumbs, fits = () => true, unfit, label = "Layout", size = "post" }) {
  const ratio = size === "story" ? "1080 / 1920" : undefined;
  return (
    <>
      <div className="section-label caps">Layout</div>
      <div className={"collage-layouts" + (layouts.length <= 3 ? " three" : "")} role="radiogroup" aria-label={label}>
        {layouts.map(([k, l]) => {
          const ok = fits(k);
          return (
            <button key={k} role="radio" aria-checked={value === k} disabled={!ok} className={"collage-thumb" + (value === k ? " on" : "")} onClick={() => onChange(k)}>
              <span className="collage-thumb-img" style={ratio && { aspectRatio: ratio }}>{ok && thumbs[k] ? <img src={thumbs[k]} alt="" /> : null}</span>
              <span>{l}</span>{!ok && unfit && <small>{unfit}</small>}
            </button>
          );
        })}
      </div>
    </>
  );
}
export function SizePicker({ value, onChange }) {
  return (
    <div className="seg" role="radiogroup" aria-label="Size">
      {CARD_SIZES.map(([k, l]) => <button key={k} role="radio" aria-checked={value === k} className={value === k ? "on" : ""} onClick={() => onChange(k)}>{l}</button>)}
    </div>
  );
}
// What a card wears: { look, accent }, and how to change it. Each kind of card remembers its own look ("" = match the app);
// the accent is one choice for all of them, kept as you move between looks ("" = the look's own).
export function useCardStyle(lookKey) {
  const [lookPref, setLook] = usePref(lookKey, "");
  const [accent, setAccent] = usePref("shelf-card-accent", "");
  const look = lookPref || appLookId();
  return [useMemo(() => ({ look, accent }), [look, accent]), { setLook, setAccent }];
}
// Any look for the card (picking the app's own stores "" so the card keeps following the app), and any accent on it.
export function StylePicker({ style, setLook, setAccent }) {
  const { look, accent } = style;
  const palettes = useMemo(() => Object.fromEntries(COLLAGE_LOOKS.map(([k]) => [k, cardPalette({ look: k, accent })])), [accent]);
  const dots = useMemo(() => [["", "The look's own"], ...CARD_ACCENTS].map(([k, l]) => [k, l, cardPalette({ look, accent: k }).acc]), [look]);
  const appLook = appLookId(), worn = dots.some(([k]) => k === accent) ? accent : "";
  return (
    <>
      <div className="section-label caps">Accent</div>
      <div className="np-dots card-accents" role="radiogroup" aria-label="Card accent">
        {dots.map(([k, l, c]) => <button key={k} role="radio" aria-checked={worn === k} aria-label={l} className={"np-dot" + (worn === k ? " on" : "")} style={{ background: c }} onClick={() => setAccent(k)} />)}
      </div>
      <div className="section-label caps">Look</div>
      <div className="collage-looks" role="radiogroup" aria-label="Card look">
        {COLLAGE_LOOKS.map(([k, l]) => {
          const p = palettes[k];
          return (
            <button key={k} role="radio" aria-checked={look === k} className={"collage-look" + (look === k ? " on" : "")} onClick={() => setLook(k === appLook ? "" : k)}>
              <span className="collage-swatch" style={{ background: p.bg, color: p.ink, fontFamily: p.disp, boxShadow: `inset 0 0 0 1px ${p.rule}` }}>
                Aa<i style={{ background: p.accBg }} />
              </span>
              <span>{l}</span>{k === appLook && <small>App theme</small>}
            </button>
          );
        })}
      </div>
    </>
  );
}
