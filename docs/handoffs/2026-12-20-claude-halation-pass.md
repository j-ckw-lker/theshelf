# 2026-12-20 — Claude: Halation pass

- Halation (Codex, main a357433) went live before this review. Jack asked for these fixes and said "push", and asked for Codex's handoff note to be removed (its "keep off main" line was stale). Its useful facts are here and in CLAUDE.md.
- What Codex built: dark-only look, Lora 600 headings + Manrope, peach primary #F2AA82 on #151315, tighter radii. `shots.cjs halation` checks selection, reload and switch-back.
- Fixed: the glow was invisible on real art. It is now a screen-blended ember bloom inside `.hero-bg` / `.film-hero`, masked out before the banner's bottom edge, plus stronger ember rims on posters and the filled button. The maroon band under the banner (and the `home-content` hook in Home.jsx that only it used) is gone.
- Fixed: Home buttons. Halation joins SWAP, so Pick another is the wide filled button and Details is outlined.
- Fixed: shelf titles 21px to 18px (Lora is wide; "Scored by Bernard Herrmann" wrapped).
- Cleanup: hard-coded hex in the Halation block replaced by tokens (`--ember-rgb`, `--rim-rgb`, `--raised`, `--rule`, `--accent-rgb`). Theme blurb "Warm ivory and ember light" became "Ember on near-black" (it has no light tone).
- Added (Jack): accent picker with Soft Focus's set: Ember (own), Lavender, Mint, Sky in gen-accents.py. Soft Focus's Peach left out, it duplicates Ember. Banner bloom and poster rims stay ember; the filled button's glow follows the accent.
- Verified: harness before/after on all seven looks/tones; only Halation differs.
- Follow-up (Jack): poster glow now shows top and bottom too (horizontal rows clip overflow-y, so Halation's `.shelf-row` and chip rows get padding-block with a matching negative margin). Faint ember glow on chips. Ember deepened to #E88A5C (links #EF9A6C) and Soft Focus's Peach added back as its own dot.
- Follow-up 2 (Jack): Home banner bloom a few notches softer (.38 bloom, .16 edge vs film page .72/.34). Glow (--ember-rgb/--rim-rgb) now follows the accent via gen-accents.py `glow=True`; Ember keeps its red bloom.
- Follow-up 3 (Jack): banner glow removed entirely (Home and film page). Glow now lives only on poster rims, chips and the filled button.
