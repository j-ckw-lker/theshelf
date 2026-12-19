// Theme registry: every look (name, brand words, status-bar colours), tones, accents, the Theme page groups, and the palettes
// the collage and year-in-review read from each look's own CSS. CSS lives next to this file; looks.css and accents.* are generated.
import { LOOK_ACCENTS } from "./accents.js";
import { getPref } from "../data/prefs.js";

// Looks: whole visual identities (color, type, shape, a little copy). "archive" is the original and keeps its Colors setting;
// every other look lives in themes.css under html[data-look] (fonts bundled there, fetched only when a look uses them).
export const LOOKS = {
  archive:     { name: "Archive (original)", brand: ["The", "Shelf"], another: "Pick another", bar: "#0a0a0b" },
  videostore:  { name: "Video store", brand: ["The", "Shelf"], another: "Roll again", bar: "#141210" },
  terminal:    { name: "Terminal", brand: ["THE_SHELF", "▮"], another: "Run query", bar: "#050403" },
  grindhouse:  { name: "Grindhouse", brand: ["The", "Shelf"], another: "Next feature", bar: "#15100b" },
  nowplaying:  { name: "Now Playing", brand: ["The", "Shelf"], another: "Shuffle", bar: "#121212" },
  editorial:   { name: "Editorial", brand: ["The", "Shelf"], another: "Pick another", bar: "#1a1c22", darkBar: "#15171a" },
  videoclub:   { name: "Video Club", brand: ["the", "shelf"], another: "Pick another", bar: "#22382b", darkBar: "#000000" },
  gallery:     { name: "Gallery", brand: ["The", "Shelf"], another: "Pick another", bar: "#111111", darkBar: "#121312" },
  softfocus:   { name: "Soft Focus", brand: ["The", "Shelf"], another: "Pick another", bar: "#14141f" },
  colorfield:  { name: "Colorfield", brand: ["The", "Shelf"], another: "Pick another", bar: "#174a3e", darkBar: "#000000" },
};
export const lookOf = (id) => LOOKS[id] || LOOKS.archive;
// Accent choices per look (Theme > Adjust): one scalar pref "look:option,look:option". Now Playing keeps its own pref.
export const accentMapOf = (raw) => Object.fromEntries(String(raw || "").split(",").map((s) => s.split(":")).filter((p) => p[0] && p[1]));
export function accentOf(look, raw = getPref("shelf-accents", "")) {
  if (look === "nowplaying") return getPref("shelf-np-accent", "green");
  const opts = LOOK_ACCENTS[look];
  const v = accentMapOf(raw)[look];
  return opts && opts.some((o) => o[0] === v) ? v : "";
}
export const withAccent = (raw, look, v) => Object.entries({ ...accentMapOf(raw), [look]: v }).map(([k, x]) => k + ":" + x).join(",");
// Catalog comes light or dark: "light", "dark", or "auto" (follows the phone's appearance).
export const TONES = [["light", "Light"], ["dark", "Dark"], ["auto", "Match phone"]];
// Looks that come in light and dark (one shared Appearance setting). Their dark tokens live under html[data-tone="dark"].
export const TONED = new Set(["editorial", "videoclub", "gallery", "colorfield"]);
export const darkMQ = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
export function applyLook(id, tone = "light") {
  const root = document.documentElement;
  if (id && id !== "archive" && LOOKS[id]) root.dataset.look = id; else delete root.dataset.look;
  const dark = TONED.has(id) && (tone === "dark" || (tone === "auto" && !!darkMQ?.matches));
  if (dark) root.dataset.tone = "dark"; else delete root.dataset.tone;
  root.dataset.page = TONED.has(id) && !dark ? "light" : "dark";   // what the film page is painted on: drives how title logos are drawn
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? lookOf(id).darkBar || "#1b1915" : lookOf(id).bar);
}
// ─── THEME PAGE ─────────────────────────────────────────────────────────
// Every look, grouped, with a live swatch of each; plus whatever the current look lets you adjust.
export const THEME_GROUPS = [
  ["Main features", "Clean, easy on the eyes, built for every night.", ["archive", "editorial", "gallery", "colorfield", "videoclub", "softfocus", "nowplaying"]],
  ["Midnight movies", "Loud, genre-soaked, a little unhinged.", ["videostore", "terminal", "grindhouse"]],
];
export const THEME_BLURBS = {
  archive: "The original", editorial: "Ivory, ink and cobalt", gallery: "White walls, one red", colorfield: "Teal and coral",
  videoclub: "Parchment and bottle green", softfocus: "Indigo and lavender", nowplaying: "Streaming-app sleek",
  videostore: "Friday night rental", terminal: "Amber CRT", grindhouse: "Scratched double bill",
};
export const NP_ACCENTS = [["green", "Green", "#2bd46a"], ["midnight", "Midnight", "#233f8f"], ["oxblood", "Oxblood", "#9b1c24"], ["creme", "Creme", "#e9dcc3"]];
// The colors and type of a look, read off the stylesheet by switching to it for an instant (no paint happens in between).
// "" is whatever the app is wearing right now; "<look>-dark" is the dark tone of a look that has one (Catalog, Editorial, Video Club, Gallery, Colorfield).
export const COLLAGE_LOOKS = Object.entries(LOOKS).flatMap(([k, l]) => {
  const name = l.name.replace(" (original)", "");
  return TONED.has(k) ? [[k, name], [k + "-dark", name + " dark"]] : [[k, name]];
});
export function appLookId() {
  const r = document.documentElement.dataset;
  return r.look ? (TONED.has(r.look) && r.tone === "dark" ? r.look + "-dark" : r.look) : "archive";
}
export function lookPalette(id) {
  const root = document.documentElement, was = { look: root.dataset.look, tone: root.dataset.tone };
  const [look, tone] = /-dark$/.test(id || "") ? [id.slice(0, -5), "dark"] : [id, null];
  if (look && look !== "archive") root.dataset.look = look; else delete root.dataset.look;
  if (tone) root.dataset.tone = tone; else delete root.dataset.tone;
  const acc = accentOf(look || "archive"), wasAcc = root.dataset.accent;
  if (acc) root.dataset.accent = acc; else delete root.dataset.accent;
  const css = getComputedStyle(root), v = (n, d) => (css.getPropertyValue(n) || "").trim() || d;
  const p = {
    id: id || "archive", bg: v("--bg", "#0a0a0b"), bg2: v("--bg-2", "#1a1a1c"), ink: v("--label", "#f6f4f0"), dim: v("--label-2", "#aaa"),
    acc: v("--accent-text", "#e6c98a"), accBg: v("--accent", "#e6c98a"), rule: v("--rule", "rgba(255,255,255,0.2)"),
    disp: v("--font-display", "") || v("--font", "system-ui"), body: v("--font", "system-ui"),
  };
  if (was.look) root.dataset.look = was.look; else delete root.dataset.look;
  if (was.tone) root.dataset.tone = was.tone; else delete root.dataset.tone;
  if (wasAcc) root.dataset.accent = wasAcc; else delete root.dataset.accent;
  return p;
}
