// A screen's row of pinned filters (data/pins.js): tap to turn one on, hold and drag to reorder, hold and let go to unpin.
// It also listens for a hold on that screen's filter sheet, which pins an option from there.
import { useState } from "react";
import { pinData, pinKey, pinnedOption } from "../data/pins.js";
import { useDragReorder, useLongPress } from "../hooks.js";

export function PinRow({ surface, groups, pinned, isOn, onToggle, onPin, onPinOrder, label, className = "", children }) {
  const pin = (key) => { const o = pinnedOption(surface, groups, key); if (o) onPin(surface, key, o[2]); };
  const prefix = pinData(surface, "");
  useLongPress((v) => { if (v.startsWith(prefix)) pin(v.slice(prefix.length)); }, "pin");   // the sheet's chips
  const [row, setRow] = useState(null);
  useDragReorder(row, { item: "[data-pin]", keys: pinned.map(([g, k]) => pinKey(g, k)), onReorder: (order) => onPinOrder(surface, order), onHold: pin });
  return (
    <div className={"fmt-pills" + className} role="group" aria-label={label} data-reorder ref={setRow}>
      {children}
      {pinned.map(([g, k, l]) => (
        <button key={pinKey(g, k)} data-pin={pinData(surface, pinKey(g, k))} className={"chip" + (isOn(g, k) ? " on" : "")} aria-pressed={isOn(g, k)} onClick={() => onToggle(g, k)}>{l}</button>
      ))}
    </div>
  );
}
