# 2026-12-24: Claude: title logos saved ahead

- Why: Jack's 10:13 PM recording showed film titles arriving late the first time a film came up. The coordinator said to build it, Jack approved with "push".
- `data/chores.js` now saves every title logo (w500, the size the pages ask for) after the small posters, through the same background job. `warmPosterCache` (paths, w92 only)
  became `warmImageCache` (exact URLs). It starts 12 s after launch, resumes where it stopped, and skips what is already saved.
- Checked against the real TMDB in Chromium with the real worker: closed midway, the second launch finished the rest; 560 logos, 31.6 MB. Then with TMDB unreachable, 15 Shuffles
  each had their logo within 30 ms. `npm test`, `flows.cjs`. No styles changed, so no look-by-look run.
- Limits: it can't tell Wi-Fi from cellular on an iPhone. "When Harry Met Sally" had already been on screen that morning, so its logo was probably saved and its delay
  that night has another cause (perhaps the phone being busy just after launch, in Low Power Mode). Banners are still fetched on first view.
- Branch `claude/project-thread-2hoyzn`, main merged in (e93d529). SHIPPED Dec 24: main cf6faf2, live per version.json. "Deep-clean the whole codebase" is refactoring at the same time: whichever ships second reconciles.
