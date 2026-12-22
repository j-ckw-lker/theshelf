# 2026-12-22 · Claude · Speed pass: launch and Library scrolling

Branch `claude/project-thread-txhfdd`, base 2755fbc, with main 3c99cc2 merged in. Jack approved the pass; it waits for his "push". No stored data changed.

## What was slow (measured: 4x CPU slowdown, simulated networks, real TMDB art, 579 films with made-up tags, copies and watches)
- **Launch, every time:** React's first render. It built the hidden Library (579 posters) and You tabs before Home could show. Parsing the bundle was a small part.
- **Launch on bad signal:** the service worker waited up to 4 seconds for the server before opening the saved copy.
- **First launch after a deploy:** it waited for the whole 270 KB script, two thirds of which (React, the collection) hadn't changed.
- **Library scrolling:** close to smooth even at 4x slowdown once posters are cached (0 frames over 50 ms). The hitches come while posters arrive.

## Changed
- App.jsx: only the tab on screen is drawn at launch; the others are built when idle in a React transition, then stay mounted.
- public/sw.js: the network gets 1 second, then the saved copy opens while the new one downloads behind it. A tap on the update bar's Reload (or
  Preferences > Check) sends the worker "update", so that load waits up to 15 seconds for the new version.
- version.json lists the build's scripts and the worker saves them (`saveScreens`). Without it, a saved copy opened after a deploy could crash on a screen
  whose script was gone from the server. Seen in testing, then fixed.
- vite.config.js: React and collection.json get their own files; a deploy re-downloads about 100 KB.
- Library.jsx: the letter rail keeps its own state (crossing the header used to redraw the wall mid-scroll). Poster is memoized and no longer redraws on load.
- lib.js: `todayISO` no longer starts up the date formatter.

## Results (medians, before -> after)
- First paint to app drawn: about 1.3 s -> 0.8-0.9 s. The intro's own 1.3 s comes on top and was not touched.
- Stalled signal, tap to Home: about 6.6-7.0 s -> 3.2-3.4 s.
- First open after a deploy on a slow connection, tap to Home: about 4.1 s -> 3.1 s.
- Scrolling: differences are within run-to-run noise. Don't claim a scroll win.

## Checked
- `npm test` (new service worker tests: slow signal, Reload, screens saved), `flows.cjs` 14/14, `themes` plus 11 cover screens in all 6 look versions: 84 shots byte-identical to main.
- Real service worker in Chromium: deploy on good signal opens the new build, slow signal opens the saved one then Reload brings the new one, offline Stats
  opens, search tapped before the Library is built still focuses.

## Not worth it (tried or measured)
- Virtualizing the wall. `content-visibility: auto` on posters helped a little in Chromium, but may delay lazy posters in Safari and can't be tested here. `contain` did nothing.
- Not measured on an iPhone; WebKit's numbers will differ.
