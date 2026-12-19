# 2026-12-19 — Codex: OMDb and barcode reliability

- Base: `a50eff97848687aa5031c9835ce5a42ba66cf5f7` (`origin/main`). Branch: `codex/fix-api-failure-cache`. Scope: stability sprint finding A6. No UI, stored-data, sync, or production changes.
- Reproduction: a TMDB outage during IMDb-ID lookup became a cacheable OMDb `found: false`; an OMDb 503 or non-JSON body became a cacheable `found: true` with empty scores; a UPCitemdb 503 or malformed 200 became a cacheable 404. Four new handler tests failed before the fix.
- Root cause: neither handler validated upstream HTTP success and response shape before applying the confirmed-miss cache path. `imdbIdFor` also treated every non-OK TMDB response as a missing IMDb ID.
- Fix: TMDB/OMDb/UPC outages and malformed responses now return uncached 502 errors. OMDb still caches a confirmed `Response: "False"` movie miss and UPC still caches a valid empty `items` array. The existing UPC 429 behavior remains intact.
- Verification: all 37 tests passed, including five new API contract tests, and `npm run build` passed. No visual change, so the 14-look screenshot comparison was not applicable.
- Next stability work: backup validation and first-connect personal-data detection are the P0 items but require agreeing user-facing restore/connect behavior. Copy/tag conflict merging, watch reconciliation, and held sync-security changes remain separate decisions.
