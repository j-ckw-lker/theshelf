# 2026-12-23 · Claude · Third speed test and bug hunt

Branch `claude/project-thread-2hoyzn`, base 62c4d4d. Covers everything since 3c7020b (the last hunt). Jack: "bug and speed tests next push whatevers needed after".
No stored data changed.

## Speed: one real regression, fixed
`content-visibility: auto` on the Library's tiles (5d74e8f) made the wall far heavier to scroll. Medians, ms; not an iPhone. "Open" and "back" are the first three frames.

| Safari's engine | 3c7020b | live 62c4d4d | this branch |
|---|---|---|---|
| Soft Focus: scroll, per frame / open a film / back | 30 / 823 / 1106 | 187 / 421 / 280 | 31 / 469 / 300 |
| Now Playing: the same | 33 / 718 / 1129 | 195 / 433 / 278 | 36 / 416 / 291 |

Colorfield showed the same (28 before, 183 live, 28-30 with the rule off). Chromium at 4x slowdown: 17 before, 18-31 live, 17 now.
- The rule is gone. Dropping the wall's shadows while a page is open (faster-taps) gives all of the tap gain by itself; the two together gave no more.
- Launch, tabs and film pages from Home: no change outside run-to-run noise (Chromium, Colorfield, 5 runs).
- Supersedes the `content-visibility` parts of the smooth-loading and faster-taps entries. Those sessions timed taps, never scrolling: time both when touching the wall.

## Bugs fixed (each reproduced on the live build first)
- **One malformed date took the app down.** `fmtDate`'s shared formatter throws where the old call printed "Invalid Date". Now "Unknown date". New since 3c7020b.
- **Film page poster blinked** when the sharp copy took longer than 120 ms: the small one was removed as the sharp one began fading in from nothing. It stays underneath. Older bug.
- **Feels, Seasons, Tags:** while typing a new name, Rename on another row threw it away. It's saved, as Done does.

## Checked
- `npm test`; `flows.cjs` in both engines (two new cases, one on the poster shown failing on the live build). Three cases timed out while several runs shared the machine and passed on their own.
- 1,260 random taps over all looks, both engines: no crash, stuck page or overflow.
- Live vs this branch, `themes` + 10 `cover` screens x 6 looks: only the Library and person walls differ (shadow edges, and the Library is byte-identical to 3c7020b in the two looks
  compared), plus faint pixels on the film page poster's rounded corners from the small copy under it. Glow Strong: only those corners.
- Video Club dark, 3c7020b vs live, all 36 `cover` screens (the gap the last thread left): 18 differ, looked at 12, all changes Jack asked for.
- Not checked on Jack's iPhone.

## Left alone
- 36 films' bundled `views` lack October and November 2026 watches that history.json has, and 22 ratings differ. Jack's phone does show Halloween III's Oct 23 watch, so his synced
  diary covers at least that one. Only a device without his sync would miss them. Changing the bundle is a data change: ask first.
