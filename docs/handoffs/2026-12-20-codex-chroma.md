# 2026-12-20 — Codex: Chroma adaptive design

- Request: implement the approved Chroma visual identity for review. Halation is not part of this change.
- Base: `main` 447a763fba29623c8ba79d4a0eec2009e17e372d (after Claude's cleanup). Side branch: `codex/feat-chroma-2026-12-20`.
- Existing looks, collection, sync, import, diary, and editing flows are retained. Chroma is an additional selectable look, not the new default. No production merge or deployment was authorized.

## Implementation

- Registry + generated CSS: graphite (#14171B) and sea-glass (#A8D5C9), Manrope, 7px poster radii, pill controls, neutral Library/You/tab bar. Home's featured pick and Film Detail use local artwork-led ink and background gradients. Tonight's filter and film log sheets share the same local ink on neutral surfaces. Other sheets keep the fixed palette.
- `src/theme/chroma.js`: reuses the existing canvas reader (`services/poster-colors.js`) with the visible backdrop at w300, falling back to a w92 poster and existing same-origin poster proxy on read failure. Bounded in-memory cache (64 successful palettes), in-flight deduplication, timeout and stale-response guards; no persisted palette state or changes to Library color sorting. No read on other looks.
- `src/theme/chroma-palette.js`: deterministic restrained high-contrast accent + dark ambient color, sea-glass fallback for monochrome, invalid or missing art. Color transitions are 300ms, removed for reduced-motion users. Home captures contextual color when opening the filter sheet.
- Existing theme and share-card registry integration uses Chroma's fixed palette. No additional theme options or dependencies.

## Verification

- `npm test` and `npm run build` passed. Three new palette tests cover invalid/monochrome input, determinism, and contrast across 1,080 hue/saturation pairs; seven existing Redis integration cases skipped (credentials not configured).
- Playwright's `chroma` mode captures 15 screens and checks amber, blue and grayscale fixture reads, local Home and film ink, seamless Home gradient, filter/log sheet matching, fixed Library and navigation. It passed.
- Focused `cover` Chroma run (You, Theme, Library filter, quick filter) passed. The full six existing configurations were compared against exact main in the standard four-screen fixture harness: 24/24 byte-identical.
- Runtime fixture screenshots reviewed, plus a separate real-TMDB-art Home and Film Detail check through a local test route (some images did not settle before capture). The hue and fade followed the real artwork. Do not mistake fixture screenshots for generated design boards. Production iOS/Safari and the live sync backend were not exercised by this branch's review.

## Handoff

Review Chroma on a preview or local build; assess with real artwork and on the target iPhone before shipping. Do not merge to main until Jack explicitly approves. For future look changes, update the generator, not looks.css.
