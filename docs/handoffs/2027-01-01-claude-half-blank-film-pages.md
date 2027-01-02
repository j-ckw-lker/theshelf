# 2027-01-01, Claude: film pages opening without their pictures

Branch `claude/project-thread-cpo7nj`, from ac681ab. Jack's iPhone recording (Glasshouse, five-across wall, Low Power Mode, pages opening with no slide): The Birds opened with no poster, banner or color for
0.57 s, then all of it in one frame. Ley Lines showed its top half only for about 0.07 s. Topaz was fine.

- Cause, reproduced in Safari's engine with the real service worker and about 2,900 saved pictures: every 50 saves the worker counted everything in that cache (`cache.keys()`, to drop the oldest past the cap).
  WebKit answers no other lookup in the cache meanwhile. 45 films opened in a row: the two slow ones (515 and 369 ms; the rest 66 to 231) were the two that met a count (415 and 430 ms). It grows with the number of saved pictures.
  That The Birds met one is inferred: a recording can't show the worker. Ruled out: the page's own work (no block over about 200 ms at 6x slowdown) and the check of saved pictures 12 s after launch.
- Now the worker counts only when the app leaves the screen (`tidy`, sent from main.jsx). Same run: none counted while in use, slowest 233 ms. Never call `keys()` on the picture cache while the app is in use.
  Scripts and fonts are no longer capped by number; `dropOldBuilds` already clears old builds.
- Ley Lines' half page is the iPhone drawing a new page in pieces. It can't be reproduced in the sandbox. It showed because with Reduce Motion on the page appears in a single frame, so those pages now fade in over 0.16 s
  (also softer generally). A mitigation, to be judged on the iPhone. With Reduce Motion off nothing changes.
- Checked: `npm test`, `same` on `themes` for every look against ac681ab, `flows.cjs`, and both motion settings in both engines, phone and laptop.
