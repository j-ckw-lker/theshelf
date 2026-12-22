# 2026-12-22 · Claude · Film data check

Branch `claude/project-thread-6e8cc1`, from main 2734b48. Not merged.

All 579 bundled films were compared with TMDB (id, title, year, runtime, directors, cast overlap, artwork still loading). Jack approved the fixes below.

## Changed in collection.json
- Dawn of the Dead is the 2004 remake, not 1978 (Jack confirmed; his season list and Letterboxd said 2004 too).
- Salem's Lot: 183 min (was one episode, 92) and its director. Cowboy Bebop: director. Its 25 min stays: one episode.
- Runtimes that match the discs: PlayTime 123, Variety Lights 98, The White Sheik 87, I Vitelloni 109, La Strada 109, Nights of Cabiria 119, Juliet of the Spirits 145.

## Data effect
Saved data is filed under "name|year", so the year fix changes a key. `src/data/renames.js` moves what was saved on the old key (settings and copies, watches,
On deck, double features, reviews) to the new one on launch. It stays idle for a removed film, or if the 1978 film is added later. Next correction: add a line to `RENAMED`.
On deck's cleanup in App.jsx used to drop anything it hadn't seen live, which lost a film that had just changed key; now it drops only the ones it judged.

## Checked
Unit tests, build, and `flows.cjs` with a new case for the move (it caught the On deck loss). No styles or layout touched, so no visual harness run.

## Left alone
- 18 years that differ from TMDB are Letterboxd's premiere years, and are the key to history.
- One-minute runtime differences, and The Wages of Fear (154 here, 148 on TMDB).
- Not checkable from the repo: films added or re-matched in the app.
