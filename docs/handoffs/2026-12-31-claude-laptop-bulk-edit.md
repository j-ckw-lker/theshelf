# 2026-12-31, Claude: bulk edit, dragging with a mouse, blank posters

- Base: `main` 97244c9. Branch `claude/project-thread-hgqegi`. Jack asked to finish what the laptop layout left out, sent a screenshot of blank posters on the year card, and said to push when complete.

## Blank posters on the year card
- Cause: the one sheet and the wall each keep their own copy of the looked-up posters. The wall looks up the whole year, so after a shuffle or a new order the sheet found nothing left to ask, and never read the answers. Blank until the page was reopened. Phones had it too, on a first visit.
- Reproduced on the live site with a full diary, then in a test that fails on the old build (13 and 11 of 15 posters drawn) and passes now (15).
- Fix: `useLookup` (services/art.js) takes in what's already stored whenever its list changes.
- Ruled out: TMDB errors or rate limits (about 1,000 lookups, none failed). TMDB pictures that fail for the canvas (11 seen) load through `/api/img`.
- The card's preview is at most 480px wide on a laptop, so it fits the window.

## Editing several films at once
- Tick films in the laptop's list (Shift takes a range, the top box takes every film listed). The bar sets Format, Label, Digital, Tag, Feel or Season.
- Format and Label fill in copies that have none, or add a first copy. They never write over one. Digital sets every film. A tag, feel or season goes on all of them, or off when they all have it.
- Undo takes back each change in turn while the bar is open. A setting changed again since is left alone.
- Writes the same fields the film page does. Nothing about how data is stored changed.

## Dragging with a mouse
- `useDragReorder` starts on a mouse's first movement, no hold: On deck (shelf and page) and Tonight's pinned filters.

## Cleaned up
- Turning a feel or season on and off moved from Film.jsx to `data/groups.js`, where the film page, the tag screens and bulk edit share it.

## Checked
- Phone: 89 of 89 shots byte-identical to `main` before the laptop layout (all looks on the main screens, Colorfield on the rest).
- Laptop: the bar in Colorfield (both tones), Soft Focus, Now Playing and Glasshouse, and at 1024px with a film open.
- New: test/bulk.test.mjs, two `Laptop:` flows and one for the year card. Unit tests, all flows, the `Laptop:` flows in WebKit, build.
- Not seen on a real laptop.
