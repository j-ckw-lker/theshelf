// Poster collages of what you watched (week, month, year), drawn on a canvas in any look.
import { MONTHS, allWatches } from "../data/watches.js";
import { img, stars } from "../lib.js";
import { loadImg, imgCors } from "../services/images.js";
import { pool } from "../streaming.js";
import { lookPalette, appLookId, COLLAGE_LOOKS } from "../theme/registry.js";
import { useState, useEffect, useMemo, useRef } from "react";
import { useWatchArt } from "../services/art.js";
import { usePref } from "../data/prefs.js";
import { Icon, I } from "../components/Icon.jsx";

// A poster collage of a week, month or year of watches, drawn onto a 1080x1350 canvas in the current theme.
// One tile per film (a rewatch inside the range counts the film once and says x2); a corner mark for films on your shelf.
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function collageRange(range, off) {
  const now = new Date(); now.setHours(12, 0, 0, 0);
  if (range === "week") {
    const s = new Date(now); s.setDate(s.getDate() - s.getDay() + off * 7);   // weeks run Sunday to Saturday
    const e = new Date(s); e.setDate(e.getDate() + 6);
    const md = (d, withMonth) => d.toLocaleDateString([], withMonth ? { month: "short", day: "numeric" } : { day: "numeric" });
    const label = "Week of " + md(s, true) + "–" + md(e, s.getMonth() !== e.getMonth()) + (s.getFullYear() !== now.getFullYear() ? ", " + e.getFullYear() : "");
    return { start: isoDay(s), end: isoDay(e), label, eyebrow: "MY WEEK IN FILM" };
  }
  if (range === "month") {
    const s = new Date(now.getFullYear(), now.getMonth() + off, 1, 12), e = new Date(s.getFullYear(), s.getMonth() + 1, 0, 12);
    return { start: isoDay(s), end: isoDay(e), label: MONTHS[s.getMonth()] + " " + s.getFullYear(), eyebrow: "MY MONTH IN FILM" };
  }
  const y = now.getFullYear() + off;
  return { start: y + "-01-01", end: y + "-12-31", label: String(y), eyebrow: "MY YEAR IN FILM" };
}
function collageItems(all, start, end, min) {
  const by = new Map(), seenBefore = new Set();
  all.forEach((w) => { const k = w.film ? w.film.key : w.title + "|" + w.year; if (w.date < start) seenBefore.add(k); });
  all.filter((w) => w.date >= start && w.date <= end).sort((a, b) => a.date.localeCompare(b.date)).forEach((w) => {
    const k = w.film ? w.film.key : w.title + "|" + w.year;
    const it = by.get(k) || { key: k, title: w.title, year: w.year, film: w.film, date: w.date, n: 0, rating: null, rated: [], rewatch: seenBefore.has(k) };
    it.n++; if (w.rewatch) it.rewatch = true; if (w.rating != null) { it.rating = Math.max(it.rating ?? 0, w.rating); it.rated.push(w.rating); }
    by.set(k, it);
  });
  return [...by.values()].filter((it) => !min || (it.rating ?? 0) >= min);
}
// Posters the canvas can read: TMDB directly if it allows it, else the same image through this site's /api/img.
const collageImgs = new Map();
export function collagePoster(path, size) {
  const k = size + path;
  if (!collageImgs.has(k)) collageImgs.set(k, (async () => {
    if (imgCors.tmdb !== false) {
      try { const im = await loadImg(img(path, size)); imgCors.tmdb = true; return im; } catch { if (imgCors.tmdb === null) imgCors.tmdb = false; }
    }
    try { return await loadImg("/api/img?p=" + encodeURIComponent(path) + "&size=" + size); } catch { return null; }
  })());
  return collageImgs.get(k);
}
export function collageLayout(n, bw, bh) {
  let best = null;   // biggest tiles that fit; among equals (capped size), the fewest rows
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
const COLLAGE_LAYOUTS = [["grid", "Grid"], ["calendar", "Calendar"], ["contact", "Contact sheet"], ["billing", "Top billing"]];
const layoutFits = (layout, kind) => layout !== "calendar" || kind !== "year";
// Draws at 1080x1350 (sc scales it down for the picker thumbnails). `items` is one per film, `raw` one per watch.
async function drawCollage({ items, raw, rg, opt, art, layout, look, min = 0, sc = 1 }) {
  const P = lookPalette(look);
  try { await Promise.all([document.fonts.load(`700 40px ${P.disp}`), document.fonts.load(`600 30px ${P.body}`)]); } catch {}
  const W = 1080, H = 1350, M = 60, top = 232, foot = 118;
  const c = document.createElement("canvas"); c.width = Math.round(W * sc); c.height = Math.round(H * sc);
  const g = c.getContext("2d"); g.scale(sc, sc);
  g.fillStyle = P.bg; g.fillRect(0, 0, W, H);
  const id = P.id;
  // A little of each look's personality behind the posters.
  if (id === "videostore") { g.fillStyle = "#1fa39a"; g.fillRect(0, 214, W, 8); }
  if (id === "grindhouse") { g.fillStyle = "#b02616"; g.fillRect(0, 210, W, 6); g.fillStyle = P.accBg; g.fillRect(0, 216, W, 4); }
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const caps = ["terminal", "grindhouse"].includes(id);
  const title = caps ? rg.label.toUpperCase() : rg.label;
  g.textBaseline = "alphabetic";
  g.fillStyle = P.acc; g.font = `600 30px ${P.body}`;
  // Say when it's filtered, so a 5★-only year doesn't pass for the whole year.
  g.fillText("THE SHELF · " + rg.eyebrow + (min === 5 ? " · 5★ ONLY" : min ? " · " + min + "★ AND UP" : ""), M, 100);
  let fs = 84; do { g.font = `800 ${fs}px ${P.disp}`; fs -= 2; } while (g.measureText(title).width > W - 2 * M && fs > 30);
  if (id === "terminal") { g.shadowColor = "rgba(255,176,0,0.6)"; g.shadowBlur = 16; }
  if (id === "grindhouse") { g.fillStyle = "#b02616"; g.fillText(title, M + 4, 194); }
  g.fillStyle = id === "grindhouse" ? P.accBg : P.ink; g.fillText(title, M, 190); g.shadowBlur = 0;

  const bw = W - 2 * M, bh = H - top - foot;
  const posterOf = (x) => (x.film ? x.film.posterPath : art[x.title + "|" + x.year]) || null;
  const loadAll = async (list, w) => {
    const size = w >= 200 ? "w342" : w >= 100 ? "w185" : "w92";
    return pool(list.map((x) => posterOf(x)), 8, async (p) => (p ? collagePoster(p, size) : null));
  };
  // One poster with its overlays. s scales the overlays to the tile.
  const tile = (x0, y0, w, h, it, im, o = {}) => {
    const r = o.square ? 0 : Math.max(2, w * 0.035), s = w / 240;
    g.save(); rr(x0, y0, w, h, r); g.clip();
    if (im) g.drawImage(im, x0, y0, w, h);
    else { g.fillStyle = P.bg2; g.fillRect(x0, y0, w, h); if (w >= 70) { g.fillStyle = P.dim; g.font = `600 ${Math.round(w * 0.11)}px ${P.body}`; wrapText(g, it.title, x0 + w * 0.08, y0 + h * 0.18, w * 0.84, w * 0.14, 5); } }
    if (opt.stars && it.rating != null && w >= 60) {
      const band = Math.max(18, 54 * s), gr = g.createLinearGradient(0, y0 + h - band * 1.6, 0, y0 + h);
      gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,0.85)");
      g.fillStyle = gr; g.fillRect(x0, y0 + h - band * 1.6, w, band * 1.6);
      g.fillStyle = P.acc; g.font = `600 ${Math.max(10, Math.round(30 * s))}px ${P.body}`; g.fillText(stars(it.rating), x0 + 10 * s + 2, y0 + h - 12 * s - 2);
    }
    const pill = (t, px, py) => {
      g.font = `700 ${Math.max(10, Math.round(22 * s))}px ${P.body}`;
      const ph = Math.max(14, 34 * s), pw = g.measureText(t).width + ph * 0.7;
      g.fillStyle = "rgba(0,0,0,0.72)"; rr(px, py, pw, ph, ph / 2); g.fill(); g.fillStyle = "#fff"; g.fillText(t, px + ph * 0.35, py + ph * 0.72);
      return ph;
    };
    let py = y0 + 10 * s + 2;
    if (o.dates && w >= 90) py += pill(new Date(it.date + "T12:00:00").toLocaleDateString([], { month: "short", day: "numeric" }), x0 + 10 * s + 2, py) + 6 * s;
    if (w >= 80 && (it.n > 1 || it.rewatch)) pill(it.n > 1 ? "×" + it.n : "↻", x0 + 10 * s + 2, py);
    if (opt.shelf && it.film) { const t = Math.max(10, 46 * s); g.fillStyle = P.accBg; g.beginPath(); g.moveTo(x0 + w - t, y0); g.lineTo(x0 + w, y0); g.lineTo(x0 + w, y0 + t); g.closePath(); g.fill(); }
    g.restore();
  };

  const shown = layout === "calendar" ? raw : items;
  if (!shown.length) { g.fillStyle = P.dim; g.font = `500 40px ${P.body}`; g.fillText("Nothing watched yet.", M, top + 80); }
  else if (layout === "calendar") {
    const day0 = new Date(rg.start + "T12:00:00"), dEnd = new Date(rg.end + "T12:00:00");
    const days = []; for (let d = new Date(day0); d <= dEnd; d.setDate(d.getDate() + 1)) days.push(isoDay(d));
    const byDay = new Map(); raw.forEach((w) => byDay.set(w.date, [...(byDay.get(w.date) || []), w]));
    const lead = day0.getDay(), rows = Math.ceil((lead + days.length) / 7), gap = 8, headH = 40;
    const cw = (bw - 6 * gap) / 7;
    const ch = rg.kind === "week" ? bh - headH : Math.min(cw * 1.5 + 34, (bh - headH - (rows - 1) * gap) / rows);
    const y0 = top + (bh - headH - rows * ch - (rows - 1) * gap) / 2;
    g.fillStyle = P.dim; g.font = `700 22px ${P.body}`;
    ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].forEach((d, i) => g.fillText(d, M + i * (cw + gap) + 6, y0 + 26));
    const all = days.map((d) => byDay.get(d) || []).flat();
    const ims = new Map((await loadAll(all, cw)).map((im, i) => [all[i], im]));
    days.forEach((d, i) => {
      const k = lead + i, x = M + (k % 7) * (cw + gap), y = y0 + headH + Math.floor(k / 7) * (ch + gap);
      const list = byDay.get(d) || [];
      g.fillStyle = list.length ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.025)"; rr(x, y, cw, ch, 8); g.fill();
      g.fillStyle = list.length ? P.ink : P.dim; g.font = `700 ${rg.kind === "week" ? 30 : 22}px ${P.body}`; g.fillText(String(+d.slice(8)), x + 8, y + (rg.kind === "week" ? 34 : 24));
      if (!list.length) return;
      const top2 = y + (rg.kind === "week" ? 46 : 30), room = ch - (top2 - y) - 4;
      if (rg.kind === "week") {   // a column per day: that day's films stacked
        const pw = cw - 8, ph = Math.min(pw * 1.5, (room - (list.length - 1) * 6) / list.length), w = ph / 1.5;
        list.forEach((it, j) => tile(x + (cw - w) / 2, top2 + j * (ph + 6), w, ph, it, ims.get(it)));
      } else {                    // a square per day: one poster, or two side by side, or two and "+n"
        const many = list.length > 1, pw = many ? (cw - 12) / 2 : cw - 8, ph = Math.min(pw * 1.5, room), w = ph / 1.5;
        list.slice(0, 2).forEach((it, j) => tile(x + (many ? 4 + j * (w + 4) : (cw - w) / 2), top2, w, ph, it, ims.get(it)));
        if (list.length > 2) { g.fillStyle = P.acc; g.font = `700 20px ${P.body}`; const t = "+" + (list.length - 2); g.fillText(t, x + cw - g.measureText(t).width - 8, y + 24); }
      }
    });
  } else if (layout === "contact") {
    // Strips of 35mm: sprockets top and bottom, edge numbers and dates along the edge.
    // Frame size is the smaller of what the width and the height allow, so even a whole year stays inside the card.
    const n = items.length; let L = null;
    for (let cols = 1; cols <= 40; cols++) {
      const rows = Math.ceil(n / cols), sg = rows > 8 ? 6 : 18;
      const byW = Math.min(250, (bw - 40) / cols - 6), byH = (bh - (rows - 1) * sg) / (rows * 1.9);
      const fw = Math.min(byW, byH), fh = fw * 1.5, band = fw * 0.2, sh = fh + band * 2;
      if (!L || fw > L.fw + 0.5 || (Math.abs(fw - L.fw) <= 0.5 && rows < L.rows)) L = { cols, fw, fh, band, sh, rows, sg };
    }
    const ims = await loadAll(items, L.fw);
    const y0 = top + (bh - (L.rows * L.sh + (L.rows - 1) * L.sg)) / 2;
    for (let r = 0; r < L.rows; r++) {
      const inRow = Math.min(L.cols, n - r * L.cols), sw = inRow * (L.fw + 6) + 40, sx = M + (bw - sw) / 2, sy = y0 + r * (L.sh + L.sg);
      g.fillStyle = "#0d0c0b"; g.fillRect(sx, sy, sw, L.sh);
      const hole = L.band * 0.42, step = hole * 2;
      g.fillStyle = P.bg;
      for (let hx = sx + step / 2; hx < sx + sw - hole; hx += step) { rr(hx, sy + (L.band - hole) / 2, hole, hole * 0.8, 2); g.fill(); rr(hx, sy + L.sh - L.band + (L.band - hole) / 2 + 2, hole, hole * 0.8, 2); g.fill(); }
      for (let k = 0; k < inRow; k++) {
        const i = r * L.cols + k, it = items[i], fx = sx + 20 + k * (L.fw + 6), fy = sy + L.band;
        tile(fx, fy, L.fw, L.fh, it, ims[i], { square: true, dates: false });
        if (L.fw >= 70) {
          g.fillStyle = "#e8a33a"; g.font = `600 ${Math.max(10, Math.round(L.band * 0.5))}px ui-monospace, Menlo, monospace`;
          const t = String(i + 1) + "▸" + (opt.dates ? "  " + new Date(it.date + "T12:00:00").toLocaleDateString([], { month: "short", day: "2-digit" }).toUpperCase() : "");
          g.fillText(t, fx + 2, sy + L.sh - L.band * 0.22);
        }
      }
    }
} else if (layout === "billing") {
    // Top billing: the best of the range as a one-sheet, the next four beside it, the rest along the bottom.
    const rank = items.slice().sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.date.localeCompare(a.date));
    const hero = rank[0], next = rank.slice(1, 5), rest = items.filter((it) => it !== hero && !next.includes(it));
    const hw = next.length ? 500 : 560, hh = hw * 1.5, restH = rest.length ? bh - hh - 34 : 0;
    const ims = new Map((await loadAll(rank, 240)).map((im, i) => [rank[i], im]));
    const hx = next.length ? M : M + (bw - hw) / 2, hy = top + (rest.length ? 0 : (bh - hh) / 2);
    tile(hx, hy, hw, hh, hero, ims.get(hero), { dates: opt.dates });
    if (next.length) {
      const nw = (bw - hw - 20 - 14) / 2, nh = nw * 1.5, gy = hy + (hh - (2 * nh + 14)) / 2;
      next.forEach((it, i) => tile(M + hw + 20 + (i % 2) * (nw + 14), gy + Math.floor(i / 2) * (nh + 14), nw, nh, it, ims.get(it), { dates: opt.dates }));
    }
    if (rest.length) {
      const L = collageLayout(rest.length, bw, restH), ry = hy + hh + 34 + (restH - (L.rows * L.h + (L.rows - 1) * L.gap)) / 2;
      rest.forEach((it, i) => {
        const row = Math.floor(i / L.c), col = i % L.c, inRow = Math.min(L.c, rest.length - row * L.c), rowW = inRow * L.w + (inRow - 1) * L.gap;
        tile(M + (bw - rowW) / 2 + col * (L.w + L.gap), ry + row * (L.h + L.gap), L.w, L.h, it, ims.get(it) || null, { dates: false });
      });
    }
  } else {
    const n = items.length, L = collageLayout(n, bw, bh), ims = await loadAll(items, L.w);
    const gridH = L.rows * L.h + (L.rows - 1) * L.gap, y0 = top + Math.max(0, (bh - gridH) / 2);
    items.forEach((it, i) => {
      const row = Math.floor(i / L.c), col = i % L.c, inRow = Math.min(L.c, n - row * L.c), rowW = inRow * L.w + (inRow - 1) * L.gap;
      tile(M + (bw - rowW) / 2 + col * (L.w + L.gap), y0 + row * (L.h + L.gap), L.w, L.h, it, ims[i], { dates: opt.dates });
    });
  }
  if (id === "terminal") { g.fillStyle = "rgba(0,0,0,0.16)"; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 2); }
  // Footer: the numbers, and what the corner mark means.
  const owned = items.filter((it) => it.film).length, rated = items.flatMap((it) => it.rated);
  const cap = [items.length + (items.length === 1 ? " film" : " films"), owned + " from my shelf", rated.length ? "avg " + (rated.reduce((a, b) => a + b, 0) / rated.length).toFixed(1) + "★" : null].filter(Boolean).join("  ·  ");
  g.font = `500 26px ${P.body}`;
  const legendW = opt.shelf && owned ? g.measureText("on my shelf").width + 50 : 0;
  let cf = 34; do { g.font = `600 ${cf}px ${P.body}`; cf -= 1; } while (g.measureText(cap).width > W - 2 * M - legendW - 20 && cf > 18);
  g.fillStyle = P.ink; g.fillText(cap, M, H - 52);
  if (opt.shelf && owned) {
    g.font = `500 26px ${P.body}`; const lw = g.measureText("on my shelf").width, t = 22, lx = W - M - lw;
    g.fillStyle = P.dim; g.fillText("on my shelf", lx, H - 54);
    g.fillStyle = P.accBg; g.beginPath(); g.moveTo(lx - 14 - t, H - 74); g.lineTo(lx - 14, H - 74); g.lineTo(lx - 14, H - 74 + t); g.closePath(); g.fill();
  }
  return new Promise((res) => c.toBlob(res, "image/png"));
}
function wrapText(g, text, x, y, max, lh, maxLines) {
  const words = String(text).split(/\s+/); let line = "", n = 0;
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (g.measureText(t).width > max && line) { g.fillText(line, x, y + n * lh); n++; line = w; if (n >= maxLines) return; } else line = t;
  }
  if (line && n < maxLines) g.fillText(line, x, y + n * lh);
}
export function Collage({ films, watchLog, init }) {
  const all = useMemo(() => allWatches(films, watchLog), [films, watchLog]);
  const [range, setRange] = useState(init?.range || "month");
  const [off, setOff] = useState(init?.off || 0);
  const [min, setMin] = useState(init?.range === "year" ? 4 : 0);
  const [opt, setOpt] = useState({ stars: true, dates: init?.range !== "year", shelf: true });
  const [layoutPref, setLayout] = usePref("shelf-collage-layout", "grid");
  const [lookPref, setLook] = usePref("shelf-collage-look", "");   // "" = match the app
  const [showOpts, setShowOpts] = useState(false);
  const rg = useMemo(() => ({ ...collageRange(range, off), kind: range }), [range, off]);
  const layout = layoutFits(layoutPref, range) ? layoutPref : "grid";
  const look = lookPref || appLookId();
  const items = useMemo(() => collageItems(all, rg.start, rg.end, min), [all, rg, min]);
  const raw = useMemo(() => all.filter((w) => w.date >= rg.start && w.date <= rg.end && (!min || (w.rating ?? 0) >= min)).sort((a, b) => a.date.localeCompare(b.date)), [all, rg, min]);
  const art = useWatchArt(items);
  const [url, setUrl] = useState(null);
  const [thumbs, setThumbs] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const blobRef = useRef(null);
  const missingArt = items.some((it) => !it.film && art[it.title + "|" + it.year] === undefined);
  const [waited, setWaited] = useState(false);   // wait for poster lookups, but never more than a few seconds
  useEffect(() => { const t = setTimeout(() => setWaited(true), 3500); return () => clearTimeout(t); }, []);
  const ready = !missingArt || waited;
  useEffect(() => {
    if (!ready) return;
    let dead = false; setBusy(true);
    const t = setTimeout(async () => {
      try {
        const blob = await drawCollage({ items, raw, rg, opt, art, layout, look, min });
        if (dead) return;
        blobRef.current = blob;
        setUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(blob); });
      } catch { if (!dead) setMsg("Couldn't draw the collage."); }
      if (!dead) setBusy(false);
    }, 150);
    return () => { dead = true; clearTimeout(t); };
  }, [items, raw, rg, opt, art, layout, look, min, ready]);
  // Small live previews of each layout, so you're choosing between pictures, not names.
  useEffect(() => {
    if (!ready) return;
    let dead = false;
    const t = setTimeout(async () => {
      const next = {};
      for (const [k] of COLLAGE_LAYOUTS) {
        if (!layoutFits(k, range)) continue;
        try { const b = await drawCollage({ items, raw, rg, opt, art, layout: k, look, min, sc: 0.3 }); next[k] = URL.createObjectURL(b); } catch {}
      }
      if (dead) { Object.values(next).forEach(URL.revokeObjectURL); return; }
      setThumbs((old) => { Object.values(old).forEach(URL.revokeObjectURL); return next; });
    }, 400);
    return () => { dead = true; clearTimeout(t); };
  }, [items, raw, rg, opt, art, look, range, min, ready]);
  const setR = (r) => { setRange(r); setOff(0); setMin(r === "year" ? 4 : 0); setOpt((o) => ({ ...o, dates: r !== "year" })); };
  const usable = COLLAGE_LAYOUTS.filter(([k]) => layoutFits(k, range)).map(([k]) => k);
  const swipe = useRef(null);
  const onDown = (e) => { swipe.current = { x: e.clientX, y: e.clientY }; };
  const onUp = (e) => {
    const s = swipe.current; swipe.current = null; if (!s) return;
    const dx = e.clientX - s.x; if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(e.clientY - s.y)) return;
    const i = usable.indexOf(layout), j = Math.max(0, Math.min(usable.length - 1, i + (dx < 0 ? 1 : -1)));
    if (j !== i) setLayout(usable[j]);
  };
  const share = async () => {
    const blob = blobRef.current; if (!blob) return;
    const name = "the-shelf-" + rg.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".png";
    try {
      const file = new File([blob], name, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: rg.label }); setMsg(""); return; }
      const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(u), 2000); setMsg("Saved the collage.");
    } catch (e) { setMsg(e?.name === "AbortError" ? "" : "Couldn't share it."); }
  };
  const palettes = useMemo(() => Object.fromEntries(COLLAGE_LOOKS.map(([k]) => [k, lookPalette(k)])), []);
  const appLook = appLookId();
  const tog = (k) => setOpt((o) => ({ ...o, [k]: !o[k] }));
  const many = items.length > 120;
  return (
    <div className="page collage">
      <div className="page-head"><h1>Collage</h1></div>
      <div className="seg" role="tablist" aria-label="Range">
        {[["week", "Week"], ["month", "Month"], ["year", "Year"]].map(([k, l]) => <button key={k} role="tab" aria-selected={range === k} className={range === k ? "on" : ""} onClick={() => setR(k)}>{l}</button>)}
      </div>
      <div className="collage-nav">
        <button className="icon-btn" onClick={() => setOff(off - 1)} aria-label="Earlier"><Icon d={I.back} size={18} sw={2.4} /></button>
        <span className="tnum">{rg.label}</span>
        <button className="icon-btn" onClick={() => setOff(off + 1)} disabled={off >= 0} aria-label="Later" style={{ transform: "scaleX(-1)" }}><Icon d={I.back} size={18} sw={2.4} /></button>
      </div>
      <div className="chips collage-chips">
        {[[0, "Everything"], [4, "4★ and up"], [5, "5★ only"]].map(([m, l]) => <button key={m} className={"chip" + (min === m ? " on" : "")} onClick={() => setMin(m)}>{l}</button>)}
        <button className={"chip" + (showOpts ? " on" : "")} aria-expanded={showOpts} onClick={() => setShowOpts(!showOpts)}>Options</button>
      </div>
      {showOpts && (
        <div className="chips collage-chips" aria-label="Show on the posters">
          <span className="muted" style={{ fontSize: 13 }}>Show</span>
          {[["stars", "Stars"], ["dates", "Dates"], ["shelf", "Shelf mark"]].map(([k, l]) => <button key={k} className={"chip" + (opt[k] ? " on" : "")} aria-pressed={opt[k]} onClick={() => tog(k)}>{l}</button>)}
        </div>
      )}
      <div className={"collage-preview" + (busy ? " busy" : "")} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => (swipe.current = null)}>
        {url ? <img src={url} alt={`Collage of ${items.length} films, ${rg.label}`} draggable={false} /> : <div className="collage-wait muted">Finding posters…</div>}
      </div>
      {many && min < 5 && layout !== "calendar" && <p className="muted" style={{ fontSize: 13, margin: 0 }}>{items.length} films is a lot of confetti at phone size. {min ? "“5★ only”" : "“4★ and up”"} makes a better picture.</p>}
      <div className="section-label caps">Layout</div>
      <div className="collage-layouts" role="radiogroup" aria-label="Layout">
        {COLLAGE_LAYOUTS.map(([k, l]) => {
          const ok = layoutFits(k, range);
          return (
            <button key={k} role="radio" aria-checked={layout === k} disabled={!ok} className={"collage-thumb" + (layout === k ? " on" : "")} onClick={() => setLayout(k)}>
              <span className="collage-thumb-img">{ok && thumbs[k] ? <img src={thumbs[k]} alt="" /> : null}</span>
              <span>{l}</span>{!ok && <small>Week &amp; month</small>}
            </button>
          );
        })}
      </div>
      <div className="section-label caps">Look</div>
      <div className="collage-looks" role="radiogroup" aria-label="Look">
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
      <button className="btn btn-primary" style={{ height: 48 }} disabled={!url || busy || !items.length} onClick={share}>Share collage</button>
      {msg && <span className="muted" style={{ fontSize: 13 }}>{msg}</span>}
    </div>
  );
}
