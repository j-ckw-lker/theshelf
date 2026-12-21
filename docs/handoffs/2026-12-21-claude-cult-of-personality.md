# 2026-12-21 · Claude · Cult of Personality 2027 tracker

Branch `claude/project-thread-lt5ayn` (not merged; waits for Jack's "push").

- You → "Cult of Personality 2027" row (live "n of 53") opens `features/Challenge.jsx` (lazy screen): 53 slots with tick (dates
  today), person, credit, film, watched date, half-star rating, note. Done rows dimmed + struck through. All / To watch / Watched
  segments, "By credit" chip groups by credit (device pref `shelf-cop-group`). Copy-tag button (`cop2027`), link to the LB list.
- Slot sheet: poster card (opens the film page when the TMDB id is on the shelf: Satyricon and Bullet in the Head are), Swap film
  (TMDB search), Change poster (PosterPicker `posterOnly`), back to the original pick, date input, StarPicker, credit (datalist), note.
- Data: seed bundled in `src/data/bundled/cop2027.json`; all 53 TMDB ids resolved by title and checked against cast/crew (no mismatches;
  The Killers → 1964, Vice Squad → 1982, The Blackout → 1997 decided by that check). Synced field `cop` holds per-slot overrides only,
  so seeding writes nothing and can't overwrite progress. Merge: mergeObj3 + fields3 (per slot, per field). Backup validator + summary,
  hasPersonalData, importAll/exportPayload. Tests: test/challenge.test.mjs (in npm test).
- Cleanup: one `useMovieSearch` + `MovieResult` (components/MovieSearch.jsx) replaces the three copies of TMDB search-as-you-type
  (Add a film, Details "fix the match", now the swap sheet).
- Checked: themes ×6 byte-identical vs main; cover diary/reviews/stats/preferences/add-film/artwork-sheet ×6 byte-identical; only
  you/you-lower differ (the new row). New harness screens `cop`, `cop-grouped`, `cop-slot`. Playwright click-through: tick, copy, swap,
  date edit, note, reload persistence, owned-film link.
- Caveat: a device still on an older build that syncs will drop `cop` from the cloud copy (same as any new synced field). Update both.
