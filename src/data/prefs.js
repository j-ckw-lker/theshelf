// Preferences (one string per key, live across components) and stored JSON values.
import { readJSON } from "../lib.js";
import { save, saved } from "./saves.js";
import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from "react";

// Preferences: one value per key in localStorage, shared live between every component that reads it.
const PREF_EVENT = "shelf-pref";
export const getPref = (key, def) => { const v = saved(key); return v == null || v === "" ? def : typeof def === "number" ? (Number.isFinite(+v) ? +v : def) : typeof def === "boolean" ? v === "1" : v; };
const setPrefValue = (key, v) => { save(key, typeof v === "boolean" ? (v ? "1" : "0") : String(v)); window.dispatchEvent(new CustomEvent(PREF_EVENT, { detail: key })); };
export function usePref(key, def) {
  const [state, setState] = useState(() => ({ key, v: getPref(key, def) }));
  const v = state.key === key ? state.v : getPref(key, def);   // the key can change (per-look settings): read the new one at once
  useEffect(() => {
    const on = (e) => { if (e.detail === key) setState({ key, v: getPref(key, def) }); };
    window.addEventListener(PREF_EVENT, on);
    return () => window.removeEventListener(PREF_EVENT, on);
  }, [key]);
  return [v, useCallback((n) => setPrefValue(key, n), [key])];
}
// The streaming services you subscribe to, as TMDB provider ids in one preference ("8,9,258"). Empty means "anything that streams".
const parseServices = (raw) => [...new Set(String(raw || "").split(",").map(Number).filter(Boolean))];
export function useServices() {
  const [raw, setRaw] = usePref("shelf-services", "");
  const list = useMemo(() => parseServices(raw), [raw]);
  return [list, useCallback((ids) => setRaw(ids.join(",")), [setRaw])];
}
// Built-in tags you've removed, by id. Films keep them quietly; every screen acts as if they weren't there.
const parseTags = (raw) => raw.split(",").filter(Boolean);
export function useHiddenTags() {
  const [raw, setRaw] = usePref("shelf-hidden-tags", "");
  const list = useMemo(() => parseTags(raw), [raw]);
  return [list, useCallback((tags) => setRaw(tags.join(",")), [setRaw])];
}
export function useStored(key, initial) {
  const [value, setValue] = useState(() => readJSON(key, typeof initial === "function" ? initial() : initial));
  const last = useRef(value);
  useLayoutEffect(() => {
    if (value === last.current) return;
    last.current = value;
    save(key, JSON.stringify(value));
  }, [key, value]);
  return [value, setValue];
}
