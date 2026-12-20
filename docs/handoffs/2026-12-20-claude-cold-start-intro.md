# 2026-12-20 — Claude: cold-start intro

- Ask (Jack, thread): a startup animation on cold open like the opening of his promo video (the "THE SHELF" letters rising word by word
  out of a clip, then a red rule). Mocked in Soft Focus and Halation (promo caps vs brand mark); Jack picked the brand mark, no subtitle,
  in whatever look is set, for every look.
- Branch `claude/project-thread-eic9o1`, base main 328dcaa. Not merged; waiting on "push".
- How it works: markup + two small scripts in index.html, so it paints in the first frame with the boot look, before the bundle runs.
  Once per launch (sessionStorage survives reload, not relaunch), skipped with prefers-reduced-motion. Words rise (.42s, second word +.11s),
  glyph fades, accent rule draws at .4s; it leaves (.28s fade) once it has played (~1s) and #root has children, tap skips, 4s hard cap.
  The mark is the Home header's `.brand`, zoomed 2x: the per-look brand selectors were widened to `:is(.hero-top, .intro) .brand` so the
  type stays one set of rules. On the intro "The" takes --label and "Shelf" --accent-text (the header is white over art). Halation adds
  an ember bloom + halo (gen-looks.py).
- Verified: `themes` for all 7 configs, main vs branch, `same` 28/28 byte-identical (harness pre-sets `shelf-intro` so shots skip it).
  New harness mode `shots.cjs intro` (Playwright clock paused, animations seeked) filmed every look; clips in project files intro-anim/.
  npm test green.
- Not verified on a real iPhone: whether iOS keeps sessionStorage when it silently reloads a backgrounded PWA (then a resume that is really
  a reload would skip the intro, which is the right way round).
