# 2026-12-20 · Claude · Reorder pinned chips

Branch `claude/project-thread-a1291r` (not merged; waits for Jack's "push").

- Pinned chip rows (Library's filter pills, Tonight's row on Home) reorder by hold and drag; hold and let go still unpins
  (toast as before, now on release instead of mid-hold). The filter sheets' chips still pin/unpin on hold via useLongPress.
- One drag-reorder hook for every row: `useDragReorder` moved from features/Deck.jsx to hooks.js, generalised to items of
  different widths (`item`/`skip` selectors, optional `onHold`). On deck uses it unchanged in feel.
- Order: `movePins` in data/pins.js (hidden pins keep their slot), `D.movePins`. Sync needed no change: merge3 already keeps
  a device's reorder (test/pins.test.mjs covers it).
- Lifted chip: scale 1.08 + shadow; outline chips get the page color so they hide what they pass (Now Playing's are solid).
- Checked: themes ×6 looks byte-identical vs main; cover home-quick/home-pinned/library/library-list/deck ×6 looks 0 px diff
  (home-pinned differs in bytes only). Touch-driven Playwright: reorder, hold-release unpin, tap still toggles, deck drag.
- Right-click on a row chip no longer unpins (desktop only; the row ignores the global long-press).
