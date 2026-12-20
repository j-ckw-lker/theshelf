# 2026-12-20 Claude: Tonight info line stays on one line

- Bug: Home Tonight meta line (year · runtime · director · stars) was `flex-wrap: wrap`, so a long director pushed the stars
  (or the director itself) onto a second row. Seen in Colorfield with "Paul Thomas Anderson" + 5 stars.
- Fix: `.pick-meta` is one line (`white-space: nowrap`), year/runtime/stars never shrink, the director (`.dir`) takes what's left
  and ellipsizes only as a last resort. Colorfield's band is a bit tighter (gap 9px, dot 8px, stars 14px) so PTA + 5 stars fits at 390px.
- Checked with a probe that injects 4 long names + 5 stars in all 14 looks: before, 2-3 rows in Colorfield/Gallery and for long names
  everywhere; after, 1 row in all. Gallery still ellipsizes PTA (its dotted stars are wide). Harness `themes` 56/56 identical
  (harness pick has no rating and a short director, so it never hit this).
- Note: another thread is moving Home stars next to the title logo in every look; then the Colorfield .rating rules become dead.
