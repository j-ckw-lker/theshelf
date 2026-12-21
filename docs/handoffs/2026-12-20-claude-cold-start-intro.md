# 2026-12-20 — Claude: cold-start intro

- Ask (Jack, thread): a startup animation on cold open like the opening of his promo video (the "THE SHELF" letters rising word by word
  out of a clip, then a red rule). Mocked in Soft Focus and Halation (promo caps vs brand mark); Jack picked the brand mark, no subtitle,
  in whatever look is set, for every look.
- Branch `claude/project-thread-eic9o1`, base main 328dcaa. SHIPPED at Jack's "push" each time, deploys green:
  6431666 (first version), f8ee71a (CSS-started, slower), 5b79a06 (no boxed glow), 5048f06 (Dec 21: held until the app's first frame).
  Branch merged; delete via Chrome.
- Current state (Dec 21): see the last follow-up below; CLAUDE.md "Cold-start intro" is the short version.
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

## Follow-up (same day): slower, starts sooner
- Jack: "slow the animation down a bit, let the animation start quicker from pressing app icon". Cause of the late start: `.go` was added
  by script after a font wait, and the script only ran once the app bundle let go of the main thread. At 6x CPU throttle the rise began at
  ~1060ms (after the app had drawn); now the animations are plain CSS on `html[data-intro] #intro` and start with the first paint (~215ms,
  same throttle). Timings ~1.4x: words .6s (+.16s), rule .45s at .55s, exit .35s; it leaves 300ms after the rule's animationend.
- `themes` 28/28 byte-identical vs main again.

## Follow-up: boxes in the Halation glow (Jack's iPhone screenshot)
- The letter halo was a text-shadow inside each word's overflow clip, so the clips cut it into rectangles (reproduced in Chromium with the
  bloom hidden; the bright bloom masked it there). Halo is now `filter: drop-shadow` on `.brand`, outside the clips (eba2147, main 5b79a06).
  Later moved with the rest of Halation into `src/theme/glow.css` (Glow setting, 96fee0b).

## Follow-up (Dec 21): iPhone jank (Jack's screen recording)
- Frames: ~1.7s black iOS launch, then ~170ms fade from black to light grey (an unpainted, white web view), then a hard cut to the intro
  already half risen with the tab bar showing. So iOS put the page on screen only once the app had rendered, and the CSS rise (started at
  first paint) had run unseen. Not reproducible in Chromium (it paints at once); no WebKit in the sandbox.
- Fix: rise held (animation-play-state) until `.go`, added two frames after #root gets children (1.5s fallback). Plus an invisible 64px
  data-URI image in the intro so WebKit's "visually non-empty" check (200 chars or 32x32 image pixels) passes as soon as the CSS is in,
  meant to paint the background instead of the white launch fade. That second part is the WebKit heuristic as I understand it; NOT yet
  confirmed on the phone (asked Jack whether the grey flash is gone). If it isn't, next suspect: pending web-font loads also hold WebKit's
  first paint; preloading the brand font is the next thing to try. Shipped main 5048f06, deploy green. `themes` 24/24 byte-identical vs main. Halation was cut on main meanwhile (its intro bloom went with it).
