# 2026-12-22 · Claude · Full bug hunt

Branch `claude/project-thread-8gaqlh`, stacked on the sync fix (`claude/project-thread-i0266n`), so merging this brings both. Not merged.
No stored data changes shape. Device-only addition: `shelf-lb-feed.brought` (which watches the Letterboxd feed added on this device).

## Fixed: sync and data
- A cloud copy saved by an older build, lacking a newer field (pins, reviews, challenge), wiped that field here. Now it's kept and sent back.
- A new phone always asked "which copy wins" because the feed and the one-time Gem tagging ran before the passphrase. Feed watches no longer count
  as yours (they join the restored copy), and the finished Gem chore is gone.
- A sync request that never answered blocked sync until relaunch: 20 s limit.
- Logging a day twice ("Watched both") erased its rating and rewatch mark.
- Ratings given on Letterboxd since the export never showed on the film (`deriveFilm`, worked out on read). A rating set in the app still wins.
- Redeeming a disc code didn't set Digital; saving a copy froze it at None. One rule: `copiesUpdate` in data/film.js.
- 1 in 36 copies got a new id on each save (ids starting with "s" were taken for placeholders).
- Notes (film page, challenge) were lost when leaving with the keyboard up: `useDraft`.
- A film added while TMDB was down never got its details; poster and runtime lookups were thrown away if you left early.
- "Fix the match" kept the wrong film's banner and logo.
- Cowboy Bebop and Salem's Lot (TV) showed another film's synopsis, trailer and scores: `movieId`.
- Reviews under two spellings of a title could show twice. The rewatch mark on drafts ignored history from before the app.

## Fixed: screens
- Back, then a quick tap on another film or tab, closed the new page or forgot the tab's page.
- A film removed on another device while its page is open left a dimmed, empty screen.
- Filter counts (Library, Tonight) included films the wall hides.
- Search ignores accents and curly apostrophes. Backup download keeps its file address alive for Safari. Stats no longer mentions the wishlist.

## Checked
- New `test/film.test.mjs`, 5 new cases in `test/sync-client.test.mjs`, and `test/visual/flows.cjs`; run on the old build too, where the bugs show.
- `themes`, `cover` (six looks) and `logos` (three looks) against the previous build: byte-identical except the Gem count on a brand-new device
  (47 to 0 on Tags and Tonight's filters), since the one-time tagging no longer runs there. Tags already made are untouched.
- By reading only, not reproduced: duplicate reviews, the Safari backup download, the rewatch mark on drafts.

## Left alone (would change storage or behavior; Jack decides)
- A Letterboxd watch unlogged on one device can come back from another that hasn't read that feed entry. Needs the seen list synced.
- Films whose Digital was already frozen at None look the same as ones set to None by hand, so they aren't corrected.
- Renaming a custom tag drops its pinned Home shelf. Re-adding a removed film ignores the edition typed the second time.
