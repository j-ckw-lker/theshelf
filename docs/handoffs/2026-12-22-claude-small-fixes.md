# 2026-12-22 · Claude · Small-fix batch: streaming staleness, failed saves, dead code

Branch `claude/project-thread-hq91nh`, base b1a2085. Jack approved this batch, including going live once checks pass. No stored data changed shape.

## Fixed
- **Stale streaming suggestions (audit A11).** Results were cached for 12 hours after being filtered by what you own, have seen and like, so a film
  watched or bought since was still suggested. The cache now holds TMDB's answer; `rankLike` and `stillStreaming` (services/streaming.js) apply owned,
  watch log and taste when the list is shown. `loadSeen` also froze the watch log at first use; `seenIn` reads it live. Cache key is now
  `shelf-stream-v2`; the old one is cleared with the other retired device keys.
- **Silent save failures (audit A13).** `store.set` now reports success. Data and settings save through `src/data/saves.js`: a refused save stays in
  memory and the bar at the top says "Not saved yet. Keep the app open." with Try again; any later good save brings the rest along. It outranks
  "A new version is ready", since reloading would lose the change. `useStored` saves after React commits instead of inside a state updater. Caches still fail quietly.
- **Dead code (A10, code review 5 and 7).** The view-transition code never ran (its list of animated kinds was empty): gone with its CSS and the
  Library's "extra" filter chip, which nothing could set. Navigation behaves as before. Also gone: the duplicate dark-logo filter in themes.css, `.pair`,
  `.pair-why`, `--raised-2`, `SPECIFIC_SEASONS`. `components/motion.js` was down to `reduceMotion`, now in hooks.js.
- Already fixed before this batch: duplicate title normalising, `fromThisSite`, `T12:00:00` parsing, `.fnote`, `.pair-posters`, `.visually-hidden`.

## Checked
- New `test/streaming.test.mjs`, `test/saves.test.mjs`; the full `npm test` passes.
- Browser, old build vs new, with mocked TMDB: the old build keeps suggesting a film after it's watched and says nothing when storage is full; the new one
  drops it, shows the bar, keeps the change and saves it on Try again.
- Harness: `cover` in all 6 look versions (210 shots) and `themes` (24) + `logos` (48): byte-identical to main.
- `.chip-x` looks dead by its neighbours but the New tag/feel/season chips use it. The cover run caught that; `themes` alone did not.

## Limits
- Undoing a watch, or removing a film, doesn't bring it back into suggestions until the 12-hour cache expires (or Refresh on the film page).
- Challenge ticks don't count as seen here, since they don't log a watch.

## For the bug hunt (found by reading, not reproduced, not touched)
- data/sync.js `adoptNext`: if an adopted cloud copy is identical to what's here, the flag stays set and the next edit is marked synced without being sent.
- data/sync.js writes `shelf-sync-meta` before the merged data is saved. If that data save fails and the app closes, the next launch could treat the
  older local copy as an edit and send it over the newer cloud copy.
