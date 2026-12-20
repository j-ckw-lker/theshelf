# 2026-12-20 Claude: Tonight picker 2.0 (roadmap step 3)

Shipped to main in steps on Dec 20 (Jack said push each time).

- Home: one chip row under the reason line: a sliders chip (opens Tonight's filters, shows a count of extra picks), then pinned
  filter chips. Defaults 100 min / Comfort / Unseen (= length u100, mood comfort, seen never). Hold a chip in Tonight's filters to pin it,
  hold it on the row to unpin. Shared pin store `src/data/pins.js` (surface "tonight"); Tonight chips carry data-pin="tonight/<key>"
  so Library's hold handler ignores them (and vice versa). Toggle rule shared with the sheet: `toggleFilter` in shelves.js.
- One-line reason under the hero (never logged / years since last watch, 5 stars, in-season season, first feel).
- Tried and dropped by Jack: finish-by time, 90 minutes, the shortlist of three (+ skip for tonight), the "N films fit" line,
  a lifted dark-tone panel behind the pick. Also removed: On deck's "Pick for me". Soft Focus: Details outlined like the chips.
- Harness: new screens home-quick, home-pinned, deck. Verified each step with `themes` (+ affected cover screens) across all 14 looks.
