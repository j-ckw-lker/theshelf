# 2026-12-23 · Claude · The synopsis is there when a film page opens

Branch `claude/project-thread-2hoyzn`, base d9b3722. Jack: "the synopsis lags behind the rest of the top of the page". Waits for his "push". No stored data changed.

- Cause: on a film's first open the synopsis was still downloading, and since d9b3722 it also waited for the slide to end.
- Now all 579 bundled films' synopses come with the app: `src/data/bundled/overviews.json` (67 KB gzipped, its own file, loaded once the app is idle, saved for offline).
  Made by `scripts/gen-overviews.mjs`; run it again when collection.json gains films. One already saved on the device, or written by Jack, still wins.
- Films added in the app still fetch theirs on first open, after the slide.
- Scores, trailer and director still arrive after the slide on a first open.

Checked: `npm test`; `flows.cjs` in both engines (new case: synopsis in the first frame with no request; the TV case now checks the show's synopsis is used).
`themes` + 3 `cover` screens x 6 looks: only film pages differ, because the mocked harness used to have no synopsis to show. Not on Jack's iPhone.
