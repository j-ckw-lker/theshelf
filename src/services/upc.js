// Barcode lookups for Add a film: a barcode becomes a film title and edition, through /api/upc, remembered on this device.
import { readJSON, store } from "../lib.js";
import { LABEL_PATTERNS } from "../data/copies.js";

// Shops write everything after the title: "Thief (The Criterion Collection) [4K UHD + Blu-ray]", "Mulholland Drive (Blu-ray)  Criterion Collection  Drama".
// So the title is what comes before the first bracket, double space, or word that can only be about the disc.
// Labels count only by their full names: "Broken Arrow", "Universal Soldier" and "The Neon Demon" are films.
const LABELS = "(the )?criterion( collection)?|arrow (video|films|academy)|vinegar syndrome|kino (lorber|classics)|shout!? (factory|studios)|scream factory|88 films|second sight( films)?|"
  + "eureka( entertainment)?|masters of cinema|severin films|umbrella entertainment|indicator|powerhouse films|imprint (films|collection)|nova media|blue underground|synapse films|radiance films|"
  + "third window films|well go usa|warner (bros\\.?|home video|archive)|universal (pictures|studios)|sony pictures|paramount (pictures|presents)|walt disney( studios| pictures)?|lionsgate";
const DISC = "4k|uhd|ultra hd|blu.?rays?|bd|dvds?|steel ?books?|digital (copy|code|hd)|(limited|special|collector'?s|deluxe|\\d+\\w* anniversary) edition|collectible|director'?s cut|extended (cut|edition)|"
  + "unrated|widescreen|region (free|[a-c0-9])|\\d+-?discs?|combo pack|remastered|slipcover|mediabook";
const FIRST_EXTRA = new RegExp(`(?!^)(\\s{2,}|\\s*[([{]|\\s*[-–:|,+/]*\\s*\\b(${LABELS}|${DISC})\\b)`, "i");
const LABEL_FIRST = new RegExp(`^(${LABELS})\\b[\\s:|.–-]*`, "i");

// -> { title, year, format, label, pkg }; the year only when the shop gives one in brackets.
export function cleanRetailTitle(raw = "") {
  const t = String(raw).trim().replace(/(\w) s\b/g, "$1's");   // "Scorsese s World Cinema Project": the database drops apostrophes
  const body = t.replace(LABEL_FIRST, "") || t;
  const cut = body.search(FIRST_EXTRA), title = (cut > 0 ? body.slice(0, cut) : body).replace(/[\s:,–-]+$/, "") || t;
  const extra = (t.slice(0, t.length - body.length) + " " + body.slice(title.length)).toLowerCase();
  return {
    title, year: (extra.match(/[([]((19|20)\d\d)[)\]]/) || [])[1] || "",
    format: /\b4k\b|uhd|ultra hd/.test(extra) ? "4K" : /blu.?ray|\bbd\b/.test(extra) ? "Blu-ray" : /\bdvds?\b/.test(extra) ? "DVD" : "",
    label: (LABEL_PATTERNS.find(([re]) => re.test(extra)) || [])[1] || "",
    pkg: [/steel ?book/.test(extra) && "steelbook", /limited|collector/.test(extra) && "collector's"].filter(Boolean),
  };
}
// An edition line the app's copy parser understands ("Criterion 4K steelbook"), so a scanned disc arrives with its copy filled in.
const editionFrom = ({ label = "", format = "", pkg = [] }) => [label, format, ...pkg].filter(Boolean).join(" ");

const UPC_KEY = "shelf-upc";
const PATIENCE = 15000;
const pause = (ms, signal) => new Promise((r) => { const t = setTimeout(r, ms); signal.addEventListener("abort", () => { clearTimeout(t); r(); }, { once: true }); });

// -> { title, year, edition, retail }. A barcode you've added from before answers from this device, offline too. The free database
// takes six lookups a minute, so a stack of discs can outrun it: onWait(seconds) says so, and the lookup carries on by itself.
export async function lookupUpc(code, { signal, onWait }) {
  const mem = readJSON(UPC_KEY, {})[code];
  if (mem?.title) return { year: "", retail: "", ...mem, edition: mem.edition ?? editionFrom(mem) };
  if (!navigator.onLine) throw new Error("No signal, and this barcode hasn't been scanned before. Type the title instead.");
  for (let tries = 0; ; tries++) {
    const stop = new AbortController(), late = setTimeout(() => stop.abort(), PATIENCE), off = () => stop.abort();
    signal.addEventListener("abort", off);
    let r, j;
    try { r = await fetch("/api/upc?code=" + code, { signal: stop.signal }); j = await r.json().catch(() => ({})); }
    catch { throw new Error("Couldn't reach the barcode database. Type the title instead."); }
    finally { clearTimeout(late); signal.removeEventListener("abort", off); }
    if (r.ok && j.title) { const hit = cleanRetailTitle(j.title); return { title: hit.title, year: hit.year, edition: editionFrom(hit), retail: j.title }; }
    if (!j.wait || tries === 2) throw new Error(j.error || "Couldn't look that barcode up. Type the title instead.");
    onWait(j.wait);
    await pause(j.wait * 1000, signal);
    if (signal.aborted) throw new Error("");
  }
}
// What the barcode turned out to be: the film you added it as and the edition you left on it.
export const rememberUpc = (code, { title, year, edition }) => store.set(UPC_KEY, JSON.stringify({ ...readJSON(UPC_KEY, {}), [code]: { title, year, edition } }));
