# Writers on film pages (Jan 2 2027)

Branch `claude/project-thread-4l1vqc`. Not live until Jack says push.

- Film page facts have a Writer / Writers row above Cinematography. Every name is its own button and opens that person's films; person pages count "Wrote"; Library search finds writers.
- All 579 bundled films have `writers` in collection.json (`scripts/gen-writers.mjs`; nothing else in the file changed). Screenplay and writer credits together, a story credit only when there is neither, never the novelist. Salem's Lot is set by hand in the script: TMDB has its screenwriter only as a creator.
- Films added or re-matched earlier are looked up once per device and kept in `shelf-writers`. Not written to synced data: a launch-time write could beat another device's newer edit in the merge.
- Cleaned up: the lists of who counts as credited (App, Library search, person page) are one `CREDITS` in data/film.js; the two TMDB scripts share `scripts/ask-tmdb.mjs`.
- Writers don't feed double features, Home shelves, taste or stats.

Checks: unit tests, all of flows.cjs (one new), 7 screens in five looks before and after (only the film page changed), laptop film page in two looks. Not checked on an iPhone.
