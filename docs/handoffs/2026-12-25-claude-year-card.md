# 2026-12-25, Claude: year in review fixes

Branch `claude/project-thread-a610u3`. Not merged: waits for Jack's "push".

- Share card, both layouts and sizes: the film count is gone (Jack: watches is enough). The page itself still says how many different films.
- Most watched director ranks by different films seen, not watches (Jack). It used to count watches of shelf films only, first director only.
  Now films he doesn't own count too, and co-directors each get the film. Total watches break a tie, then the name. The year page's list uses the same `topDirectors` (data/watches.js).
- Directors of films he doesn't own come with their runtimes in one TMDB lookup: `useWatchFacts` (services/art.js), saved on the device as `shelf-watch-facts`.
  It replaces `shelf-watch-runtime-v3` (retired in chores.js), so the first visit after the update looks those films up again.
- Swipe back: a touch that starts on any row that scrolls sideways now belongs to that row (`inSideScroller` in hooks.js). Only `.shelf-row` was exempt before,
  so the card's look row, chips and jump rows sent you back a page.

Checked: unit tests, all flows, and before/after shots in all looks (You, year review, year card, Collage, person page): only the year card differs.
New flow test for the swipe fails on the old build. Not tried on a real iPhone.
