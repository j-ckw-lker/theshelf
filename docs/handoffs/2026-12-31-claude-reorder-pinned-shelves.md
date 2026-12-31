# 2026-12-31 · Claude · Reorder Home's pinned shelves

Branch `claude/project-thread-63ikw9`, base 0a5abe4. Jack: "add ability to reorder pinned shelves on home screen", then "push when complete".

- Hold a pinned shelf's name and drag (a mouse needs no hold). With one pinned shelf there's nothing to reorder, so nothing lifts.
  While one is carried, the pinned shelves fold to their names, so the whole list is in reach; the held one stays under the finger as they fold and unfold.
- Same helper as On deck and the pinned chips: `useDragReorder` (hooks.js). `vertical` now also works on a tab, where the window scrolls;
  the list's `scroll-margin` says where the status bar and tab bar are. Holding a poster still opens its menu, the pin still unpins.
- No stored-data change: `shelf-pinned-shelves` was already an ordered list, on this device only. A pin that can't be dealt today keeps its place:
  `moveShown` (pins.js), taken out of `movePins`.
- Pull to refresh ignores a finger that is carrying a shelf.
- Checked: 4 new cases in `test/visual/flows.cjs` (`ONLY="pinned shel"`) in Chromium and WebKit, and `home-reorder` in shots.cjs shows a shelf being carried.
- Not checked: a real iPhone.
