# 2026-12-30, Claude: Glasshouse's tint, evened out between films

Branch `claude/project-thread-wb5bs6`, on top of b383f18. Shipped the same day on Jack's "push". He found the stronger tint "too much" on some films and "ideal" on others, and asked to even it out. His fallback is scrapping the Glasshouse boost.

- Measured the page color each of the 579 bundled posters makes: the top tenth is over twice as loud as the median. How much of the poster is vivid, times how much of the light it keeps, predicts it well enough (r = 0.90), and both come from the reading already stored, so nothing is re-read.
- `calmOf` / `useFilmTint` (poster-colors.js) give every wash a `--calm` from 0.65 to 1. Only Glasshouse's rules use it: it scales both the color and the strength, on Home, film pages, the foot and Cover Flow. about half the posters stay at exactly 1.
- To undo the boost instead: Glasshouse's `--rich` 1.3 (foot 1.7), light 0.34 / strong 0.6, Home 0.5 / 0.8, Cover Flow 1.3, and drop `--calm`.
- Jack then sent three that were too much on the live build: Fist of Fury (Home), Chinatown and Evil Dead (film pages). Bright, vivid pictures were still held up by the `--least` floors, so those now scale with `--calm` too; all three land a little calmer than before the boost.
