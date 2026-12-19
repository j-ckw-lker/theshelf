# 2026-12-19 — Claude: sync hardening (held Dec 17 audit items)

Base: main 9715e85. Branch: fix/sync-hardening. Approved by Jack ("yes on security items"); merges to main only on "push".

- `api/sync.js` passphrase hash is now salted scrypt (`scrypt$N$r$p$salt$hash`). Legacy SHA-256 owner records still verify and are swapped for scrypt (compare-and-set) on the first good request. No re-claim, no lock-out.
- Every saved document carries `lock` (the owner record); GET, snapshot and 409 responses strip it. If `shelf:owner` disappears, only the passphrase matching the lock in shelf:data / prev / a snapshot restores it. Copies from before locks existed can't vouch for anyone, so the API refuses (503) instead of letting the first caller claim existing data.
- PUT version check is atomic: a Lua script writes shelf:data only if `shelf:ver` still holds the base version (also writes prev + snapshot). `shelf:ver` is seeded/levelled from the document for older stores.
- Tests: `test/sync-api.test.mjs` runs the handler against a real local redis-server (skips without one). 6 of 7 fail on the old handler, including the concurrent-save race.
- Production effect after merge: first sync rewrites shelf:owner to scrypt and adds shelf:ver. Data untouched.
