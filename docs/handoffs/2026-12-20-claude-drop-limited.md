# 2026-12-20 Claude: drop the "Limited" packaging option

Branch `claude/project-thread-c987qz`. Not merged; waiting on Jack's "push".

- `PACKAGES` no longer has "Limited". `pkgsOf` (the single read path for a copy's packaging) maps a stored "Limited" to
  "Collector's", so synced data and old backups still read fine. Nothing is rewritten in storage; editing a copy saves the new list.
- Edition text and barcode titles: "limited" now parses as Collector's (`parseEdition` in lib.js, `cleanRetailTitle` in scan.js).
- Bundled collection: zero copies used Limited (6 Collector's, all from edition text). App-entered copies live in Jack's synced data.
- Verified: npm test, build; harness `themes` 14 looks byte-identical to main; `cover` 14 looks: only copy-sheet differs (one chip fewer).
