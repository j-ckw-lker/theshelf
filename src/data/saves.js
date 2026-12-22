// Saving your data and settings on this device. A save the device refuses (storage full or blocked) is kept in memory and
// reported, so the app can say so (UpdateBar), and goes in with the next save that works or a tap on Try again.
import { store } from "../lib.js";

const unsaved = new Map(); // key -> the text that didn't make it
const watchers = new Set();
const trySave = (key, val) => (store.set(key, val) ? unsaved.delete(key) : unsaved.set(key, val));
const report = (before) => { if (hasUnsaved() !== before) watchers.forEach((fn) => fn()); };

export const hasUnsaved = () => unsaved.size > 0;
export const onUnsaved = (fn) => { watchers.add(fn); return () => watchers.delete(fn); };
export function retrySaves() {
  const before = hasUnsaved();
  [...unsaved].forEach(([k, v]) => trySave(k, v));
  report(before);
}
export function save(key, val) {
  const before = hasUnsaved();
  trySave(key, val);
  if (before && !unsaved.has(key)) return retrySaves(); // storage works again: catch up on the rest
  report(before);
}
// What was last saved, or should have been.
export const saved = (key) => unsaved.get(key) ?? store.get(key);
