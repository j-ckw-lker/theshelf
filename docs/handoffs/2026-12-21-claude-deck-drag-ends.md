# 2026-12-21 · Claude · On deck: dragging at the ends of the row

Branch `claude/project-thread-sjqh1y`, base 9198976. Jack: "unable to resort first and last films on deck"; he said to push when complete.

- Root cause (`useDragReorder`, hooks.js): nothing stopped a lifted item going past the last one. Its transform widened the row's
  scrollable area, so the edge auto-scroll had more room, which moved the item further, and so on: 390px row → 1,271px in 1.5 s.
  The whole row flew off screen and dragging back couldn't catch up. The old Deck.jsx version (before 1fa75c8) did the same, so not a regression.
- Fix: the lifted item is clamped between the first and last slots, and auto-scroll only runs toward an edge the finger has moved toward
  (an end tile picked up near the screen edge used to start it at once). Pinned chips (Library, Tonight) share the hook and the fix.
- Checked: touch-driven Playwright on decks of 2, 3 and 6 films (first/last/middle to every end, gripped mid-tile and at the edge), both chip
  rows end to end; old and new builds. `themes` ×6 looks byte-identical to main. `npm test` passes. No data or CSS change.
- Limit: Chromium only (no WebKit in the sandbox). Short one-slot swaps of end films already worked there before the fix, so if Jack
  still sees trouble on the iPhone, look for something iOS-specific rather than at this again.
