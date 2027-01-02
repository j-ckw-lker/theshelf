// Small shared helpers: storage, dates, formatting, seeded randomness. Copies live in data/copies.js, TMDB in services/tmdb.js.

const two = (n) => String(n).padStart(2, "0");
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; }; // local YYYY-MM-DD
export const thisYear = () => new Date().getFullYear();
export const counted = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`; // "1 film", "2 films"

export const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  // true once it's really on the device (it can be full, or blocked). Caches can ignore that; your data goes through data/saves.js.
  set(key, val) { try { localStorage.setItem(key, val); return true; } catch { return false; } },
};
export const readJSON = (key, fallback) => {
  const v = store.get(key);
  if (!v) return fallback;
  try { return JSON.parse(v); } catch { return fallback; }
};

export const fkey = (f) => f.name + "|" + f.year;
export const splitKey = (key) => { const i = key.lastIndexOf("|"); return [key.slice(0, i), key.slice(i + 1)]; };   // back to [name, year]
// A YYYY-MM-DD day as a Date at local noon, so time zones never push it to the day before.
export const dayDate = (iso) => new Date(iso + "T12:00:00");

// ─── Formatting ─────────────────────────────────────────────────────────
let dates;   // starting the date formatter is slow: once, and not at launch
export const fmtDate = (d) => {
  const t = dayDate(d);
  if (isNaN(t)) return "Unknown date";   // the formatter throws on one, which would take the whole screen down
  return (dates ||= new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" })).format(t);
};
export const runtimeLabel = (m) => (!m ? null : m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);
export const RATINGS = [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5];
export const stars = (r) => (r == null ? "" : "★".repeat(Math.floor(r)) + (r % 1 ? "½" : ""));
export const yearsSince = (d) => (d ? (Date.now() - dayDate(d)) / (365.25 * 864e5) : Infinity);

export const sortKey = (name) =>
  name.replace(/^(the|a|an) /i, "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/^[^A-Za-z0-9]+/, "");
// Text for searching: case, accents and punctuation don't count, so "inarritu", "wall-e" and an iPhone's curly apostrophe all match.
const folded = new Map();
const fold = (s) => { let v = folded.get(s); if (v === undefined) folded.set(s, v = foldText(s)); return v; };   // kept: the Library folds every credit on every keystroke
const foldText = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'‘’]/g, "").replace(/ø/g, "o").replace(/ł/g, "l").replace(/æ/g, "ae").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const joined = (s) => s.replace(/ /g, "");
// Does a run of whole words, written without spaces, start with this? "bladerunner" is Blade Runner, "spiderman" is Spider-Man.
// Only from the start of a word, so "theart" can't turn up inside "breathe art".
const startsJoined = (text, q) => {
  if (!joined(text).includes(q)) return false;
  for (let at = 0; at >= 0; at = text.indexOf(" ", at) + 1 || -1) if (joined(text.slice(at)).startsWith(q)) return true;
  return false;
};
// A test for typed text against any of a film's names, or null when nothing is typed.
export const textMatch = (typed) => {
  const q = fold(typed), run = joined(q);
  return q ? (...texts) => texts.some((t) => fold(t).includes(q) || (run.length > 4 && startsJoined(fold(t), run))) : null;
};
// How many slips (a letter wrong, missing, extra, or two swapped) turn `q` into the start of `text`; `most` + 1 when it's more than that.
function slips(q, text, most) {
  let before = [], last = Array.from({ length: text.length + 1 }, (_, j) => j);
  for (let i = 1; i <= q.length; i++) {
    const row = [i];
    for (let j = 1; j <= text.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (q[i - 1] === text[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && q[i - 1] === text[j - 2] && q[i - 2] === text[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    if (Math.min(...row) > most) return most + 1;
    before = last; last = row;
  }
  return Math.min(...last);
}
// For a search that found nothing: the items spelled closest to what was typed ("godfahter", "hichcock"). Short words are too easy
// to confuse, and the first letter is nearly always right.
export function closest(items, typed, textsOf) {
  const q = joined(fold(typed)), most = q.length < 5 ? 0 : q.length < 8 ? 1 : 2;
  if (!most) return [];
  let best = most, found = [];
  for (const item of items) {
    let d = most + 1;
    for (const t of textsOf(item)) {
      const text = fold(t);
      for (let at = 0; at >= 0; at = text.indexOf(" ", at) + 1 || -1) if (text[at] === q[0]) d = Math.min(d, slips(q, joined(text.slice(at)).slice(0, q.length + most), most));
    }
    if (d > best) continue;
    if (d < best) { best = d; found = []; }
    found.push(item);
  }
  return found;
}
export const letterOf = (key) => {
  const c = (key[0] || "#").toUpperCase();
  return /[A-Z]/.test(c) ? c : "#";
};

export const peopleLabel = (names = []) => {
  if (!names.length) return "";
  if (names.length === 2 && names[0].split(" ").slice(-1)[0] === names[1].split(" ").slice(-1)[0]) {
    return names[0].split(" ")[0] + " & " + names[1];
  }
  return names.length > 2 ? names.slice(0, 2).join(", ") + " & " + names[2] : names.join(" & ");
};

// ─── Seeded randomness (stable per day, rerollable) ────────────────────
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffled(list, rand) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// Turn after turn through one shuffled deck: each turn leads with the next `n`, so nothing comes round again until all of it has.
export function dealt(list, seed, turn, n) {
  const deck = shuffled(list, rng(seed)), at = (turn * n) % (deck.length || 1);
  return [...deck.slice(at), ...deck.slice(0, at)];
}

// Save a file from memory. The address stays good for a minute: Safari may still be reading it well after the click.
export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60e3);
}

export const newId = () => Math.random().toString(36).slice(2, 9);

export const money = (n) => (n == null || n === "" ? "" : "$" + Number(n).toFixed(Number(n) % 1 ? 2 : 0));

export const runtimeShort = (m) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
export const dayDiff = (iso) => Math.round((dayDate(todayISO()) - dayDate(iso)) / 864e5);
export const filmsWord = (n) => n + (n === 1 ? " film" : " films");
// A reload the service worker answers with the current version, waiting for it, instead of the saved one (public/sw.js).
export const reloadToNew = () => { navigator.serviceWorker?.controller?.postMessage("update"); location.reload(); };
// Run async jobs a few at a time; resolves to their results, in order.
export async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  const worker = async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return out;
}
