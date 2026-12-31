// Shareable images: one canvas kit for every card the app makes (year in review, collages, double features), the hook
// that renders a card from its options, and sharing or saving the result.
import { useState, useEffect, useRef } from "react";
import { downloadBlob, pool } from "../lib.js";
import { withImg } from "../services/images.js";
import { cardPalette } from "../theme/registry.js";

// Card sizes: a portrait post (4:5) and a story (9:16), both 1080 wide.
export const CARD_SIZES = [["post", "Post", 1350], ["story", "Story", 1920]];
export const cardHeight = (size) => (CARD_SIZES.find((s) => s[0] === size) || CARD_SIZES[0])[2];

// The heaviest weight the display face really has. Asked for more, a browser fakes a bold by fattening the outline, and on an
// iPhone that puts teeth on every corner at this size (the Drive-In and Outpost cards have one weight; CSS can forbid it, a canvas can't).
function heaviest(family) {
  const name = (f) => f.split(",")[0].replace(/["']/g, "").trim();
  const own = [...document.fonts].filter((f) => name(f.family) === name(family)).map((f) => parseInt(f.weight.split(" ").pop()) || 400);
  return own.length ? Math.max(...own) : 900;
}

// A canvas in a card style ({ look, accent }, from useCardStyle): palette, fonts loaded, background painted, plus the drawing helpers every card uses.
// sc scales the whole card down (picker thumbnails draw at 0.3).
export async function cardCanvas(style, W, H, sc = 1) {
  const P = cardPalette(style), most = heaviest(P.disp);
  const disp = (size, weight = 800, style = "") => `${style} ${Math.min(weight, most)} ${size}px ${P.disp}`.trim();
  try { await Promise.all([document.fonts.load(disp(100), "Aa0"), document.fonts.load(`600 30px ${P.body}`), document.fonts.load(disp(30, 600, "italic"), "Aa0")]); } catch {}
  const c = document.createElement("canvas");
  c.width = Math.round(W * sc); c.height = Math.round(H * sc);
  const g = c.getContext("2d"); g.scale(sc, sc);
  g.fillStyle = P.bg; g.fillRect(0, 0, W, H);
  g.textBaseline = "alphabetic";
  const k = {
    c, g, P, W, H, disp,
    rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); },
    // Cut a line down to a width, with an ellipsis.
    fit(t, max) { let s = String(t); if (g.measureText(s).width <= max) return s; while (g.measureText(s + "…").width > max && s.length > 1) s = s.slice(0, -1); return s.trimEnd() + "…"; },
    // The biggest font size (down to min) that fits the text in a width. font is a function of the size, sp the letter spacing it will be drawn with.
    shrink(t, font, size, max, min = 18, sp = 0) { const extra = sp * ([...t].length - 1); do { g.font = font(size); size -= 2; } while (g.measureText(t).width + extra > max && size > min); return size + 2; },
    wrap(text, x, y, max, lh, maxLines = 99) {
      const words = String(text).split(/\s+/); let line = "", n = 0;
      for (const w of words) {
        const t = line ? line + " " + w : w;
        if (g.measureText(t).width > max && line) { if (n === maxLines - 1) { g.fillText(k.fit(line + " " + w, max), x, y + n * lh); return n + 1; } g.fillText(line, x, y + n * lh); n++; line = w; } else line = t;
      }
      if (line) { g.fillText(line, x, y + n * lh); n++; }
      return n;
    },
    // Titles set as one family: every one at the same size, on as few lines as that allows, its lines about equally long.
    // steps: [lines allowed, biggest size, smallest size], tried in order; past the last one the final line is cut short.
    // Returns { size, lines: [[line, …] per title] } and leaves the font set.
    titles(names, font, max, steps) {
      const flow = (words, width) => {   // greedy lines, or null when one word alone is too wide
        const lines = [];
        for (const w of words) {
          const t = lines.length ? lines[lines.length - 1] + " " + w : w;
          if (lines.length && g.measureText(t).width <= width) lines[lines.length - 1] = t;
          else if (g.measureText(w).width <= width) lines.push(w);
          else return null;
        }
        return lines;
      };
      const words = names.map((t) => String(t).split(/\s+/).filter(Boolean));
      const even = (ws) => {   // narrow the column until it would take another line
        let best = flow(ws, max);
        for (let w = max - 10, next; best?.length > 1 && (next = flow(ws, w)) && next.length === best.length; w -= 10) best = next;
        return best;
      };
      for (const [most, big, small] of steps) for (let size = big; size >= small; size -= 2) {
        g.font = font(size);
        const lines = words.map(even);
        if (lines.every((l) => l && l.length <= most)) return { size, lines };
      }
      const [most, , size] = steps[steps.length - 1];
      return { size, lines: words.map((ws) => { const l = even(ws) || [ws.join(" ")]; return [...l.slice(0, most - 1), k.fit(l.slice(most - 1).join(" "), max)].filter(Boolean); }) };
    },
    // Text with letter spacing (canvas letterSpacing where it exists, else drawn a letter at a time). align: left/center/right.
    spaced(t, x, y, sp, align = "left") {
      const w = [...t].reduce((n, ch) => n + g.measureText(ch).width + sp, -sp);
      let cx = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
      for (const ch of t) { g.fillText(ch, cx, y); cx += g.measureText(ch).width + sp; }
      return w;
    },
    // A line centered on x.
    center(t, x, y) { g.textAlign = "center"; g.fillText(t, x, y); g.textAlign = "left"; },
    // Posters for a list of TMDB paths at the size a tile needs.
    posters: (paths, w) => pool(paths, 8, async (p) => (p ? cardPoster(p, w) : null)),
    // A poster, or a quiet placeholder with the title when there's no art.
    poster(im, x, y, w, h, r = 0, title = "") {
      g.save(); if (r) { k.rr(x, y, w, h, r); g.clip(); }
      if (im) g.drawImage(im, x, y, w, h);
      else { g.fillStyle = P.bg2; g.fillRect(x, y, w, h); if (title && w >= 70) { g.fillStyle = P.dim; g.font = `600 ${Math.round(w * 0.11)}px ${P.body}`; k.wrap(title, x + w * 0.08, y + h * 0.18, w * 0.84, w * 0.14, 5); } }
      g.restore();
    },
    blob: () => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob failed"))), "image/png")),
  };
  return k;
}

// Posters the canvas can read, each loaded once per size.
const cache = new Map();
export function cardPoster(path, w) {
  const size = w > 342 ? "w500" : w >= 200 ? "w342" : w >= 100 ? "w185" : "w92";
  const key = size + path;
  if (!cache.has(key)) cache.set(key, withImg(path, size, (im) => im).catch(() => { cache.delete(key); return null; }));   // a miss is asked for again next time
  return cache.get(key);
}

// The biggest poster tiles (2:3) that fit n posters in a box; among equal sizes, the fewest rows.
export function posterLayout(n, bw, bh) {
  let best = null;
  for (let c = 1; c <= 40; c++) {
    const gap = c <= 3 ? 22 : c <= 6 ? 14 : c <= 10 ? 8 : 5;
    const w = Math.min(300, (bw - (c - 1) * gap) / c), h = w * 1.5, rows = Math.ceil(n / c);
    if (rows * h + (rows - 1) * gap > bh) continue;
    if (!best || w > best.w + 0.5 || (Math.abs(w - best.w) <= 0.5 && rows < best.rows)) best = { c, w, h, gap, rows };
  }
  if (best) return best;
  const c = 40, gap = 3, rows = Math.ceil(n / c);   // past 40 across it's confetti anyway, but it still has to fit
  const w = Math.min((bw - (c - 1) * gap) / c, (bh - (rows - 1) * gap) / rows / 1.5);
  return { c, w, h: w * 1.5, gap, rows };
}
// Where each of n tiles goes in a centered grid inside a box (rows centered, the grid centered vertically).
export function gridCells(n, x, y, bw, bh, L = posterLayout(n, bw, bh), gap = L.gap) {
  const gh = L.rows * L.h + (L.rows - 1) * gap, y0 = y + Math.max(0, (bh - gh) / 2);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / L.c), col = i % L.c, inRow = Math.min(L.c, n - row * L.c), rowW = inRow * L.w + (inRow - 1) * gap;
    return { x: x + (bw - rowW) / 2 + col * (L.w + gap), y: y0 + row * (L.h + gap), w: L.w, h: L.h };
  });
}

// A CSS color at some opacity (hex or rgb), for veils and fades.
export const alpha = (col, a) => {
  const m = String(col).trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return col.startsWith("rgb(") ? col.replace("rgb(", "rgba(").replace(")", `, ${a})`) : col;
  let h = m[1]; if (h.length === 3) h = h.split("").map((x) => x + x).join("");
  return `rgba(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)}, ${a})`;
};

// Render a card (or a set of them) whenever its inputs change, and hand back object URLs to show.
// draw() returns a Blob, or an object of Blobs (picker thumbnails). Every render has a generation number: a slow
// render that finishes after a newer one started is thrown away, and share() always sends the card for the
// newest inputs, so Share never sends the card you just changed away from. URLs are revoked on replacement and unmount.
export function useCardRender(draw, deps, { delay = 150, enabled = true } = {}) {
  const [out, setOut] = useState({ url: null, blob: null, busy: enabled, error: false });
  const gen = useRef({ n: 0, wait: null });
  const urls = useRef([]);
  useEffect(() => () => urls.current.forEach(URL.revokeObjectURL), []);
  useEffect(() => {
    if (!enabled) return;
    const n = ++gen.current.n;
    let done;
    gen.current.wait = new Promise((res) => (done = res));
    setOut((o) => (o.busy ? o : { ...o, busy: true }));
    const t = setTimeout(async () => {
      let result = null;
      try { result = await draw(); } catch { result = null; }
      if (n !== gen.current.n) return done(null);
      const prev = urls.current;
      const url = result instanceof Blob ? URL.createObjectURL(result) : result ? Object.fromEntries(Object.entries(result).map(([k, b]) => [k, URL.createObjectURL(b)])) : null;
      urls.current = url == null ? [] : typeof url === "string" ? [url] : Object.values(url);
      prev.forEach(URL.revokeObjectURL);
      setOut({ url, blob: result, busy: false, error: !result });
      done(result);
    }, delay);
    return () => { clearTimeout(t); done(null); };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  // The blob for the newest inputs: waits out a render in flight (and any that supersede it).
  const latest = async () => {
    for (;;) {
      const w = gen.current.wait, b = await w;
      if (w === gen.current.wait) return b;
    }
  };
  // Straight from the tap when the card is ready: iOS refuses a share sheet that opens late.
  const share = async (name, title) => shareImage(out.blob && !out.busy ? out.blob : await latest(), name, title);
  return { ...out, share };
}
// The picker thumbnails: one small card per layout, by layout id. One that fails is just left out.
export async function drawEach(layouts, draw) {
  const out = {};
  for (const [k] of layouts) { try { out[k] = await draw(k); } catch {} }
  return out;
}

// Share an image through the share sheet where the browser has one, else download it. Returns a message for the UI.
// iOS only opens the share sheet straight from a tap: when the card was still drawing it may refuse, and a second tap works.
async function shareImage(blob, name, title) {
  if (!blob) return "Couldn't make the image.";
  try {
    const file = new File([blob], name, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title }); return ""; }
    downloadBlob(blob, name);
    return "Saved the image.";
  } catch (e) {
    if (e?.name === "AbortError") return "";
    if (e?.name === "NotAllowedError") return "It's ready now. Tap Share again.";
    return "Couldn't share it.";
  }
}
export const fileName = (s) => "the-shelf-" + String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".png";
