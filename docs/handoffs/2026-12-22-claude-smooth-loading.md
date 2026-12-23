# 2026-12-22 · Claude · Smoother film pages, Soft Focus Home, small asks

Branch `claude/project-thread-uxuhfo`, base 4e57fca. Waits for Jack's "push". No stored data changed.

## Clunky film pages and banners: causes and fixes
- **Library, before the slide starts:** Safari's engine redrew all 579 posters (shadows, rounded corners) when a page opened. Wall tiles now use
  `content-visibility: auto`. Checked in WebKit: posters load as far ahead as before, page height unchanged, no blanks while scrolling. Off with Glow.
- **Poster:** it faded in from blank although the tile you tapped was already on the phone. Pictures that land within 120 ms now just appear (`useArrived`).
- **Title:** the plain name flashed, then swapped for the logo. The logo now downloads on touch like the poster and banner, and the name waits 0.45 s.
- **Mid-slide work:** double-feature scoring ran 60 ms into the slide; it now runs after it.
- WebKit, tap to moving (first two frames, median): 569 -> 314 ms in the sandbox's software renderer. A direction, not an iPhone number.
- Tried and dropped: holding the tabs still under the page (no gain once the wall was cheap), switching content-visibility on only while a page is open (slower start).

## Also
- Year-in-review Shuffle: the seed restarted on every visit, so the same few deals came back. Now one shuffled deck dealt 15 at a time (`dealt` in lib.js).
- Soft Focus Home: big first shelf (`leadShelf`), and the banner's color carries down the page (`HomeWash`; Jack picked B from mockups).
- Reviews page: posted only. Drafts are untouched and stay on their film's page; You counts posted.
- Upright only: manifest `orientation: portrait`; iPhones ignore it, so a phone on its side gets a "Turn your phone upright" cover.

## Not checked
- Jack's iPhone.
