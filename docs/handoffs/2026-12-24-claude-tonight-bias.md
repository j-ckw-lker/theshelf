# 2026-12-24 · Claude · Tonight kept dealing top-rated films

Branch `claude/project-thread-o874fp`, base be6b3c2. Jack sent a screen recording: 28 picks with no filters on, 13 of them 5 stars, Jackie Brown twice.

- Root cause: the pick never reads ratings, but running a filtered pool dry (Comfort = your 4.5s and up) wiped only that pool's films from
  `shelf-pick-recent`. With the filter off, those films counted as "not shown yet" and came up ahead of everything else.
- The recording's first 12 picks match the old code exactly for the last 12 films of a round (Dec 24, reroll 32); the repeat is the round starting over.
  That Comfort use built that tail on Jack's phone is an inference: his pick history isn't visible from here.
- Fix: `src/data/picks.js` (pickFrom, markShown), moved out of Home.jsx. Nothing is forgotten; a pool that's all been shown draws from the half shown longest ago.
  Same stored key and shape. The art prefetch now follows the real order of the next picks.
- First wrong turn: a simulation without filters said "no bias". Test the picker with filters switched on and off.
- Checked: `test/picks.test.mjs`, `npm test`, `flows.cjs`; both builds in a browser, Comfort run dry then off: 25 of 40 picks at 4.5+ before, 0 of 40 after
  (the rest of the shelf goes first). `themes` in all looks against main.
