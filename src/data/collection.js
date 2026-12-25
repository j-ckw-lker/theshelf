// The collection every screen reads: the bundled films plus films added here, minus removed ones,
// each derived with your data (data/film.js).
import { useCallback, useMemo } from "react";
import SEED_COLLECTION from "./bundled/collection.json";
import { fkey } from "../lib.js";
import { deriveFilm } from "./film.js";
import { usePref, useHiddenTags } from "./prefs.js";

const SEED_KEYS = new Set(SEED_COLLECTION.map(fkey));
export const isSeedFilm = (key) => SEED_KEYS.has(key);
const allRaw = (added) => [...SEED_COLLECTION, ...added.filter((f) => !SEED_KEYS.has(fkey(f)))];

// Which films count, by your Preferences: digital-only ones join only if you say so, and films tagged Sell can stay out.
// The Library brings either kind back while its own filter is on.
export function useShelfTest() {
  const [countDigital] = usePref("shelf-count-digital", false);
  const [hideSell] = usePref("shelf-hide-sell", false);
  return useCallback((f, withDigital = false, withSell = false) => (countDigital || withDigital || !f.digitalOnly) && (!hideSell || withSell || !f.tags.includes("sell")), [countDigital, hideSell]);
}

export function useCollection(D) {
  const [hiddenTags] = useHiddenTags();
  // A removed film (any film: imported or added here) is flagged in its own data, which syncs and can be undone;
  // its watch history stays in the diary.
  const films = useMemo(() => {
    const list = allRaw(D.added).filter((f) => !D.userData[fkey(f)]?.removed)
      .map((f) => deriveFilm(f, D.userData, D.watchLog, hiddenTags, D.feelPrefs.custom || []));
    [...list].sort((a, b) => b.recency - a.recency).forEach((f, i) => { f.recentRank = i + 1; });
    return list;
  }, [D.added, D.userData, D.watchLog, hiddenTags, D.feelPrefs.custom]);
  const removedFilms = useMemo(() => allRaw(D.added).filter((f) => D.userData[fkey(f)]?.removed)
    .map((f) => ({ key: fkey(f), name: f.name, year: f.year, on: D.userData[fkey(f)].removed }))
    .sort((a, b) => b.on.localeCompare(a.on) || a.name.localeCompare(b.name)), [D.added, D.userData]);
  const byKey = useMemo(() => new Map(films.map((f) => [f.key, f])), [films]);
  // "The shelf" for counts, Home and Stats.
  const counts = useShelfTest();
  const shelfFilms = useMemo(() => films.filter((f) => counts(f)), [films, counts]);
  return { films, byKey, removedFilms, shelfFilms, hiddenTags };
}
