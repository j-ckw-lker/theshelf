// Store mode helpers: read a disc's barcode, turn the retail title into a film title, and find it on your shelf.
import { LABEL_PATTERNS } from "./lib.js";

// "Thief (The Criterion Collection) [4K UHD + Blu-ray]" -> { title: "Thief", format: "4K", label: "Criterion" }
export function cleanRetailTitle(raw = "") {
  const t = String(raw);
  const low = t.toLowerCase();
  const format = /\b4k\b|uhd|ultra hd/.test(low) ? "4K" : /blu.?ray|\bbd\b/.test(low) ? "Blu-ray" : /\bdvd\b/.test(low) ? "DVD" : "";
  const lab = LABEL_PATTERNS.find(([re]) => re.test(low));
  let title = t
    .replace(/\[[^\]]*\]|\([^)]*\)|\{[^}]*\}/g, " ")                    // [Blu-ray], (Criterion Collection)
    .replace(/\s[-–:|]\s.*$/, "")                                        // "Thief - Criterion 4K" -> "Thief"
    .replace(/\b(4k|uhd|ultra hd|blu.?ray|dvd|digital|steelbook|limited edition|special edition|collector'?s edition|director'?s cut|widescreen|region (a|b|free)|\d+-?disc|combo pack)\b/gi, " ")
    .replace(/\bthe criterion collection\b|\bcriterion\b|\barrow( video)?\b|\bvinegar syndrome\b|\bkino lorber\b|\bshout( factory)?\b|\bscream factory\b/gi, " ")
    .replace(/[+&,/]+\s*$/, "").replace(/\s+/g, " ").trim();
  // Any boutique or studio label name left in the title ("... Indicator", "... Eureka Masters of Cinema") comes out too.
  LABEL_PATTERNS.forEach(([re]) => { title = title.replace(new RegExp(re.source, "gi"), " "); });
  title = title.replace(/\s+/g, " ").replace(/[\s:-]+$/, "").trim() || t.trim();
  const pkg = [/steel ?book/.test(low) && "steelbook", /limited/.test(low) && "limited", /collector/.test(low) && "collector's"].filter(Boolean);
  return { title, format, label: lab ? lab[1] : "", pkg };
}
// An edition line the app's copy parser understands ("Criterion 4K steelbook"), so a scanned disc arrives with its copy filled in.
export const editionFrom = ({ label = "", format = "", pkg = [] } = {}) => [label, format, ...pkg].filter(Boolean).join(" ");

const norm = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ").replace(/^(the|a|an) /, "").replace(/\s+/g, " ").trim();
const words = (s) => new Set(norm(s).split(" ").filter(Boolean));
function similarity(a, b) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (y.startsWith(x + " ") || x.startsWith(y + " ")) return 0.85; // "alien" vs "alien director's cut"
  const A = words(a), B = words(b);
  const n = [...A].filter((w) => B.has(w)).length;
  return n / Math.max(A.size, B.size);
}

// Best match among owned films and wants; null if nothing is close enough to trust.
export function findOnShelf(title, films, wants = []) {
  let best = null;
  films.forEach((f) => { const s = similarity(title, f.name); if (!best || s > best.score) best = { kind: "owned", film: f, score: s }; });
  wants.filter((w) => !w.bought).forEach((w) => { const s = similarity(title, w.film) - 0.01; if (!best || s > best.score) best = { kind: "want", want: w, score: s }; });
  return best && best.score >= 0.8 ? best : null;
}
export const FORMAT_RANK = { DVD: 1, "Blu-ray": 2, "4K": 3 };

// Camera scanning. Uses the browser's own barcode reader where there is one (Chrome); otherwise loads ZXing
// (only when you open the scanner). Returns a stop() function.
export async function startScanner(video, onCode) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
  video.srcObject = stream;
  video.setAttribute("playsinline", "");
  await video.play().catch(() => {});
  let stopped = false, raf = 0, controls = null;
  const stop = () => { stopped = true; cancelAnimationFrame(raf); controls?.stop?.(); stream.getTracks().forEach((t) => t.stop()); };
  const done = (code) => { if (stopped) return; stop(); onCode(code); };
  if ("BarcodeDetector" in window) {
    const det = new window.BarcodeDetector({ formats: ["upc_a", "upc_e", "ean_13", "ean_8"] });
    const tick = async () => {
      if (stopped) return;
      try { const r = await det.detect(video); if (r[0]?.rawValue) return done(r[0].rawValue); } catch { /* not ready yet */ }
      raf = requestAnimationFrame(tick);
    };
    tick();
  } else {
    const [{ BrowserMultiFormatReader }, { DecodeHintType, BarcodeFormat }] = await Promise.all([import("@zxing/browser"), import("@zxing/library")]);
    const hints = new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.EAN_13, BarcodeFormat.EAN_8]]]);
    const reader = new BrowserMultiFormatReader(hints);
    if (!stopped) controls = await reader.decodeFromVideoElement(video, (res) => { if (res) done(res.getText()); });
  }
  return stop;
}
