# 2026-12-20 — Library poster framing (Claude)

- Library poster wall (and person/label lists, same `.wall`) now uses "Gallery" framing in every look: 6px gutters, 12px side padding,
  each look's `--radius-poster`, a soft drop shadow (visible on light looks, invisible on dark) and a 0.5px hairline in the look's ink.
  One CSS block in `src/theme/styles.css`; no per-look rules.
- Jack picked Gallery after mockups of Gallery / Shelf ledge / Matted / Keepcase and his own study (Soft edge, Tonal mount). Unpicked
  ideas, if revisited: Keepcase format header band needs real `u.copies` formats (bundled data has none) and a non-black 4K band on dark looks.
- Verified: `themes` all 14 looks before/after, only `*--library.png` differ; cover `library-filter,library-list,library-noresults` byte-identical.
