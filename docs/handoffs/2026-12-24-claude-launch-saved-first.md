# 2026-12-24: Claude: the saved copy opens at once at launch

- Jack picked "Open the saved copy immediately" after the measurements in [launch black](2026-12-24-claude-launch-black.md).
- `public/sw.js` `page()`: a saved copy is returned right away and the server's is downloaded behind it. Only a load after the "update" message (UpdateBar's
  Reload, Preferences → Check) waits for the server, up to 15 s, as before.
- The crash page's Reload uses the same `reloadToNew` (moved from Prefs.jsx to lib.js), or a broken build would just reopen from the saved copy.
- Tradeoff Jack accepted: the first launch after a deploy opens the previous build, and the bar offers the new one about 4 s in.
- The launch right after THIS ships still goes through the old worker, so the gain starts once the new one has taken over.
- Checked with the real worker in Chromium, browser restarted each time: first paint is about 60 ms whether the server takes 0, 0.4 or 3 s (was 72, 468, 1060);
  deploy, bar, Reload, next launch, offline launch and offline Stats. `npm test`, `flows.cjs`. No styles changed, so no look-by-look run.
- Unknown until Jack launches it: how much of his 1.6 s this removes.
- SHIPPED Dec 24 at Jack's "push": main c8e0fc1, live per version.json.
