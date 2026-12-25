# 2026-12-24 · Claude · Stars rail for Top rated

Branch `claude/project-thread-o874fp`, base faf62b5. Jack: "for the top rated sort option, stars scroller like a-z".

- Library sorted by Top rated gets the A–Z rail with stars (5★, 4½★ … – for unrated); a tap jumps to that rating. The list view gets rating headings, as A–Z has letters.
- One rail for both: `SECTIONS` in Library.jsx says how a sort splits; `LetterRail` became `JumpRail`. Another sort can join by adding an entry.
- Checked: `library-rated` and `library-rated-list` (new harness screens) in all looks; `library` and `library-list` byte-identical to main in all looks; new tap test in `flows.cjs`.
