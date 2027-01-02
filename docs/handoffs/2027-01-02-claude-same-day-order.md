# Several films in one day (Jan 2 2027)

Branch `claude/project-thread-2y0xwa`. Jack said to push it when done.

- Bug: watches only carry a date, so films from the same day were sorted by title. Branded to Kill sat above Pusher II on Jan 1 though it was logged first.
- Fix: Letterboxd numbers entries as they're logged, and the ids were already stored (`lbSeen`, "rss:" reviews, the export's "lb:" codes). `src/data/log-order.js` reads the number out of each. Nothing new is stored or synced.
- Used everywhere the order shows: Diary, You (last watched, recent row), Reviews and film pages' reviews, Library "Recently watched" / "Longest since", Home's "Because you watched", double features' recent films, collage and year in review (first, last, Latest).
- A watch with no number (logged only in the app, or an old one never reviewed) sits at the top of its day, by title. Old days fill in once the bundled reviews load, a few seconds after launch.
- `withRewatches` now takes `allWatches`' order and reverses it, instead of sorting again by its own rule.
