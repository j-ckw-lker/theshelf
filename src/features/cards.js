// Share card designs drawn with the canvas kit (components/sharecard.js): the year's one-sheet and double-feature bills.
import { cardCanvas, cardPoster, alpha, gridCells } from "../components/sharecard.js";
import { runtimeLabel } from "../lib.js";

// A poster blurred the way every browser can (Safari's canvas has no filter): drawn tiny, then stretched back up.
function soft(im, w, h, k = 24) {
  const t = document.createElement("canvas"); t.width = Math.max(2, Math.round(w / k)); t.height = Math.max(2, Math.round(h / k));
  const tg = t.getContext("2d"); tg.drawImage(im, 0, 0, t.width, t.height);
  return t;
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
export async function drawYear(st, yr, { look, size = "post", layout = "onesheet", posters = [], min = 0, sc = 1 }) {
  const W = 1080, H = size === "story" ? 1920 : 1350;
  const K = await cardCanvas(look, W, H, sc), { g, P } = K;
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
  g.fillStyle = P.acc; g.font = `700 30px ${P.body}`; K.spaced("THE SHELF PRESENTS", W / 2, y, 8, "center");
  y += story ? 250 : 230;
  g.fillStyle = P.ink; K.shrink(yr, (s) => `800 ${s}px ${P.disp}`, story ? 300 : 270, W - 120);
  g.textAlign = "center"; g.fillText(yr, W / 2, y); g.textAlign = "left";
  y += 66;
  g.fillStyle = P.ink; g.font = `600 34px ${P.body}`; K.spaced("MY YEAR IN FILM", W / 2, y, 10, "center");
  // The headline numbers: watches, films, hours, average.
  y += story ? 150 : 120;
  const big = [[String(st.watches), st.watches === 1 ? "WATCH" : "WATCHES"], [String(st.unique), st.unique === 1 ? "FILM" : "FILMS"],
    st.hours ? [String(st.hours), "HOURS"] : null,
    // With the wall filtered to 4★+ or 5★, an average beside it reads as the filter's: count the first-time watches instead.
    wall && min ? [String(st.firsts), "FIRST-TIME"] : [st.avg != null ? st.avg.toFixed(1) + "★" : "–", "AVERAGE"]].filter(Boolean);
  const col = big.length === 4 ? 248 : 320;
  big.forEach(([v, l], i) => {
    const cx = W / 2 + (i - (big.length - 1) / 2) * col;
    g.fillStyle = P.ink; K.shrink(v, (z) => `800 ${z}px ${P.disp}`, big.length === 4 ? (story ? 92 : 82) : (story ? 104 : 92), col - 24);
    g.textAlign = "center"; g.fillText(v, cx, y); g.textAlign = "left";
    g.fillStyle = P.acc; g.font = `700 ${big.length === 4 ? 21 : 24}px ${P.body}`; K.spaced(l, cx, y + 44, big.length === 4 ? 4 : 5, "center");
  });
  // Billing block.
  y += story ? 180 : 140;
  g.fillStyle = P.rule; g.fillRect(140, y - 70, W - 280, 2);
  const dir = st.dirs[0];
  // First-time watches sit in the billing block, unless a filtered wall already shows them up top (Jack: no decade).
  const lines = [
    [dir && `MOST WATCHED DIRECTOR ${dir[0].toUpperCase()}`, `BUSIEST MONTH ${st.busiest.label.toUpperCase()}`].filter(Boolean).join(" · "),
    [st.streak > 1 && `${st.streak} DAYS IN A ROW`, `${st.rewatches} REWATCHES`].filter(Boolean).join(" · "),
    !(wall && min) && `${st.firsts} FIRST-TIME WATCHES`,
  ].filter(Boolean);
  billing(K, lines, W / 2, y, { size: story ? 34 : 30, lh: story ? 50 : 44, max: W - 160 });
  if (story) {   // the year month by month, as a row of bars
    y += 170;
    const bw = 52, bg2 = 20, x0 = (W - 12 * bw - 11 * bg2) / 2, hMax = 120, top = Math.max(1, ...st.months.map((m) => m.n));
    st.months.forEach((m, i) => {
      const h = Math.max(4, (m.n / top) * hMax), x = x0 + i * (bw + bg2);
      g.fillStyle = m === st.busiest ? P.accBg : alpha(P.ink, 0.22); K.rr(x, y + hMax - h, bw, h, 6); g.fill();
      g.fillStyle = P.dim; g.font = `700 22px ${P.body}`; g.textAlign = "center"; g.fillText(m.label[0], x + bw / 2, y + hMax + 36); g.textAlign = "left";
    });
  }
  const foot = "THE SHELF" + (wall && min ? " · POSTERS " + (min === 5 ? "5★ ONLY" : min + "★ AND UP") : "");
  g.fillStyle = P.dim; g.font = `600 22px ${P.body}`; K.spaced(foot, W / 2, H - 60, 8, "center");
  return K.blob();
}

// ── Double features ─────────────────────────────────────────────────────────
// night: { a, b, title, reasons: [text], start: "7:40 PM", total: minutes, brk: minutes }
export const DOUBLE_LAYOUTS = [["bill", "Double bill"], ["marquee", "Marquee"]];
export async function drawDouble(night, { look, size = "post", layout = "bill", sc = 1 }) {
  const W = 1080, H = size === "story" ? 1920 : 1350, story = size === "story";
  const K = await cardCanvas(look, W, H, sc), { g, P } = K;
  const { a, b } = night;
  const [ia, ib] = await Promise.all([a, b].map((f) => (f.posterPath ? cardPoster(f.posterPath, 500) : null)));
  const name = night.title || "Double feature";
  const when = [night.start && "STARTS " + night.start, night.total && runtimeLabel(night.total).toUpperCase() + (night.brk ? " WITH A " + night.brk + "-MINUTE INTERMISSION" : " BACK TO BACK")].filter(Boolean).join(" · ");
  if (layout === "marquee") {
    // Both posters, softened, behind a lit marquee sign with the titles in letterboard type.
    [ia, ib].forEach((im, i) => { if (im) { g.save(); g.globalAlpha = 0.9; g.drawImage(soft(im, W / 2, H), i * W / 2, 0, W / 2, H); g.restore(); } });
    g.fillStyle = alpha(P.bg, 0.55); g.fillRect(0, 0, W, H);
    const mx = 70, mw = W - 140, mh = story ? 980 : 820, my = (H - mh) / 2 - (story ? 60 : 20);
    g.fillStyle = "#0d0c0b"; K.rr(mx, my, mw, mh, 26); g.fill();
    // Bulbs round the edge.
    g.fillStyle = P.accBg;
    const bulb = (x, y) => { g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); };
    for (let x = mx + 34; x <= mx + mw - 30; x += 46) { bulb(x, my + 28); bulb(x, my + mh - 28); }
    for (let y = my + 74; y <= my + mh - 70; y += 46) { bulb(mx + 28, y); bulb(mx + mw - 28, y); }
    g.save(); g.shadowColor = alpha(P.accBg, 0.7); g.shadowBlur = 22;
    g.fillStyle = P.accBg; g.font = `700 30px ${P.body}`; K.spaced(story ? "TONIGHT · DOUBLE FEATURE" : "TONIGHT ONLY", W / 2, my + 108, 10, "center");
    g.restore();
    // White letterboard rows.
    const board = (t, y, s) => { g.fillStyle = "#f4efe6"; const sz = K.shrink(t, (z) => `800 ${z}px ${P.disp}`, s, mw - 150); g.textAlign = "center"; g.fillText(t, W / 2, y); g.textAlign = "left"; return sz; };
    const rowH = story ? 170 : 140;
    let y = my + (story ? 290 : 250);
    g.strokeStyle = "rgba(255,255,255,0.12)"; g.lineWidth = 2;
    for (let i = 0; i < 4; i++) { const ly = y + 30 + i * rowH - rowH; g.beginPath(); g.moveTo(mx + 70, ly); g.lineTo(mx + mw - 70, ly); g.stroke(); }
    board(a.name.toUpperCase(), y, story ? 120 : 104);
    g.fillStyle = P.accBg; g.font = `italic 700 ${story ? 64 : 56}px ${P.disp}`; g.textAlign = "center"; g.fillText("plus", W / 2, y + rowH * 0.78); g.textAlign = "left";
    board(b.name.toUpperCase(), y + rowH * 1.62, story ? 120 : 104);
    g.fillStyle = "rgba(244,239,230,0.7)"; g.font = `600 26px ${P.body}`;
    const yrs = `${a.year}${a.runtime ? " · " + runtimeLabel(a.runtime) : ""}   /   ${b.year}${b.runtime ? " · " + runtimeLabel(b.runtime) : ""}`;
    K.spaced(yrs, W / 2, y + rowH * 1.62 + 70, 3, "center");
    if (night.title) { g.fillStyle = P.accBg; g.font = `italic 600 44px ${P.disp}`; g.textAlign = "center"; g.fillText(K.fit(night.title, mw - 160), W / 2, my + mh - 150); g.textAlign = "left"; }
    g.fillStyle = "rgba(244,239,230,0.75)"; g.font = `600 24px ${P.body}`; K.spaced(K.fit(when, mw - 160), W / 2, my + mh - 80, 3, "center");
    g.fillStyle = P.ink; g.font = `600 22px ${P.body}`; K.spaced("THE SHELF", W / 2, H - 56, 8, "center");
    return K.blob();
  }
  // Double bill: the two one-sheets side by side, numbered, with the program's name above and the night below.
  const pw = story ? 460 : 440, ph = pw * 1.5, gap = 60, x0 = (W - 2 * pw - gap) / 2;
  const blockH = 100 + 70 + ph + 190 + (night.reasons?.length ? 70 : 0) + 10;   // eyebrow to the night line
  let y = story ? Math.round((H - blockH) / 2) : 110;
  g.fillStyle = P.acc; g.font = `700 28px ${P.body}`; K.spaced("A DOUBLE FEATURE", W / 2, y, 9, "center");
  y += 100;
  g.fillStyle = P.ink; K.shrink(name, (s) => `800 ${s}px ${P.disp}`, story ? 110 : 92, W - 140);
  g.textAlign = "center"; g.fillText(name, W / 2, y); g.textAlign = "left";
  const py = y + 70;
  [[a, ia], [b, ib]].forEach(([f, im], i) => {
    const x = x0 + i * (pw + gap);
    g.save(); g.shadowColor = "rgba(0,0,0,0.35)"; g.shadowBlur = 40; g.shadowOffsetY = 16; g.fillStyle = P.bg2; K.rr(x, py, pw, ph, 14); g.fill(); g.restore();
    K.poster(im, x, py, pw, ph, 14, f.name);
    // Running order.
    g.fillStyle = P.accBg; g.beginPath(); g.arc(x + 44, py + 44, 28, 0, Math.PI * 2); g.fill();
    g.fillStyle = P.bg; g.font = `800 32px ${P.body}`; g.textAlign = "center"; g.fillText(String(i + 1), x + 44, py + 56); g.textAlign = "left";
    g.fillStyle = P.ink; g.font = `700 40px ${P.disp}`;
    const lines = K.wrap(f.name, x, py + ph + 64, pw, 46, 2);
    g.fillStyle = P.dim; g.font = `500 28px ${P.body}`; g.fillText([f.year, runtimeLabel(f.runtime)].filter(Boolean).join(" · "), x, py + ph + 64 + lines * 46 + 4);
  });
  // The ampersand between them.
  const ay = py + ph / 2;
  g.fillStyle = P.bg; g.beginPath(); g.arc(W / 2, ay, 50, 0, Math.PI * 2); g.fill();
  g.fillStyle = P.acc; g.font = `italic 700 72px ${P.disp}`; g.textAlign = "center"; g.fillText("&", W / 2, ay + 25); g.textAlign = "left";
  let fy = py + ph + 190;
  if (night.reasons?.length) {
    g.fillStyle = P.ink; g.font = `italic 500 36px ${P.disp}`; g.textAlign = "center";
    g.fillText(K.fit(night.reasons.slice(0, 2).join(" · ").replace(/^\w/, (c) => c.toUpperCase()), W - 160), W / 2, fy); g.textAlign = "left";
    fy += 70;
  }
  g.fillStyle = P.rule; g.fillRect(140, fy - 36, W - 280, 2);
  g.fillStyle = P.acc; g.font = `700 24px ${P.body}`; K.spaced(K.fit(when, W - 160), W / 2, fy + 10, 4, "center");
  g.fillStyle = P.dim; g.font = `600 22px ${P.body}`; K.spaced("THE SHELF", W / 2, H - 56, 8, "center");
  return K.blob();
}
