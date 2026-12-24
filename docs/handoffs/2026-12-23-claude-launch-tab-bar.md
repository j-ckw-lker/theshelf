# 2026-12-23: Claude: tab bar flashing under the launch intro

- Ask (Jack, screen recording of a cold launch, "lets fix this before we push"): for 9 frames (0.15 s) just before the brand mark rises, the bottom
  of the tab bar showed under the intro, icons cut off. He didn't name the fault; this is the one visible in the recording.
- Cause, inferred from the frames plus the code: on launch iOS lays the page out about a status bar short of the screen. `#intro` was `fixed; inset: 0`,
  so it stopped short too, while `--drift` (App.jsx `useViewportDrift`) had already pushed the tab bar down to the real bottom, out from under it.
  The short page itself can't be produced in the sandbox; a stand-in (intro ended 62px early) gives the same picture.
- Fix: `#intro` carries a 100px `box-shadow` spread in the page color, so it covers past its own edges. The mark doesn't move and the timing is unchanged.
- `shots.cjs intro` has a new shot per look, `--intro-short`, with the page cut short. Live build: tab bar and shelves show. This branch: one flat color.
- Checked: `intro` in all 6 look/tone combinations vs live, all 42 ordinary frames byte-identical, only the 6 new short shots differ; Glow Strong; Safari's engine
  in three looks; `themes` vs live, only the film page differs (the synopsis change on this branch); `npm test`; `flows.cjs`.
- Not fixed: the roughly 1.6 s of black after tapping the icon comes before the page's first paint. How much is iOS and how much is ours was not measured.
- Branch `claude/project-thread-2hoyzn`, waiting for Jack's "push" together with the synopsis change. Needs a look on his iPhone.
