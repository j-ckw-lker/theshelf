# 2026-12-20 Claude: Tonight info line stays on one line

- Bug (Jack's screenshot, Colorfield): the Home Tonight meta line (year · runtime · director, then stars) was `flex-wrap: wrap`,
  so a long director pushed the stars, or the director itself, onto a second row.
- Since the Dec 20 cleanup the stars sit on the banner, so the line is year · runtime · director. Fix: `.pick-meta` never wraps
  (`white-space: nowrap`), year/runtime keep their width, the director (`.dir`) takes the rest and ellipsizes only as a last resort.
- Checked with a probe injecting 4 long names in every look: before, Powell & Pressburger wrapped in Colorfield/Soft Focus/Video Club;
  after, one row everywhere, PTA/Weerasethakul/Coens whole. Harness `themes` all looks: only 1-pixel anti-aliasing diffs on two Home shots
  (harness pick has a short director, so it never caught this).
- An earlier version of this branch (94d90be) also tightened Colorfield's star band; dropped, the stars left this line.
