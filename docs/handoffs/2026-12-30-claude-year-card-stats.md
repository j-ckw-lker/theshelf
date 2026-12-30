# 2026-12-30, Claude: year card stats, and crisp numbers on share cards

Branch `claude/project-thread-zho65y`. Jack said "push everything when complete".

- Year card, both layouts and sizes (Jack): no days in a row, no director. The lines now go first-time watches and rewatches, most rewatched film,
  most watched actor and busiest month (the story's month bars follow it). "The Shelf presents" and the tag at the bottom are gone. The year page still has the streak and the directors.
- Most watched actor ranks like the director did: different films, owned or not, total watches break a tie. The shelf only stores each film's top three names,
  which missed Matt Damon in Interstellar and Ocean's Eleven and made Brad Pitt the winner, so the cast (first 20 billed) of every film watched that year is
  looked up once: `shelf-watch-facts-v2`, keyed by `factKey` (data/watches.js). Until it arrives the stored names stand in and a line under the card says so.
- Drive-In card: the browser was faking a bold for a face with one weight, which on an iPhone leaves teeth on the corners. `K.disp()` in
  components/sharecard.js never asks for more weight than the face has, so use it for display type on every card. Outpost had the same problem.
  Drive-In's cards also get figures that stand on the line (`--card-display`, digits-only font from scripts/gen-lining-figures.py).

Checked: unit tests, flows, before/after shots in all looks, and the card with Jack's bundled diary and real posters in Chromium and WebKit.
WebKit's Linux build doesn't draw the teeth, so that part needs a look on the iPhone.
