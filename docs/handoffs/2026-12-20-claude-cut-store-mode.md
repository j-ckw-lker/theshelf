# 2026-12-20 Claude: scanning only adds films (Store mode cut)

Jack: "scanning functionality should be reduced to adding films to library. the home tab scanner can go."

- Removed Store mode: the Home hero's barcode button, `StoreSheet` (own it? upgrade? wishlist?), `src/features/Store.jsx`.
- Scanning lives only in Add a film (Library → Add a film → Scan). `CameraScan` moved into `features/Add.jsx`; CSS `.store-*` → `.scan-cam/.scan-frame/.scan-hint`, the result/verdict styles deleted.
- `src/scan.js` keeps `cleanRetailTitle`, `editionFrom`, `startScanner`; dropped `findOnShelf`/similarity/`FORMAT_RANK` (Store-only).
- Barcode cache `shelf-upc` (device-local) unchanged in shape; Add no longer writes the `key` field, which only Store mode read. Old entries still work.
- Dead `prefill.scan` path in AddSheet removed (nothing set it).
- Verified: `npm test` 21/21, build OK; harness `themes` ×14 looks vs main: only the 14 Home shots differ (scan button gone); `cover` ×14 looks (462 shots) with `same`: only home, home-quick, home-pinned differ (the button), everything else byte-identical.
