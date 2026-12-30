// A picture's dominant color, read once on a canvas and kept: posters for the Library's color sort, and the film's own color
// where a look wears it (features/FilmColor.jsx).
import { store, readJSON } from "../lib.js";
import { withImg } from "./images.js";
import { useState, useEffect } from "react";

// ─── POSTER COLOR ───────────────────────────────────────────────────────
// Sorting by color needs each poster's dominant hue. Read once per poster from a 92px thumbnail and
// remembered per poster path (a new custom poster gets read again). Stored as [hue, colorfulness, lightness].
// Most posters are black with a splash of color, so the hue comes only from genuinely colored pixels, and
// mostly from how much of the poster a color covers: a red cape on a big blue poster is still a blue poster.
// Posters with too little color count as black-and-white. (v2: area-weighted; v1 let small vivid accents win.)
const NEUTRAL = 5;   // less colorfulness than this counts as black-and-white
const COLOR_KEY = "shelf-colors-v2";
const posterColors = readJSON(COLOR_KEY, {});
// Saved as it goes (every couple dozen posters), so leaving the app mid-read loses almost nothing.
const saveColors = () => store.set(COLOR_KEY, JSON.stringify(posterColors));
function readColor(im) {
  const W = 24, H = 36;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  cx.drawImage(im, 0, 0, W, H);
  const d = cx.getImageData(0, 0, W, H).data; // throws if the image isn't readable
  const w = new Float64Array(36), cs = new Float64Array(36), sn = new Float64Array(36);
  let light = 0, vivid = 0;
  const n = W * H;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), ch = mx - mn;
    light += (mx + mn) / 2;
    if (ch < 0.12 || mx < 0.15) continue;
    let h = mx === r ? ((g - b) / ch) % 6 : mx === g ? (b - r) / ch + 2 : (r - g) / ch + 4;
    h = (h * 60 + 360) % 360;
    // Weight leans on area: sqrt keeps vivid pixels ahead of dull ones without letting a small accent win.
    const bin = Math.floor(h / 10) % 36, rad = (h * Math.PI) / 180, wt = Math.sqrt(ch);
    w[bin] += wt; cs[bin] += wt * Math.cos(rad); sn[bin] += wt * Math.sin(rad);
    vivid += ch;
  }
  let peak = 0, best = -1;
  for (let i = 0; i < 36; i++) { const s = w[(i + 35) % 36] + w[i] + w[(i + 1) % 36]; if (s > best) { best = s; peak = i; } }
  const near = [(peak + 35) % 36, peak, (peak + 1) % 36];
  const hue = (Math.atan2(near.reduce((a, i) => a + sn[i], 0), near.reduce((a, i) => a + cs[i], 0)) * 180) / Math.PI;
  return [Math.round((hue + 360) % 360), Math.round((vivid / n) * 100), Math.round((light / n) * 100)];
}
// Home and the Library can both be reading at once; share one read per poster.
const colorReads = new Map();
const posterColor = (path) => {   // null when it can't be read
  if (!colorReads.has(path)) colorReads.set(path, withImg(path, "w92", readColor).catch(() => null).finally(() => colorReads.delete(path)));
  return colorReads.get(path);
};
// One picture's reading, undefined until it's made. A picture that couldn't be read (offline) isn't remembered here, so it gets another try.
function useReading(path) {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!path || posterColors[path]) return;
    let dead = false;
    warmFilmColor(path).then(() => { if (!dead) bump((x) => x + 1); });
    return () => { dead = true; };
  }, [path]);
  return (path && posterColors[path]) || undefined;
}
// Its color for a look to wear: "h s%", or null when it's too grey to have one, undefined until it's read.
export function useFilmColor(path) {
  const c = useReading(path);
  return c ? (c[1] < NEUTRAL ? null : `${c[0]} ${Math.min(60, 32 + c[1])}%`) : undefined;
}
// How much of its full strength a picture's light may keep behind text: pale posters wash the text out, so the paler, the less (0 to 1).
const dimOf = ([, , light]) => Math.min(1, 35 / Math.max(light, 1));
// And how far to calm its color, for a look that turns the color up (Glasshouse): a poster that's red from edge to edge shouts where one with a
// splash of red glows. Tuned over all 579 posters: about 6 in 10 keep everything, and the loudest end up near what the look wore before it was turned up.
export const calmOf = (c) => Math.min(1, Math.max(0.65, 3.4 / (Math.max(0.64, dimOf(c)) * Math.sqrt(Math.max(c[1], 1)))));
// Both, for the style of whatever wears the light. Unread, it waits a little below full strength.
export function useFilmTint(path) {
  const c = useReading(path);
  return { "--dim": c ? dimOf(c).toFixed(2) : 0.5, "--calm": c ? calmOf(c).toFixed(2) : 0.8 };
}
// The same color as a light: "r, g, b" at one fixed brightness, so whatever the film, dark type on it and its own type on a dark page both read.
const LIT = 0.55;   // relative luminance (WCAG)
export function filmLight(color) {
  if (!color) return null;
  const [h, sat] = color.split(" ").map(parseFloat), s = Math.min(84, sat * 1.4), linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const rgbAt = (l) => [0, 8, 4].map((n) => { const k = (n + h / 30) % 12; return l - (s / 100) * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); });
  let lo = 0, hi = 1;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2, [r, g, b] = rgbAt(mid).map(linear);
    if (0.2126 * r + 0.7152 * g + 0.0722 * b < LIT) lo = mid; else hi = mid;
  }
  return rgbAt(hi).map((v) => Math.round(v * 255)).join(", ");
}
export const warmFilmColor = async (path) => {
  if (!path || posterColors[path]) return;
  const c = await posterColor(path);
  if (c) { posterColors[path] = c; saveColors(); }
};
// Reads any posters that haven't been read yet while `on`, six at a time, and re-sorts as results arrive.
export function usePosterColors(films, on) {
  const [, bump] = useState(0);
  const [progress, setProgress] = useState(null);
  useEffect(() => {
    if (!on) return;
    const todo = [...new Set(films.map((f) => f.posterPath).filter((p) => p && !(p in posterColors)))];
    if (!todo.length) return;
    let dead = false, done = 0;
    setProgress({ done: 0, of: todo.length });
    const worker = async () => {
      while (todo.length && !dead) {
        const p = todo.shift();
        const c = await posterColor(p);
        if (dead) return;
        posterColors[p] = c; // null = couldn't read; it sorts last and isn't retried every time
        done++;
        if (done % 24 === 0) { saveColors(); bump((x) => x + 1); setProgress({ done, of: done + todo.length }); }
      }
    };
    Promise.all(Array.from({ length: 6 }, worker)).then(() => { if (!dead) { saveColors(); bump((x) => x + 1); setProgress(null); } });
    return () => { dead = true; saveColors(); };
  }, [on, films]);
  return progress;
}
// Rainbow order, which is also warm to cool: reds (starting from the deep pinks) through orange, yellow,
// green, blue, violet, pink. The wheel is cut into 15 bands; inside a band posters run by brightness,
// alternating dark→light and light→dark, so each band hands off to the next at a similar brightness
// instead of strobing. The last band ends light, right where the black-and-white posters begin
// (light to dark). Anything without a readable poster goes last.
const HUE_START = 345, BAND = 24;
const colorRank = (f) => {
  const c = posterColors[f.posterPath];
  if (!c) return 20000;
  if (c[1] < NEUTRAL) return 10000 + (100 - c[2]);
  const rot = (c[0] - HUE_START + 360) % 360, band = Math.floor(rot / BAND);
  return band * 200 + (band % 2 ? 100 - c[2] : c[2]) + (rot % BAND) / 100;
};
export const byColor = (dir) => (a, b) => {
  const x = colorRank(a), y = colorRank(b);
  const xs = x >= 10000, ys = y >= 10000;
  if (xs !== ys) return xs ? 1 : -1; // colored posters first either way
  return (xs ? x - y : dir * (x - y)) || a.sortKey.localeCompare(b.sortKey);
};
