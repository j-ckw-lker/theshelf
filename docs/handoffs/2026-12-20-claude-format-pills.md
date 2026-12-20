# 2026-12-20 — Claude: Library quick format pills

Base: main aa9667d. Branch: `claude/project-thread-z0gmnf`. Roadmap step 2 of the 2026-12-18 audit. Jack said "lets get it" and picked physical-only on the prototype; merges to main only on "push".

- Pills All / 4K / Blu-ray / DVD under the Library search (`src/features/Library.jsx`, `PILLS`). They are shortcuts into the existing `format` filter group: no new state, the Filter sheet and the pills always agree. A film matches if any physical copy matches, so a 4K + Blu-ray film counts once under either.
- Tap a pill = just that format; tap the only lit pill or All = clear. Non-pill Format picks (Not filled in, Unredeemed, Digital) are preserved. Pills only list formats that exist in the collection; the row hides if fewer than two.
- Digital: no pill (Jack's call). Digital stays in the Filter sheet.
- CSS: one `.fmt-pills` row rule in styles.css; the pills reuse `.chip`, so every look styles them already. No storage keys, data shapes or sync fields changed.
- Verified: harness `themes` (56 shots) and `cover` (14 looks) before/after: only `library`, `library-list`, `library-noresults` differ, in every look; everything else byte-identical (`same`).
- Caveat: bundled data has a format for only 15 of 579 films; the pills are only as useful as Jack's filled-in copies.
