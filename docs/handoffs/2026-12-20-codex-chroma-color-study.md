# 2026-12-20 — Codex: Chroma color study

- Base `e111209f2174e4fcb689c74c21da7ce7f519475a` on `codex/feat-chroma-2026-12-20`.
- Working branch `codex/feat-chroma-color-study-2026-12-20`. Jack requested screenshots of a more immersive Chroma direction. This branch remains a review proposal.
- Increased saturation and lightness variation across artwork-derived fields, surfaces and ink in `src/theme/chroma-palette.js`. Luminance limits keep warm hues readable. The generated styles in `scripts/gen-looks.py` extend color into Home shelves, Film Detail and contextual sheets. Library and navigation remain graphite.
- Updated the Home color transitions and palette/visual assertions. The generated CSS is in `src/theme/looks.css`. No collection, sync or production settings were changed.
- Review captures use alternate TMDB backdrops for Thief, Suspiria and Paris, Texas in an isolated browser. The app's saved artwork choices remain unchanged. Personal review text was disabled in the capture fixture. Actual colors depend on the selected artwork.
- Build and unit tests passed. Visual checks cover adaptive palettes and existing themes. The Redis integration tests require credentials and were skipped. Native iOS and live sync remain untested.
- Next step is Jack's visual review. Keep the existing Chroma branch and main untouched until he chooses a direction.
