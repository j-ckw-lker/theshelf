# 2026-12-22 · Claude · On deck: watched films leave, however the watch arrives

Branch `claude/project-thread-npwyat`, base def3458. Jack: "if a film is logged as watched, it should remove it from the deck"; he said to push when complete.

- Root cause: only `logWatch` (the in-app Log button) took a film off deck. Letterboxd feed and diary.csv imports, and challenge ticks, never touched it.
- Fix: one rule in `src/data/deck.js` (`liveDeck`), read from the film's watches: any watch dated the day it went on deck or later takes it off.
  The special case in `logWatch` is gone. Older watches don't count, so films queued for a rewatch stay.
- Data: a deck item can carry an optional `seen` date, only when a film is put back on deck the day it was watched (so it isn't removed again at once).
  Existing items are untouched. A challenge tick only takes the film off deck; it still doesn't log a watch in the diary.
- Checked: `test/deck.test.mjs` (including the three-way merge keeping a removal); a browser run on main and this branch with a mocked feed
  (feed watch, older feed watch, in-app log, put back same day, reload, challenge tick); `themes` x6 looks byte-identical to main.
- Limit: unlogging a watch doesn't put the film back on deck (same as before).
