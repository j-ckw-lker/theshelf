# 2026-12-20 — Claude: pinned filter chips (Library), synced

Base: main ab17262. Branch: `claude/project-thread-2k6f8v`. Jack asked to pin any filter into the row under the Library search and for 4K/Blu-ray to behave like the other chips; he chose synced pins and pre-approved the push.

- Replaces the format pills (d6e1179): the row is now pinned Filter sheet options (default 4K / Blu-ray / DVD), multi-select toggles exactly like the sheet. "All" pill dropped (Clear does it). A pin chip at the end opens the Filter sheet in "Pin filters" mode (tap to pin/unpin, Done).
- Store is generic for any screen: `src/data/pins.js` (`PIN_DEFAULTS`, `pinsFor`, `togglePin`), synced field `pins` in useData (`shelf-pins`, `{ library: ["group:option", …] }`), `D.togglePin(surface, key)`. A screen with no list shows its defaults and never overrides the other device. Merge: `pins3` in merge.js, per screen keyed merge3. New backup/sync field `pins` (validated as object of string lists); older backups simply lack it.
- Tonight's pill row is meant to reuse this with surface `tonight` (add its defaults to PIN_DEFAULTS).
- Verified: npm test (new merge test), harness themes + cover across all 14 looks vs main ab17262.
