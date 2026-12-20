# 2026-12-20 — Codex: visual identity workshop

- Base: `main` at `bffc4257ef582069682e39081c6d7751de7bf04b`; branch `codex/design-workshop-2026-12-20`.
- Scope: checked main, recent commits, agent notes and branch comparisons; brainstormed new looks. User identifies Soft Focus, Colorfield and Now Playing as favorites. No new identity approved.
- Main includes App shell split, review import, synced pinned filters, Tonight 2.0, share/export studio, universal Gallery poster framing, removal of Store mode, status-bar inset and Soft Focus 21px shelf headings. Latest Claude review records green tests/build and prior harness/deploy checks; Codex did not independently run them in this read-only review.
- `claude/project-thread-idaj4q` diverged (one unique commit): Tonight metadata line fix, tested by Claude with long director names; leave untouched and do not assume merged. Other listed Claude branches were behind or identical as of this review.
- Architecture recommendation: finish the shared look-application cleanup before introducing additional looks; preserve existing theme baselines, shared poster framing, accessibility, navigation and user data.
- Exploratory concepts only:
  1. **Chroma** — neutral ink shell with controlled, artwork-derived color in Home hero continuation and Film detail; Library remains neutral and stable. Fallback slate, soft mint; no per-poster rainbow UI or image request dependency.
  2. **Matinée** — cool porcelain, ink/navy, fog blue, cobalt; airy contemporary daylight theme, restrained rectangular geometry and a quiet active tab indicator.
  3. **Halation** — warm soot, muted aubergine, parchment and restrained rose/coral; evocative low-light cinema without fake film grain or retro decoration. More immersive art-to-surface transition and understated compact controls.
- Next safe task: if user selects directions, make side-by-side Home/Library/Film concept mockups with identical content (not app code). Decide which, if any, merits implementation. Once approved, use isolated branch, generated look tokens via scripts/gen-looks.py where applicable and registry integration; run all-config visual harness and tests. No changes to production, settings or data; journal only.
