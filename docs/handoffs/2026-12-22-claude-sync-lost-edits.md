# 2026-12-22 · Claude · Sync could lose edits: both leads were real

Branch `claude/project-thread-i0266n`, base d7ac38f. First slice of the bug hunt Jack approved. **Not merged: waits for his "push".**
No stored data changed shape; api/sync.js is untouched.

## Reproduced on main, then fixed (src/data/sync.js)
1. **An edit swallowed.** When a newer cloud copy matched what the phone already had (something set and set back elsewhere, or two devices making the
   same change), the "next change came from the server" flag stayed up. The next real edit was marked synced and never sent, and the next copy from
   another device then erased it. The flag is gone: `adopt` renders and saves the copy at once (`flushSync`), then records it as synced.
2. **Older data sent over newer.** `shelf-sync-meta` was written whether or not the data was saved. If the phone refused the data save, or the app
   closed between the two writes, the next launch had old data beside a new version number. It then sent the old data over the cloud's newer copy, or
   skipped that copy and overwrote it with the next edit. This also hit plain edits: one the cloud had received was undone there. Now meta is stored
   only when nothing is unsaved (data/saves.js), and catches up when a save works again. Lagging meta is safe, since the merge just runs again.

Also: the after-edit save now checks there is still something to send, so a first upload no longer saves twice.

## Checked
- New `test/sync-client.test.mjs` (in `npm test`): the real `useData` + `useSync` against a stand-in cloud, 11 cases. Of the first 8, six fail on main.
  The other three cover first connect.
- Full `npm test`, build, and the built app in Chromium with two phones on a mocked cloud: no repeat saves when idle, a refused save recovers on reopen.
- No visual harness run: no screen, style or component changed.

## Limits
- Two phones and the real Upstash store weren't tested, only stand-ins.
- If the phone never saved an edit AND it never reached the cloud, closing the app still loses it. That's what the "Not saved yet" bar is for.
- Not fixed, by reading only: a background change queued in the same few milliseconds as an arriving copy could be overwritten by it.
