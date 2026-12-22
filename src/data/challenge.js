// Cult of Personality 2027: a year-long Letterboxd challenge, one film per person (52 slots plus a bonus).
// The slots, people and first-pick films are bundled (bundled/cop2027.json, TMDB ids checked against each film's cast
// and crew). Only what you change is stored: one override per slot in the synced `cop` field, the way film edits live
// in userData. So the seed can never overwrite progress: it isn't stored at all, and an empty `cop` means nothing changed.
//   cop = { [slotId]: { date?, rating?, note?, credit?, film?: { tmdb, title, year, poster }, poster? } }
// `date` is the watched date; having one is what "done" means. `film` is set only once you swap the slot's film.
import SEED from "./bundled/cop2027.json";

export const COP_TAG = "cop2027";
export const COP_NAME = "Cult of Personality 2027";
export const COP_LIST = "https://letterboxd.com/j_ck/list/cult-of-personality-2027/";

export const copSlots = (cop = {}, seed = SEED) => seed.map((s, i) => {
  const u = cop[s.id] || {};
  const film = u.film || { tmdb: s.tmdb, title: s.title, year: s.year, poster: s.poster };
  return {
    id: s.id, n: i + 1, bonus: s.id === "bonus", person: s.person, credit: u.credit || s.credit,
    film: { ...film, poster: u.poster || film.poster || null }, customPoster: u.poster || null, swapped: !!u.film,
    date: u.date || null, done: !!u.date, rating: u.rating ?? null, note: u.note || "",
  };
});
export const copDone = (cop = {}) => Object.values(cop).filter((u) => u && u.date).length;
// TMDB id -> watched date, for the slots you've ticked.
export const copWatches = (cop) => new Map(copSlots(cop).filter((s) => s.done).map((s) => [Number(s.film.tmdb), s.date]));
export const COP_TOTAL = SEED.length;

// Apply an edit to one slot. Empty values (null, undefined, "") remove the field, and a slot with nothing left is
// dropped, so clearing an edit leaves the stored data as if it never happened (and the merge sees the deletion).
export function patchCop(cop = {}, id, patch) {
  const next = { ...(cop[id] || {}), ...patch };
  Object.keys(next).forEach((k) => { if (next[k] == null || next[k] === "") delete next[k]; });
  const { [id]: _, ...rest } = cop;
  return Object.keys(next).length ? { ...rest, [id]: next } : rest;
}

// Group-by-credit headings: plurals for the usual credits, anything you type yourself is its own group.
const GROUPS = [["Actor", "Actors"], ["Director", "Directors"], ["Composer", "Composers"], ["Cinematography", "Cinematography"],
  ["Editor", "Editors"], ["Costume Design", "Costume design"], ["Makeup / Special Effects", "Makeup & effects"], ["Stunts", "Stunts"]];
export const COP_CREDITS = GROUPS.map((g) => g[0]);
export const creditGroup = (credit) => (GROUPS.find((g) => g[0].toLowerCase() === credit.trim().toLowerCase()) || [credit, credit.trim()])[1];
export function groupByCredit(slots) {
  const order = GROUPS.map((g) => g[1]);
  const at = new Map();
  slots.forEach((s) => { const g = creditGroup(s.credit); if (!at.has(g)) at.set(g, []); at.get(g).push(s); });
  return [...at.entries()].sort((a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99) || a[0].localeCompare(b[0]));
}
