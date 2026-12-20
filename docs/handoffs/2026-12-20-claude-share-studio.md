# 2026-12-20 Claude: share/export studio (roadmap step 6, audit A12)

Branch `claude/project-thread-aht63q`, on main 9aa3901. Not merged: waits for Jack's "push".

- One canvas system: `src/components/sharecard.js` (cardCanvas, cardPoster, posterLayout/gridCells, alpha, useCardRender,
  shareImage, fileName) and `src/components/CardStudio.jsx` (LayoutPicker, SizePicker, LookPicker). Wrapped, Collage and the
  double-feature cards all use it; the two old parallel renderers/pickers are gone.
- A12: useCardRender numbers each render, drops stale ones, revokes URLs on replace and unmount; Share uses latest(), so it
  never sends the card you just changed away from (checked in Playwright: change layout, share immediately, bytes match).
- Totals: wrapStats moved to data/watches.js. withRewatches marks each watch (earlier watch on record or Letterboxd flag);
  a film first seen in March and logged as a rewatch in November is one rewatch (was two). allWatches folds watchLog
  keys that are another spelling/year of a shelf film (shelfKeyResolver, also used by reviews, diary.csv import and the
  RSS fallback). Read-side only: stored data unchanged. test/watches.test.mjs.
- Designs (Jack approved from mockups): year card = "One sheet" (poster bleed, huge year, billing block; story adds
  month bars) or "Poster wall"; post 4:5 or story 9:16. Five stars is not featured anywhere (Jack), its shelf on the
  page is gone. Double features: "Share the night as a card" in the night sheet, Double bill or Marquee.
- Harness: themes 56/56 byte-identical vs main. Cover (you, you-lower, diary, stats, year-review, collage) x 14 looks:
  only year-review differs (intended) plus collage in Gallery/Soft Focus, where the title now draws in the real 800
  weight (main drew before that face loaded). New screens: year-card, double-share.
- Prefs: shelf-card-layout (old numbers/fives read as onesheet), shelf-card-size, shelf-double-card, shelf-double-look.
