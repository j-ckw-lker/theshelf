# 2026-12-20 — Codex: Halation

- Base `447a763fba29623c8ba79d4a0eec2009e17e372d`. Branch `codex/feat-halation-2026-12-20`.
- Jack approved implementing Halation as a separate selectable look. The default remains Colorfield.
- Added the look and its description in `src/theme/looks.js` and `registry.js`. The generated styles come from `scripts/gen-looks.py`.
- Halation uses warm ivory, ember accents, dark burgundy surfaces, Lora headings and tighter controls. Static CSS adds light at artwork edges and poster frames without image analysis. Home gets a neutral wrapper class for its gradient.
- Added a selection, reload and switch-back check to `test/visual/shots.cjs`. It passed alongside the build and unit tests. The visual harness captured Home, shelves, Film Detail and Library for all looks. All 24 existing-look captures were byte-identical to the baseline. Seven credential-dependent tests were skipped.
- No collection data, sync behavior or production settings changed. Native iOS rendering remains to be reviewed. Keep this branch for review and leave main and the separate Chroma branches untouched.
