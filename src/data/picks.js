// Tonight's pick: which film comes next, and the memory of what has been shown (film keys, oldest first).
import { hashStr, rng } from "../lib.js";

const MAX = 2000;
// Films not shown yet come first, so Pick another works through the whole pool before anything repeats (across days too).
// Once a pool has all been shown, the draw is from the half shown longest ago. Nothing is ever forgotten to start a round over:
// that used to put a filter's films (Comfort: your 4.5s and up) back in the draw ahead of everything else once the filter came off.
// Seeded by date + n, so the day's pick stays put until you reroll.
export function pickFrom(list, date, n, shown) {
  if (!list.length) return null;
  const at = new Map(shown.map((k, i) => [k, i]));
  const fresh = list.filter((f) => !at.has(f.key));
  const pool = fresh.length ? fresh : [...list].sort((a, b) => at.get(a.key) - at.get(b.key)).slice(0, Math.ceil(list.length / 2));
  return pool[Math.floor(rng(hashStr(date + ":pick") + n * 7919)() * pool.length)];
}
export const markShown = (shown, key) => (shown[shown.length - 1] === key ? shown : [...shown.filter((k) => k !== key), key].slice(-MAX));
