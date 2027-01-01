// Share card designs drawn with the canvas kit (components/sharecard.js): the year's one-sheet and double-feature bills.
import { cardCanvas, cardHeight, cardPoster, alpha, gridCells } from "../components/sharecard.js";
import { readable } from "../theme/card-accents.js";
import { counted, runtimeLabel } from "../lib.js";

// A poster filling a box (cropped, never stretched), blurred the way every browser can (Safari's canvas has no filter): shrunk to
// a few pixels, then doubled back up, each pass smoothing the last. One big stretch would leave the pixels showing as squares.
function drawSoft(g, im, x, y, w, h) {
  const canvas = (cw, ch, src, ...crop) => { const c = document.createElement("canvas"); c.width = cw; c.height = ch; const cg = c.getContext("2d"); cg.imageSmoothingQuality = "high"; cg.drawImage(src, ...crop, 0, 0, cw, ch); return c; };
  const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, k = Math.min(iw / w, ih / h), sw = w * k, sh = h * k;
  let c = canvas(Math.round(w / 4), Math.round(h / 4), im, (iw - sw) / 2, (ih - sh) / 2, sw, sh);
  const step = (f) => canvas(Math.max(2, Math.round(c.width * f)), Math.max(2, Math.round(c.height * f)), c, 0, 0, c.width, c.height);
  while (c.width > 16) c = step(0.5);
  while (c.width < w / 2) c = step(2);
  g.drawImage(c, x, y, w, h);
}
// A column of centered rows: each is measured as it's added, so the whole block's height is known before anything is drawn.
function column(K, cx) {
  const { g } = K, rows = []; let h = 0;
  const col = {
    get h() { return h; },
    gap(n) { h += n; return col; },
    add(n, draw) { const at = h; rows.push((y) => draw(y + at)); h += n; return col; },
    // A line of type, as tall as its capitals. sp: letter spacing. glow: a color to light it with.
    text(t, font, color, { sp = 0, glow } = {}) {
      g.font = font; const cap = g.measureText("H").actualBoundingBoxAscent;
      return col.add(cap, (y) => {
        g.save(); g.font = font; g.fillStyle = color; if (glow) { g.shadowColor = glow; g.shadowBlur = 22; }
        if (sp) K.spaced(t, cx, y + cap, sp, "center"); else K.center(t, cx, y + cap);
        g.restore();
      });
    },
    rule(w, color) { return col.add(2, (y) => { g.fillStyle = color; g.fillRect(cx - w / 2, y, w, 2); }); },
    draw(y) { rows.forEach((r) => r(y)); },
  };
  return col;
}
// Condensed caps, the way a poster's billing block is set: the look's body type squeezed horizontally.
function billing(K, lines, cx, y, { size = 30, lh = 40, squeeze = 0.74, max = 900, color } = {}) {
  const { g, P } = K;
  g.save(); g.fillStyle = color || P.dim; g.font = `600 ${size}px ${P.body}`;
  lines.forEach((t, i) => {
    const w = g.measureText(t).width + (t.length - 1) * 2, sq = Math.min(squeeze, max / w);
    g.save(); g.translate(cx, y + i * lh); g.scale(sq, 1); K.spaced(t, 0, 0, 2, "center"); g.restore();
  });
  g.restore();
}

// ── The year in review ──────────────────────────────────────────────────────
// "onesheet": a bleed of the year's posters (most watched first) fading into the look's background, the year huge and
// a billing block of the numbers. "wall": the same type over a dimmed wall of every poster (or only the 4★+ / 5★ ones).
const SHEET_COLS = 5, SHEET_ROWS = 3;
export const SHEET_POSTERS = SHEET_COLS * SHEET_ROWS;   // how many films the one sheet shows
export const YEAR_LAYOUTS = [["onesheet", "One sheet"], ["wall", "Poster wall"]];
export async function drawYear(st, yr, { style, size = "post", layout = "onesheet", posters = [], min = 0, sc = 1 }) {
  const W = 1080, H = cardHeight(size);
  const K = await cardCanvas(style, W, H, sc), { g, P } = K;
  const story = size === "story", wall = layout === "wall", band = story ? 820 : 700;
  if (wall) {
    if (posters.length) {
      const cells = gridCells(posters.length, 0, 0, W, H, undefined, 4), ims = await K.posters(posters.map((p) => p.path), Math.min(cells[0].w, 342));
      cells.forEach((c, i) => K.poster(ims[i], c.x, c.y, c.w, c.h));
    }
    const veil = g.createLinearGradient(0, 0, 0, H);
    veil.addColorStop(0, alpha(P.bg, 0.86)); veil.addColorStop(0.5, alpha(P.bg, 0.8)); veil.addColorStop(1, alpha(P.bg, 0.92));
    g.fillStyle = veil; g.fillRect(0, 0, W, H);
  } else {
    // The mosaic: rows of posters running off both edges.
    const cols = SHEET_COLS, gap = 8, pw = (W + 120 - (cols - 1) * gap) / cols, ph = pw * 1.5;
    const n = Math.min(posters.length, SHEET_POSTERS), ims = await K.posters(posters.slice(0, n).map((p) => p.path), pw);
    for (let i = 0; i < SHEET_POSTERS && n; i++) {
      const r = Math.floor(i / cols), c = i % cols, x = -60 + c * (pw + gap), y = -40 + r * (ph + gap);
      K.poster(ims[i % n], x, y, pw, ph);
    }
    const fade = g.createLinearGradient(0, band * 0.25, 0, band + 40);
    fade.addColorStop(0, alpha(P.bg, 0)); fade.addColorStop(0.5, alpha(P.bg, 0.55)); fade.addColorStop(0.8, alpha(P.bg, 0.92)); fade.addColorStop(1, P.bg);
    g.fillStyle = fade; g.fillRect(0, 0, W, band + 41);
    g.fillStyle = P.bg; g.fillRect(0, band + 40, W, H - band - 40);
  }
  // Title block (on the wall it sits in the middle of the card).
  let y = wall ? (story ? 470 : 330) : band - (story ? 40 : 110);
  y += story ? 250 : 230;
  g.fillStyle = P.ink; K.shrink(yr, (s) => K.disp(s), story ? 300 : 270, W - 120);
  K.center(yr, W / 2, y);
  y += 66;
  g.fillStyle = P.acc; g.font = `600 34px ${P.body}`; K.spaced("MY YEAR IN FILM", W / 2, y, 10, "center");
  // The headline numbers: watches, hours, average (Jack: no film count, watches is enough).
  y += story ? 150 : 120;
  const big = [[String(st.watches), st.watches === 1 ? "WATCH" : "WATCHES"],
    st.hours ? [String(st.hours), "HOURS"] : null,
    // With the wall filtered to 4★+ or 5★, an average beside it reads as the filter's: count the first-time watches instead.
    wall && min ? [String(st.firsts), "FIRST-TIME"] : [st.avg != null ? st.avg.toFixed(1) + "★" : "–", "AVERAGE"]].filter(Boolean);
  const col = 320;
  big.forEach(([v, l], i) => {
    const cx = W / 2 + (i - (big.length - 1) / 2) * col;
    g.fillStyle = P.ink; K.shrink(v, (z) => K.disp(z), story ? 104 : 92, col - 24);
    const digits = v.replace("★", ""), x = cx - g.measureText(v).width / 2;   // the average's star takes the accent
    g.fillText(digits, x, y);
    g.fillStyle = P.acc; if (digits !== v) g.fillText("★", x + g.measureText(digits).width, y);
    g.font = `700 24px ${P.body}`; K.spaced(l, cx, y + 44, 5, "center");
  });
  // Billing block.
  y += story ? 180 : 140;
  g.fillStyle = P.rule; g.fillRect(140, y - 70, W - 280, 2);
  // What the watches were (new or again), the film seen again most, who was in them, and when; the story's months follow on from the last.
  // First-time watches sit here unless a filtered wall already shows them up top. Jack: no decade, no streak, an actor rather than a director.
  const lines = [
    [!(wall && min) && counted(st.firsts, "FIRST-TIME WATCH", "FIRST-TIME WATCHES"), counted(st.rewatches, "REWATCH", "REWATCHES")],
    [st.mostRe && `MOST REWATCHED FILM ${st.mostRe.title.toUpperCase()}`],
    [st.actor && `MOST WATCHED ACTOR ${st.actor.name.toUpperCase()}`, `BUSIEST MONTH ${st.busiest.label.toUpperCase()}`],
  ].map((l) => l.filter(Boolean).join(" · ")).filter(Boolean);
  billing(K, lines, W / 2, y, { size: story ? 34 : 30, lh: story ? 50 : 44, max: W - 160 });
  if (story) {   // the year month by month, as a row of bars
    y += 170;
    const bw = 52, bg2 = 20, x0 = (W - 12 * bw - 11 * bg2) / 2, hMax = 120, top = Math.max(1, ...st.months.map((m) => m.n));
    st.months.forEach((m, i) => {
      const h = Math.max(4, (m.n / top) * hMax), x = x0 + i * (bw + bg2);
      g.fillStyle = m === st.busiest ? P.accBg : alpha(P.ink, 0.22); K.rr(x, y + hMax - h, bw, h, 6); g.fill();
      g.fillStyle = P.dim; g.font = `700 22px ${P.body}`; K.center(m.label[0], x + bw / 2, y + hMax + 36);
    });
  }
  if (wall && min) { g.fillStyle = P.dim; g.font = `600 22px ${P.body}`; K.spaced("POSTERS " + (min === 5 ? "5★ ONLY" : min + "★ AND UP"), W / 2, H - 60, 8, "center"); }
  return K.blob();
}

// ── Double features ─────────────────────────────────────────────────────────
// night: { a, b, title, reasons: [text], start: "7:40 PM", total: minutes, brk: minutes }
// Both cards are columns measured before they're drawn, so a long title makes the block taller instead of running into the next line.
export const DOUBLE_LAYOUTS = [["bill", "Double bill"], ["marquee", "Marquee"]];
const SIGN = "#0d0c0b", LETTERS = "#f4efe6";   // the marquee's board and letters, the same in every look
export async function drawDouble(night, { style, size = "post", layout = "bill", sc = 1 }) {
  const W = 1080, H = cardHeight(size), story = size === "story";
  const K = await cardCanvas(style, W, H, sc);
  const films = [night.a, night.b];
  const ims = await Promise.all(films.map((f) => (f.posterPath ? cardPoster(f.posterPath, 500) : null)));
  const facts = films.map((f) => [f.year, f.runtime && runtimeLabel(f.runtime)].filter(Boolean).join(" · "));
  const start = night.start && "STARTS " + night.start;
  const length = night.total && runtimeLabel(night.total).toUpperCase() + (night.brk ? " WITH A " + night.brk + "-MINUTE INTERMISSION" : " BACK TO BACK");
  (layout === "marquee" ? drawMarquee : drawBill)(K, { night, ims, facts, start, length, story });
  return K.blob();
}

// Marquee: both posters, softened, behind a lit sign with the titles in letterboard type.
function drawMarquee(K, { night, ims, facts, start, length, story }) {
  const { g, P, W, H } = K, cx = W / 2;
  ims.forEach((im, i) => im && drawSoft(g, im, i * cx, 0, cx, H));
  g.fillStyle = alpha(P.bg, 0.55); g.fillRect(0, 0, W, H);
  const mw = W - 140, mx = 70, inner = mw - 170, lit = readable(P.accBg, SIGN), quiet = alpha(LETTERS, 0.72), line = alpha(LETTERS, 0.16);
  const body = (weight) => (s) => `${weight} ${s}px ${P.body}`;
  const type = K.titles([night.a, night.b].map((f) => f.name.toUpperCase()), (s) => K.disp(s), inner, story ? [[1, 120, 76], [2, 104, 60], [3, 72, 32]] : [[1, 104, 68], [2, 88, 54], [3, 60, 30]]);
  const col = column(K, cx), small = story ? 30 : 26, air = story ? 1.35 : 1;
  const film = (i) => {
    type.lines[i].forEach((t, n) => { if (n) col.gap(type.size * 0.36); col.text(t, K.disp(type.size), LETTERS); });
    if (facts[i]) col.gap(30 * air).text(facts[i], body(600)(small), quiet, { sp: 3 });
  };
  col.text(story ? "TONIGHT · DOUBLE FEATURE" : "TONIGHT ONLY", body(700)(30), lit, { sp: 10, glow: alpha(lit, 0.7) }).gap(34 * air).rule(inner, line).gap(56 * air);
  film(0);
  // "plus", with a rule running out to either side.
  const plus = K.disp(story ? 60 : 52, 700, "italic");
  col.gap(46 * air).add(40, (y) => {
    g.font = plus; g.fillStyle = lit; K.center("plus", cx, y + 32);
    const half = g.measureText("plus").width / 2 + 34; g.fillStyle = line;
    g.fillRect(cx - inner / 2, y + 20, inner / 2 - half, 2); g.fillRect(cx + half, y + 20, inner / 2 - half, 2);
  }).gap(46 * air);
  film(1);
  const foot = [start, length].filter(Boolean);
  if (night.title || foot.length) col.gap(56 * air).rule(inner, line).gap(40 * air);
  if (night.title) { const s = K.shrink(night.title, (z) => K.disp(z, 600, "italic"), story ? 52 : 44, inner); col.text(night.title, K.disp(s, 600, "italic"), lit).gap(foot.length ? 34 * air : 0); }
  foot.forEach((t, i) => { const s = K.shrink(t, body(600), small, inner, 18, 3); col.gap(i ? 22 * air : 0).text(t, body(600)(s), i || !start ? quiet : LETTERS, { sp: 3 }); });
  // The sign is as tall as what's on it.
  const pad = 96 * air, mh = col.h + pad * 2, my = (H - mh) / 2;
  g.fillStyle = SIGN; K.rr(mx, my, mw, mh, 26); g.fill();
  // Bulbs evenly round the edge, one on every corner.
  const inset = 30, bw = mw - inset * 2, bh = mh - inset * 2, across = Math.round(bw / 46), down = Math.round(bh / 46);
  const bulb = (x, y) => { g.beginPath(); g.arc(mx + inset + x, my + inset + y, 9, 0, Math.PI * 2); g.fill(); };
  g.fillStyle = lit;
  for (let i = 0; i <= across; i++) { bulb((i / across) * bw, 0); bulb((i / across) * bw, bh); }
  for (let i = 1; i < down; i++) { bulb(0, (i / down) * bh); bulb(bw, (i / down) * bh); }
  col.draw(my + pad);
}

// Double bill: the two one-sheets side by side in running order, the night's name and what links them above, the plan below.
function drawBill(K, { night, ims, facts, start, length, story }) {
  const { g, P, W, H } = K, cx = W / 2, pw = story ? 470 : 440, ph = pw * 1.5, gap = story ? 40 : 60, x0 = (W - 2 * pw - gap) / 2, wide = 2 * pw + gap;
  const air = story ? 1.4 : 1, films = [night.a, night.b];
  const col = column(K, cx);
  // With no name of its own the card's heading already says "Double feature", so the label over it would only repeat it.
  if (night.title) col.text("A DOUBLE FEATURE", `700 28px ${P.body}`, P.acc, { sp: 9 }).gap(34 * air);
  const name = night.title || "Double feature";
  const head = K.titles([name], (s) => K.disp(s), wide, story ? [[1, 116, 72], [2, 84, 40]] : [[1, 96, 64], [2, 68, 40]]);
  head.lines[0].forEach((t, n) => col.gap(n ? head.size * 0.36 : 0).text(t, K.disp(head.size), P.ink));
  if (night.reasons?.length) {
    const why = night.reasons.slice(0, 2).join(" · ").replace(/^\w/, (c) => c.toUpperCase());
    col.gap(38 * air).text(why, K.disp(K.shrink(why, (s) => K.disp(s, 500, "italic"), story ? 42 : 38, wide, 24), 500, "italic"), P.acc);
  }
  col.gap(56 * air).add(ph, (y) => {
    films.forEach((f, i) => {
      const x = x0 + i * (pw + gap);
      g.save(); g.shadowColor = "rgba(0,0,0,0.35)"; g.shadowBlur = 40; g.shadowOffsetY = 16; g.fillStyle = P.bg2; K.rr(x, y, pw, ph, 14); g.fill(); g.restore();
      K.poster(ims[i], x, y, pw, ph, 14, f.name);
    });
    // The ampersand between them.
    g.fillStyle = P.bg; g.beginPath(); g.arc(cx, y + ph / 2, 50, 0, Math.PI * 2); g.fill();
    g.fillStyle = P.acc; g.font = K.disp(72, 700, "italic"); K.center("&", cx, y + ph / 2 + 25);
  });
  // Each film's title and facts, centered under its poster. The taller of the two sets the height.
  const type = K.titles(films.map((f) => f.name), (s) => K.disp(s, 700), pw, story ? [[1, 46, 36], [2, 42, 34], [3, 34, 26]] : [[1, 40, 34], [2, 38, 32], [3, 32, 24]]);
  const captions = films.map((f, i) => {
    const c = column(K, x0 + i * (pw + gap) + pw / 2);
    type.lines[i].forEach((t, n) => c.gap(n ? type.size * 0.5 : 0).text(t, K.disp(type.size, 700), P.ink));
    return facts[i] ? c.gap(24).text(facts[i], `500 28px ${P.body}`, P.dim) : c;
  });
  col.gap(44).add(Math.max(...captions.map((c) => c.h)), (y) => captions.forEach((c) => c.draw(y)));
  const when = [start, length].filter(Boolean).join(" · ");
  if (when) col.gap(50 * air).rule(wide, P.rule).gap(38 * air).text(when, `700 ${K.shrink(when, (s) => `700 ${s}px ${P.body}`, story ? 28 : 26, wide, 16, 3)}px ${P.body}`, P.acc, { sp: 3 });
  col.draw((H - col.h) / 2);
}
