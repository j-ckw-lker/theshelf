# 2026-12-20 — Claude: Halation becomes the Glow setting

- Jack's call: retire Halation as a look; its light becomes Theme → Adjust → Glow (Off / Subtle / Strong) for any look on a dark page.
  A slider was proposed by Jack; three steps were agreed instead. Light pages never glow (it reads as a smudge).
- `src/theme/glow.css`, loaded after the look sheets: rims + halo in each look's `--accent` (color-mix) on film tiles, chips, the intro.
  Off by default, so nothing changes for anyone who doesn't turn it on (harness: all looks byte-identical except the Theme page).
- Halation archived (`archive/looks/halation-cut.txt`), still offered on year-in-review/collage/double-feature cards (`RETIRED_LOOKS.halation`).
  Boot script migrates `shelf-look: halation` to Soft Focus with Glow Strong and the same accent (Ember → Peach).
- Open: Halation's Lora + Manrope pairing is gone from the app (Soft Focus is Manrope only). Jack hasn't said whether to move it anywhere.
- Earlier notes: docs/handoffs/2026-12-20-claude-halation-pass.md.
