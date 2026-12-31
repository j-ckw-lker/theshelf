// Theme registry: every look (name, brand words, status-bar colours), tones, accents, the Theme page, and the palettes
// share cards read: live looks from their own CSS, retired looks from card-looks.js. looks.css and accents.* are generated.
import { useEffect } from "react";
import { LOOK_ACCENTS } from "./accents.js";
import { getPref, usePref } from "../data/prefs.js";
import { isWide, useWide } from "../hooks.js";
import { LOOKS, TONED, DEFAULT_LOOK } from "./looks.js";
import { RETIRED_LOOKS } from "./card-looks.js";
import { cardAccent } from "./card-accents.js";

export { LOOKS, TONED, DEFAULT_LOOK };

export const lookOf = (id) => LOOKS[id] || LOOKS[DEFAULT_LOOK];
const lookIdOf = (id) => (LOOKS[id] && (LOOKS[id].wide || !isWide()) ? id : DEFAULT_LOOK);
// The saved look, or the default when it was never set, has been retired, or isn't one of a laptop's.
export function useLookId() {
  useWide();
  const [look, setLook] = usePref("shelf-look", DEFAULT_LOOK);
  return [lookIdOf(look), setLook];
}
// Accent choices per look (Theme > Adjust): one scalar pref "look:option,look:option". Empty = the look's own color,
// except Now Playing, which always wears one (green unless chosen; older builds kept its choice in shelf-np-accent).
const NP_ACCENTS = [["green", "Green", "#2bd46a"], ["midnight", "Midnight", "#233f8f"], ["oxblood", "Oxblood", "#9b1c24"], ["creme", "Creme", "#e9dcc3"]];
export const ACCENTS = { ...LOOK_ACCENTS, nowplaying: NP_ACCENTS };
const accentMapOf = (raw) => Object.fromEntries(String(raw || "").split(",").map((s) => s.split(":")).filter((p) => p[0] && p[1]));
export function accentOf(look, raw = getPref("shelf-accents", "")) {
  const opts = ACCENTS[look];
  const v = accentMapOf(raw)[look] ?? (look === "nowplaying" ? getPref("shelf-np-accent", "green") : "");
  return opts && opts.some((o) => o[0] === v) ? v : look === "nowplaying" ? "green" : "";
}
export const withAccent = (raw, look, v) => Object.entries({ ...accentMapOf(raw), [look]: v }).map(([k, x]) => k + ":" + x).join(",");
// Switches per look (Theme > Adjust), any mix of them: html[data-extras], styled in gen-looks.py; "you" is features/You.jsx's. Device pref "shelf-extras",
// the ones that are on, with a space between. A third entry, "phone": a laptop has no such thing. index.html's boot script paints them too.
export const LOOK_SWITCHES = {
  glasshouse: [["serif", "Serif titles"], ["liquid", "Liquid glass"], ["bubbles", "Shelves in bubbles"], ["centered", "Centered title", "phone"], ["black", "Black page"], ["you", "Film's light on You"]],
};
export function useExtras() {
  const [raw, setRaw] = usePref("shelf-extras", "");
  const on = raw.split(" ").filter(Boolean);
  return [on, (k, v) => setRaw([...on.filter((x) => x !== k), ...(v ? [k] : [])].join(" "))];
}
// Glow (Theme > Adjust): the light of the retired Halation look as a setting, on dark pages only (glow.css). Device pref "shelf-glow".
export const GLOWS = [["off", "Off"], ["subtle", "Subtle"], ["strong", "Strong"]];
const applyGlow = (g) => { const r = document.documentElement; if (g === "subtle" || g === "strong") r.dataset.glow = g; else delete r.dataset.glow; };
// What Cover Flow wears of the film on screen: "blur", "flat" or nothing (looks.js).
export const flowColorOf = (look) => look.flowColor || look.filmColor;
// Poster tint (Theme > Adjust, for a look that wears "blur" or "flat" somewhere): how much of the film's color its page, Home and Cover Flow take. Device pref "shelf-film-tint".
export const FILM_TINTS = { default: "strong", options: [["off", "Off"], ["light", "Light"], ["strong", "Strong"]] };
// Two-tone looks come light or dark: "light", "dark", or "auto" (follows the phone's appearance).
export const TONES = [["light", "Light"], ["dark", "Dark"], ["auto", "Match phone"]];
const darkMQ = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
function applyLook(id, tone = "light") {
  const root = document.documentElement;
  id = lookIdOf(id);
  root.dataset.look = id;
  const dark = TONED.has(id) && (tone === "dark" || (tone === "auto" && !!darkMQ?.matches));
  if (dark) root.dataset.tone = "dark"; else delete root.dataset.tone;
  root.dataset.page = TONED.has(id) && !dark ? "light" : "dark";   // what the film page is painted on: drives how title logos are drawn
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? lookOf(id).darkBar || "#1b1915" : lookOf(id).bar);
}
// The app wears the saved look: data-look/-tone/-page, status-bar color and accent, following the phone's appearance live
// when a two-tone look is on "Match phone". index.html's boot script paints the same before React starts.
export function useLook() {
  const [look] = useLookId();
  const [tone] = usePref("shelf-catalog-tone", "light");
  const [accents] = usePref("shelf-accents", "");
  const [npAccent] = usePref("shelf-np-accent", "green");
  const [glow] = usePref("shelf-glow", "off");
  const [extras] = usePref("shelf-extras", "");
  useEffect(() => applyGlow(glow), [glow]);
  useEffect(() => { document.documentElement.dataset.extras = extras; }, [extras]);
  useEffect(() => {
    const a = accentOf(look, accents);
    if (a) document.documentElement.dataset.accent = a; else delete document.documentElement.dataset.accent;
  }, [look, accents, npAccent]);
  useEffect(() => {
    applyLook(look, tone);
    if (!TONED.has(look) || tone !== "auto" || !darkMQ) return;
    const on = () => applyLook(look, tone);
    darkMQ.addEventListener?.("change", on);
    return () => darkMQ.removeEventListener?.("change", on);
  }, [look, tone]);
}
// ─── THEME PAGE ─────────────────────────────────────────────────────────
export const THEME_BLURBS = {
  colorfield: "Teal and coral", softfocus: "Indigo and lavender", nowplaying: "Streaming-app sleek", videoclub: "Parchment and bottle green",
  outpost: "Aurora over ice", drivein: "Last light, warm amber", glasshouse: "Frosted glass, lit by the film", reference: "Hi-fi black and ivory", nightcap: "Wine and blush",
};
// ─── SHARE CARD LOOKS ───────────────────────────────────────────────────
// Every look a card can wear: the app's looks (and their dark tones), then the retired ones. "<look>-dark" is a dark tone.
export const COLLAGE_LOOKS = [
  ...Object.entries(LOOKS).flatMap(([k, l]) => (TONED.has(k) ? [[k, l.name], [k + "-dark", l.name + " dark"]] : [[k, l.name]])),
  ...Object.entries(RETIRED_LOOKS).map(([k, [name]]) => [k, name]),
];
export function appLookId() {
  const r = document.documentElement.dataset, look = lookIdOf(r.look);
  return TONED.has(look) && r.tone === "dark" ? look + "-dark" : look;
}
// The colors and type of a look. A live look is read off the stylesheet by switching to it for an instant (no paint
// happens in between), so swatches and cards can't drift from the real thing; a retired look's palette is stored.
export function lookPalette(id) {
  if (RETIRED_LOOKS[id]) return { id, ...RETIRED_LOOKS[id][1] };
  const root = document.documentElement, was = { look: root.dataset.look, tone: root.dataset.tone, accent: root.dataset.accent, extras: root.dataset.extras };
  const [look, tone] = /-dark$/.test(id || "") ? [id.slice(0, -5), "dark"] : [LOOKS[id] ? id : DEFAULT_LOOK, null];
  root.dataset.look = look;
  if (tone) root.dataset.tone = tone; else delete root.dataset.tone;
  const acc = accentOf(look);
  if (acc) root.dataset.accent = acc; else delete root.dataset.accent;
  root.dataset.extras = getPref("shelf-extras", "");
  const css = getComputedStyle(root), v = (n, d) => (css.getPropertyValue(n) || "").trim() || d;
  const p = {
    id: id || look, bg: v("--bg", "#0a0a0b"), bg2: v("--bg-2", "#1a1a1c"), ink: v("--label", "#f6f4f0"), dim: v("--label-2", "#aaa"),
    acc: v("--accent-text", "#e6c98a"), accBg: v("--accent", "#e6c98a"), rule: v("--rule", "rgba(255,255,255,0.2)"),
    disp: v("--card-display", "") || v("--font-display", "") || v("--font", "system-ui"), body: v("--font", "system-ui"),
  };
  ["look", "tone", "accent", "extras"].forEach((k) => { if (was[k]) root.dataset[k] = was[k]; else delete root.dataset[k]; });
  return p;
}
// What a share card wears: a look's palette, with one of the card accents (card-accents.js) in place of the look's own.
export function cardPalette({ look, accent }) {
  const p = lookPalette(look), c = cardAccent(accent, p.bg);
  return c ? { ...p, acc: c, accBg: c } : p;
}
