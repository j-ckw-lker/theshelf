# 2026-12-23 · Claude · Film pages stuttered the first time you opened them

Branch `claude/project-thread-2hoyzn`, base 26d4dbf. Jack, on his iPhone: "a bit of a studder in loading film pages", only on a film's first open. He said "push" for this fix.
No stored data changed.

## Cause
The first time a film opens, its scores, trailer, synopsis and director come from the network, and each landed while the page was still sliding: 2 to 4 redraws
mid-slide, and the title and everything under the synopsis jumped. Later opens have them saved, so they don't.

## Changed
- `useSettled` / `useHeld` (components/StackPage.jsx): what loads late shows as it was until the slide ends, then all of it lands at once, double features included.
  Anything new on a film page that comes from the network should go through `useHeld`.
- Scores and synopsis save their space while loading. `useOverview` replaces the synopsis's hand-made subscription; `useScore` is undefined while asking, null for none.
- Everything from the director down is built after the slide (all at once on a page that doesn't slide in, so scroll positions still restore).

## Measured (live vs this)
- Chromium, 4x slowdown, Soft Focus, first open, 8 films: first frame 113 -> 64 ms, dropped time in the slide 135 -> 97 ms, layout shift 0.083 -> 0.
- Safari's engine in the sandbox: no redraws from late content mid-slide (3 before), but frame times no better than noise. It draws in software, so it can't settle this.
- Tried in passing and no use: turning off single effects (blurs, page shadow, poster), `will-change` on the page.

## Checked
- `npm test`; `flows.cjs` in both engines (new "first visit" case fails on the live build). Five timed out with two runs side by side and passed on their own.
- `themes` + film, person, reviews and sheet screens x 6 looks: 54 shots byte-identical to live. 560 random taps, both engines.
- Not confirmed on Jack's iPhone. If it still stutters there, next suspect is the banner and poster arriving mid-slide.
