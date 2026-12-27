# 2026-12-27, Claude: Home stays still, first watches in the collage

Branch `claude/project-thread-458jvp`, from main a7d8c2d. Not merged: waits for Jack's "push". No stored data changed.

- Home, "Deal three more" dropped the page to the foot of the new shelves. Cause: the browser's scroll anchoring. The shelves were already excluded from it
  (pinning), so it held on to the button's row instead, and three shelves (743px) landed above it. `.deal-more` is now excluded too (styles.css).
- Collage: a "First watches" chip, on top of the rating chips. It leaves out every watch marked `re` by `withRewatches` (seen before on record, or Letterboxd's
  rewatch flag), so it agrees with the year in review's count of firsts. The card's top line says so and shrinks to fit. "Everything" is now "Any rating",
  since it only ever meant the rating. An empty filtered card says "Nothing fits these filters."

Checked: unit tests; all flows in Chromium, with two new ones (the Home one fails on the old build in Chromium and WebKit, passes on both now);
Home, shelves, Collage and year card before/after in all 11 look configurations, byte for byte: only Collage differs. Not tried on a real iPhone.
