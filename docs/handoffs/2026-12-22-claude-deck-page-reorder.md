# 2026-12-22 · Claude · On deck page: hold and drag to reorder

Branch `claude/project-thread-ipraod`, base 44856a4. Jack: can't reorder on the full On deck page (the shelf on You is fine). Not merged; waits for "push".

- Cause: the page never had it. Only `DeckShelf` used `useDragReorder`; holding a row on the page opened the film menu.
- `useDragReorder` (hooks.js) takes `vertical`: same code on either axis, scrolling the page instead of the row. It stops scrolling once the
  film is in its last slot and in view. A right-click now runs `onHold`, as in the filter sheet (so it also unpins a pinned chip).
- `DeckRows` (Deck.jsx) is one section of the page. Films reorder within This week or Leaving soon, never across: the section depends on the
  day added. A section's new order goes into the places its films already hold in the whole deck.
- Hold and let go still opens the film menu, now on release. `useSwipeBack` ignores a finger that is carrying a row.
- No stored-data change (`orderDeck` as before). The page's footer mentions the gesture.
- Checked: 7 new cases in `test/visual/flows.cjs` (`ONLY="On deck"`), the 14 old ones, `npm test`; `themes` ×6 looks byte-identical to main;
  the page at rest is pixel-identical in all looks; shelf and Library chip drags give the same order on both builds. Chromium only, no iOS WebKit.
