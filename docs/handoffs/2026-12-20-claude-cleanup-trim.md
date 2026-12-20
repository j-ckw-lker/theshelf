# 2026-12-20 — Claude: cleanup pass, wishlist binned, looks trimmed, stars on the banner, lazy screens

- Agent: Claude (Opus 5.5). Base: `main` bffc425. Branch: `claude/project-thread-4vgihi`.
- Jack's ask (thread, Dec 20): execute review items 1–6, bin the wishlist entirely, move Archive, Editorial, Gallery, Video store,
  Terminal, Grindhouse to the archive but keep them for Collage / year-in-review cards, and put the Home star rating with the title
  like Soft Focus in the remaining looks.

## Changes (one commit each)
1. **Refactor, no visual change** (ed1be57): `data/collection.js` (useCollection), `data/chores.js` (digital fold, Letterboxd backfill,
   TMDB lookup, offline posters), `useReviews` in `data/reviews.js`; `useLook()` in `theme/registry.js` (all html attributes + status bar;
   Now Playing's accent joins the per-look `shelf-accents` map, old `shelf-np-accent` read as fallback, nothing rewritten);
   `lib.js` split into `data/copies.js` + `services/tmdb.js` (+ `dayDate()` replacing six `T12:00:00` parses; dead `editionBadges`);
   loose modules moved into `data/` / `services/`, bundled JSON into `data/bundled/`; Add uses `normTitle`; `api/_lib/origin.js`
   shared by omdb + upc; dead CSS dropped. App.jsx 608 → 462 lines (with the later commits).
2. **Wishlist binned** (bbeaa5a + fix 85643fa): page, sheets, You row, filmography hearts, Orbit/Amazon import file, seed list, want art.
   Stored `want` is **not deleted**: useData still carries it through sync and backups, nothing reads it, and it no longer counts as
   personal data on first connect. Greyed-out filmography films keep a sheet (PeekSheet, now in Add.jsx: "I own it").
3. **Looks trimmed** (be94bc0): app keeps Colorfield (new `DEFAULT_LOOK`, also where retired saved looks land), Soft Focus, Now Playing,
   Video Club. Cut CSS/tokens/accents/registry verbatim in `archive/looks/*-2.*` + README. Share cards still offer the cut looks:
   palettes stored in `theme/card-looks.js` (read off their CSS before it left), fonts in `theme/card-fonts.css`. Archive's Mix tokens
   are now plain `:root` tokens; data-theme / Colors row gone; every look sets data-look. CSS 118 → 90 KB.
4. **Stars on the banner** (b6d3c69): one base rule in styles.css (`.hero-stars` beside the title, title max-width leaves room);
   per-look STARS list, meta-line rating and Colorfield's meta-band star styling removed.
5. **Lazy screens** (aecae18): Collage, Wrapped, Backup, Stats, Theme, Doubles via `lazyScreen` (hooks.js), preloaded on idle.
   Main chunk 293 → 264 KB gzip; cold start to Home title (4x CPU throttle, slow 4G, 4 runs) ~2.90 → ~2.79 s.

## Verification
- `npm test` green; `npx vite build` green.
- Harness, 6 configurations (colorfield, colorfield:dark, softfocus, nowplaying, videoclub, videoclub:dark):
  - Refactor commit vs main: `cover` **198/198 byte-identical**.
  - Branch head vs main: `cover` 192 compared, 27 differ, all intended: you + you-lower (Wishlist row gone), theme (one group, four
    tiles), double-share (card look picker lists retired looks), home-quick for Colorfield + Now Playing only (rated pick: stars moved
    to the banner; Soft Focus / Video Club already had them). `wishlist` screen removed from the harness.
  - `logos`: 48 compared, 9 differ: Colorfield (light/dark) and Now Playing banners, where wide logos are now narrower to leave room
    for the stars (same as Soft Focus / Video Club already did). Film-page logos identical.
  - Retired card looks render with their own fonts (terminal, grindhouse, editorial-dark, gallery, videostore, archive checked).
- Harness gap found and fixed: a render crash caught by the error boundary didn't fail the run (it now does).

6. **Wishlist data deleted** (Jack: "delete the wishlist data"): `want` is out of useData, sync merge, backups (BACKUP_FIELDS/validators)
   and first-connect checks. On launch, data/chores.js removes the device keys (`shelf-want`, `shelf-want-art`, the two October import
   flags). The next sync save writes the cloud copy without it; an old backup's `want` is ignored on restore. Day snapshots on the
   server keep their old copy until they expire (8 days). An old build on another device could push it back until it updates.

## Open
- Optional: reserve the star room only when the pick has a rating (would also give unrated films a wider logo in Soft Focus / Video Club).
- Branch `claude/project-thread-idaj4q` (director line fix) touches gen-looks.py / Home.jsx / styles.css: its Colorfield star tweak is dead
  after this branch; expect a small conflict whichever merges second.
