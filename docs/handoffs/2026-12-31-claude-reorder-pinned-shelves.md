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

## Then: the Home banner with Centered title

Jack: "any way we can have the banner a little more centered so the image isnt cut off". It was centered already. The Centered title switch makes the
banner 410px tall, so a wide picture showed only 54% of its width. He picked A of two mockups: the picture is 300px tall there (about 74% of its width)
and fades into its own blur behind the title. One rule in gen-looks.py, next to the switch's others, phone only.
Checked: the four looks, and the laptop with the switches on, are byte-identical; with the switches on the phone, only Home changed. Real Pierrot le Fou, Heat and Alien banners looked at.

## Then: how many films a Home shelf needs

Jack asked for 7 or 8, then picked "8, but directors stay at 4" (at 8, 25 of 36 director shelves would go, Kubrick and Kurosawa included). It's `enough` in
shelves.js, read only by `dealShelves`: smaller shelves are still Tonight filters, and a pinned one stays. Unit test in test/seasons.test.mjs.
