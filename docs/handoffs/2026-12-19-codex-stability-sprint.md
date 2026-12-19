# 2026-12-19 — Codex: stability sprint

Branch: `codex/fix-stability-sprint`. Base: `a50eff97848687aa5031c9835ce5a42ba66cf5f7` (origin/main). This is a review branch, not a production release.

## Scope (audit A1–A7)

- A1 Backup: validates present fields before import, preserves fields omitted by older backups, shows a confirmation with counts, and requests a pre-restore download for both file and daily cloud restores.
- A2 First connection: detects personal data including wishlist-only and deck-only changes, recognizes untouched bundled wishlist imports, and rejects malformed cloud documents instead of treating them as an empty cloud.
- A3 Conflict merge: merges physical copies with stable IDs and independent tag edits; legacy copies without IDs retain whole-list behavior. Other override lists retain their existing field-level semantics.
- A4 Diary: preserves consecutive-day watches while reconciling the feed.
- A5 Discovery: forwards the TMDB genre filter.
- A6 API reliability: distinguishes upstream failures from confirmed missing scores or barcode results; does not cache outages as misses.
- A7 Offline: waits for successful image cache writes, checks actual cache contents before reporting poster availability, retries on reconnection, and only replaces the cached HTML after its build entry assets are cached.

## Verification

- `npm test`: passed (92 reported checks across merge, seasons, sync, backup, diary, offline, proxy and service-worker suites).
- `npm run build`: passed; Vite reports a large-chunk advisory (largest JS chunk ~869 kB).
- `git diff --check`: passed.
- Browser verification remains outstanding. Attempted Playwright launch; both its bundled Chromium and the system Chromium symlink target were absent. No runtime screenshots, real two-device cloud sync, or iOS PWA offline-launch check are claimed. Unit tests use synthetic/mock data; no live cloud data was accessed.
- Follow-up preview testing found that an automatic safety-copy download initiated after a file chooser or snapshot fetch could be blocked by browser user-gesture rules. File and daily-copy restores now require a separate, direct **Download current backup** click before the destructive restore control is enabled.
- Before a production merge, run the mobile runtime backup/restore and first-connect flows, a real service-worker offline update/relaunch, and review screenshots of Backup & sync. No intentional theme/design changes.

A8 (sync security, atomic server compare-and-set, owner recovery) remains held for a separate approval. No schema migration, production merge, or release requested here.
