# 2026-12-30, Claude: double-feature card layouts

Branch `claude/project-thread-wky7o4`, on main bfffcf1. Merged to main at Jack's "push everything".

- Jack's screenshots: Double bill's "why they pair" line printed over a film's year when its title wrapped; Marquee's start line ran into the bulbs
  and its rules sat at fixed heights with a dead gap. Causes: fixed offsets whatever the text did, and `K.fit` ignoring letter spacing.
- Both cards are now a `column` (features/cards.js): rows measured as they're added, the block centered, the marquee's sign as tall as its contents.
  `K.titles` sets both film titles at one size on as few, even lines as fit; `K.shrink` takes the letter spacing.
- Double bill: the pairing line moved under the heading, captions centered; no number badges on the art; "A double feature" only over a named night.
- Marquee: each film's year and length under its own title, bulbs evenly spaced with one on every corner, posters cropped instead of stretched and
  blurred without visible squares (`drawSoft`). Its accent goes through `readable` (card-accents.js), because dark ones vanished on the black sign.
- "THE SHELF" at the foot is gone from both, following Jack's call on the year card the same day (Claude's extension of it, not his words).

Checked: every card look with real posters (Jack's pair, and very long titles in post and story), short and missing data in three looks, two looks in WebKit.
Unit tests and flows pass. Harness on 11 looks: year card and collage byte-identical, only `double-share` differs. Not tried on a real iPhone.
