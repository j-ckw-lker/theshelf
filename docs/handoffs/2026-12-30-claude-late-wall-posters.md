# 2026-12-30, Claude: the Library's posters loaded late

Branch `claude/project-thread-wb5bs6`, on top of 4efac47. Jack's five-across wall showed empty tiles that filled in after a wait.

- Not the poster server (fast) and not the tint work: nothing on the wall changed. The service worker kept at most 2,500 pictures and dropped the oldest first. Posters at three sizes plus logos is already about 2,300 for this collection, and Cover Flow adds a w342 per film, so ordinary browsing pushed the wall's own w185 posters out and they had to download again.
- Reproduced with the real worker and real posters: after wall, saved copies, logos, Cover Flow and 400 banners, 379 of 579 wall posters were left. With the new cap (6,000), all 579.
- `data/chores.js` now saves every poster at w185 too, about 10 MB once, so the five-across wall and Home's shelves don't wait on a first visit either. Took under a minute in the sandbox, idle.
- With the pictures saved, a screen of 28 drew in about 50 ms; without, 1.4 to 3.7 s.
- Inferred, not seen: that Jack's phone was over the old cap. After this ships, the first launch still has to download what was dropped.
