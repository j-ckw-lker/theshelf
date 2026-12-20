# 2026-12-20 — Codex: Chroma switching

- Base `298ae16367bcc9253473d15b65a098c0a48a1af3` on `codex/feat-chroma-color-study-2026-12-20`. Work is on `codex/fix-chroma-switching-2026-12-20`. Chroma remains a review proposal.
- Reproduced a teal flash when switching between films on a slow artwork read. The hook returned the default while the new palette was pending, then transitioned again when the read completed.
- `src/theme/chroma.js` retains the last resolved palette until the new artwork is read. Missing or unreadable artwork still uses the default. The existing effect guard prevents a late result from replacing the current film's palette.
- Added `chroma-switch` coverage to `test/visual/shots.cjs` for delayed, out-of-order and failed image reads. Unit tests, build and the switching check passed. All 28 steady-state captures across the seven look configurations were byte-identical before and after. Redis-dependent tests were skipped without credentials.
- No collection data, settings, production branches or deployment changed. Native iOS and live network behavior remain unverified.
