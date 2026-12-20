# 2026-12-20 Claude: Tonight picker 2.0 (roadmap step 3)

Branch `claude/project-thread-ytmig5`. Not merged; waiting on Jack's "push".

- Home: quick pills under the hero buttons (100 minutes, Comfort, Unseen). They're shortcuts into existing Tonight filters
  (length u100, mood comfort, seen never), so the sheet and pills can't disagree. Finish-by and 90 minutes were prototyped and dropped by Jack.
- One-line reason under the hero (never logged / years since last watch, 5 stars, in-season season, first feel).
- "Shortlist 3" toggle (device pref `shelf-tonight-three`): three rows with reasons; tap = make hero, tap hero row = open,
  ✕ = not tonight. Skips (`home.skip`) and the shortlist (`home.short`) live in device-only `shelf-home`, which resets daily.
  Jack approved this storage. Nothing synced, no film data touched. The filter sheet count honours skips (`tonightTest`).
- No skip on the hero on purpose: Pick another already keeps a film out until the pool is exhausted.
- Verified: npm test, build; harness `themes` all 14 looks vs main: only home + home-shelves differ (content moved down);
  film + library identical; tonight-filters sheet identical in 14 looks. New harness screens: home-shortlist, home-quick.
