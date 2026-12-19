# 2026-12-19 — Codex: first-connect sync protection

**Scope:** implement audit item A2 only: prevent a device whose only personal state is an edited wishlist or On deck entries from being treated as empty during first sync connection. Base: `a50eff97848687aa5031c9835ce5a42ba66cf5f7` (`origin/main`). Branch: `codex/fix-sync-first-connect`; implementation commit: `fee4ef87b6b2d0c2aac6b62a885d70a9edf02e1e`. No merge, deployment, production write, user-data mutation, or sync-format change.

## Reproduction and root cause

- Extracted the existing first-connect predicate without changing its behavior, then exercised synthetic documents matching the real sync payload.
- Before the fix, a document containing only `deck` entries returned `false`. Wishlist-only additions, removals, edits and reordering also all returned `false`.
- Root cause: the predicate in `src/App.jsx` omitted both `deck` and `want`. The wishlist omission was intended to prevent the bundled starter wishlist on a fresh install from counting as personal data, but it also hid every real wishlist change. On first connect to a non-empty cloud document, either case could therefore take the automatic cloud-adoption path instead of the existing user choice screen.

## Changes

- Moved the pure decision into `src/sync-data.js` as `hasPersonalData` so it can be tested independently.
- On deck now counts as personal data when it has entries.
- Wishlist state is compared structurally with the bundled default wishlist. The untouched seed does not count; additions, removals, field edits and order changes do. Object property order alone is ignored.
- `src/App.jsx` uses the same predicate for first connect and empty-cloud pull behavior.
- Added `test/sync-data.test.mjs` and included it in `npm test`. It covers the fresh/legacy-empty cases, deck-only and wishlist-only cases, and each other independent synced field.

## Verification

- Confirmed the pre-fix failures before changing the predicate.
- `npm test`: 13 merge + 19 seasons + 20 sync-data checks passed.
- `npm run build`: passed. Existing large-chunk warning only.
- `git diff --check`: passed.
- No visual files or rendered markup changed; no visual harness run was required.

## Follow-up

- This branch intentionally does not touch passphrase hashing, owner reclaim, atomic sync PUT/version checks, merge schema, or any stored-data shape. Those items remain held unless Jack separately approves them.
- Next safe stability item from the audit is A1 backup validation/restore safety. That work should preserve the current export shape unless Jack approves a schema decision.
- Leave `reviews-wip`, `feat/first-press-intermission`, `claude/project-thread-7lupew`, archived looks and other agents' branches untouched.
