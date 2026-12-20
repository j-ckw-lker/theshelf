// The controls every share card uses: layout thumbnails, size (post or story) and the look picker.
import { useMemo } from "react";
import { lookPalette, appLookId, COLLAGE_LOOKS } from "../theme/registry.js";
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
// Any look for the card; picking the app's own look stores "" so the card keeps following the app.
export function LookPicker({ look, onChange, label = "Look" }) {
  const palettes = useMemo(() => Object.fromEntries(COLLAGE_LOOKS.map(([k]) => [k, lookPalette(k)])), []);
  const appLook = appLookId();
  return (
    <>
      <div className="section-label caps">Look</div>
      <div className="collage-looks" role="radiogroup" aria-label={label}>
        {COLLAGE_LOOKS.map(([k, l]) => {
          const p = palettes[k];
          return (
            <button key={k} role="radio" aria-checked={look === k} className={"collage-look" + (look === k ? " on" : "")} onClick={() => onChange(k === appLook ? "" : k)}>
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
