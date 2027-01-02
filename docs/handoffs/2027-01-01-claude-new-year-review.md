# 2027-01-01 · Claude · Year in review: the new year from day one

Branch claude/project-thread-rbynkj, base ac681ab. Jack: "needing 2027 for the year in review". Not merged until he says push.

- Cause: the page only offered years that had a watch in them, and fell back to the newest of those. So until the first 2027 watch reached the device, You's "2027 in review" row opened 2026, with no 2027 in the picker.
- Now this year is always in the picker and always opens first ("Nothing logged in 2027 yet." until there is something). No stored data touched.
- One of anything reads as one: "1 watch, 1 different film", and "1 FIRST-TIME WATCH" on the card. `counted` (lib.js) replaced the same ternary written out three times.
- flows.cjs: the year tests leaned on that fallback, so they'd have broken every January. They open the page through `review(p, year)` now and pick 2026, whose watches ship with the app. New case for an empty year and a one-watch year.
- Checked: unit tests; the six year tests in flows.cjs; You, Diary, Stats, year page and year card in every look against main. Only the year page differs: the line under the big number shifts by a fraction of a pixel (its text is split differently). Empty and one-watch 2027 looked at in every look. Not run: the other flows, Safari's engine.
- A thin year's card repeats its posters to fill the sheet, as it always has.
