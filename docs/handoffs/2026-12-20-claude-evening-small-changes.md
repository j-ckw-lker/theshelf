# 2026-12-20 — Claude: evening changes without their own entry

Small items from Dec 20 threads that shipped without a dedicated journal file. All on main, each at Jack's "push", deploys green.
The bigger items of the day have their own entries (cleanup-trim, share-studio, poster-framing, halation-pass, glow-setting,
cold-start-intro, pin-reorder, tonight-2, tonight-meta-line, cut-store-mode, drop-limited, pinned-filters).

- **Now Playing hero buttons** (5410147, themes.css): Shuffle leads on the left in the accent fill, Details on the right in black with an outline.
- **Video Club hero buttons** (d24098a, gen-looks.py → looks.css): Pick another leads on the left, Details right with outline, like Colorfield
  and Soft Focus.
- **Gem tags** (32a3a68, data/chores.js): one-time, per-device chore tags 47 under-the-radar films (rated 4★+, fewer than 1,000 TMDB votes) as
  Gem; flag `shelf-gems-2026-12` so it never reruns. Adds tags only; nothing removed.
- **Gem / Comfort filters** (4dd92df): Gem chip in Tonight's Mood; Comfort + Gem in Library's Watching section (Jack: no separate Tags
  section for two tags).
- **Year-in-review hours** (1566f3c, b750421, 852c486): hours join the year card's headline numbers and count every watch, using cached TMDB
  runtimes for films not on the shelf. The lookup tries any year and prefers a matching title; Letterboxd entries that are really miniseries
  (e.g. 11.22.63) fall back to the TV show and sum its episodes (api/tmdb.js allowlist gained `/search/tv` and `/tv/:id/season/:n`). Runtime
  cache key is `shelf-watch-runtime-v3` (v1/v2 values dropped because they came from looser matching). The year page lists films still
  missing a runtime. Expected total is close to, not equal to, Letterboxd's: the rest is per-film runtime differences.
- Checks: the threads ran npm test and the visual harness for the visual items; see their commits. This entry is a log only (no code).
