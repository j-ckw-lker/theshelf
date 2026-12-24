# 2026-12-24: Claude: the black before the launch intro (measured, nothing changed)

- In Jack's recording it is black for about 1.6 s after the app opens, then the page color, then about 0.3 s until the app has drawn.
- Ours, by design: `public/sw.js` `page()` waits up to 1 s for the server's copy of index.html before opening the saved one. The screen can't show anything until then.
- Lab numbers (Chromium, service worker warm, browser restarted each time, median of 3), time to first paint at normal CPU / 4x slower:
  server answers at once 72 / 136 ms; after 150 ms 216 / 280; after 400 ms 468 / 540; after 3 s 1060 / 1128.
  Saved copy first, server at 400 ms: 64 / 136 ms, the same as an instant server. So the wait passes straight through to the black.
- The live site took 0.2 to 0.43 s to answer from the sandbox, with a new connection. A phone's own figure is unknown.
- So of the 1.6 s, the wait can be anything up to 1 s and loading the page itself about 0.1 s. The rest is iOS. The exact split needs the phone: a launch in
  airplane mode skips the wait, so its black time against a normal launch's shows it.
- Proposed to Jack: open the saved copy at once. Cost: the first launch after a deploy opens the previous build, with UpdateBar offering Reload.
