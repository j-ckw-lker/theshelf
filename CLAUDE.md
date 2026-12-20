# The Shelf — notes for Claude

Jack's personal PWA for his physical film collection (~600 films, 4K / boutique labels), synced with his Letterboxd (j_ck).
Personal use only, not a product. Production: https://theshelf-psi.vercel.app (Vercel project `theshelf`, auto-deploys from `main`).

## Workflow (Jack's standing rules)
- Work on a side branch (`fix/…`, `feat/…`), push the branch. **Merge to `main` and push only when Jack says "push".**
- After pushing main, confirm the deploy: `gh api repos/j-ckw-lker/theshelf/commits/<sha>/status --jq .state` → `success`.
- "Be mindful of not causing issues elsewhere": every visual change gets a before/after run of the visual harness across ALL looks
  (see Testing). Only the looks/screens you meant to change may differ. Say what you checked.
- Deleting remote branches from the cloud sandbox fails (403 from the proxy); merged branches pile up and get deleted via the browser.
- Never put API keys, the sync passphrase or other secrets in code, commits or chat. They live in Vercel env vars.

## Stack and layout
- React 18 + Vite, plain CSS, no router. `src/App.jsx` (~620 lines) is only the shell: tabs and tab memory, page stack, overlays, state composition.
  - `src/features/` one file per screen family: Home, Library (+ person/label lists), Film (+ log, artwork, copy, details sheets), Add, Doubles,
    Deck, Diary, Reviews, Stats, Wrapped (year in review), Collage, cards (share card designs: year, double features), Backup (sync + imports), Store (barcode mode), Wishlist, Theme, Prefs, Tags, You.
  - `src/components/` shared UI: sharecard (one canvas kit + useCardRender + shareImage for every share image; CardStudio = its pickers), Icon, Poster/Banner, Sheet (+ body scroll lock), StackPage, LogoTitle (logo measuring + cache live here, with the
    title, on purpose), controls (Switch, rows, stars, bars, toast, press menu), motion (view transitions, Library reflow).
  - `src/data/` stored data and derivation: `useData` (all collection data), `sync` (cloud sync), `prefs` (usePref/useStored), `film` (deriveFilm),
    `history` (Letterboxd export, taste model, shelfKeyResolver), `watches` (allWatches, rewatch provenance, wrapStats). `src/services/` client fetch + cache: images, scores (OMDb), film-info (synopsis,
    trailer, director), art, poster-colors, upc, letterboxd feed. `src/hooks.js` generic hooks (useEvent, useLongPress, useSwipeBack).
  - Rule: features import from components/data/services/theme and each other, never from App.jsx. No import cycles.
- `src/theme/`: `looks.js` the look list (plain data, also read by vite.config.js for index.html's boot script), `registry.js` everything
  else about looks (tones, accents, applyLook, Theme page groups, palettes), `styles.css` base styles, `themes.css` the original looks, `looks.css` the six handoff looks — **generated**:
  edit `scripts/gen-looks.py` and run `python3 scripts/gen-looks.py`. Never hand-edit looks.css.
- `src/shelves.js` Home shelf recipes and dealing; `src/pairs.js` double features; `src/seasons.js`; `src/streaming.js`;
  `src/imports.js` Letterboxd/CSV imports; `src/merge.js` three-way sync merge; `src/history.json` ratings/diary from the Letterboxd export.
- `api/` Vercel functions: `tmdb.js` (TMDB proxy, param allowlist), `img.js` (TMDB image proxy w92/w185/w342, jpg/png only),
  `omdb.js` (critic scores), `letterboxd.js` (RSS diary sync), `sync.js` (cloud backup, Upstash/KV), `upc.js` (barcode lookup).
  Env var names: TMDB_API_KEY, OMDB_API_KEY, KV_REST_API_URL/TOKEN or UPSTASH_REDIS_REST_URL/TOKEN.
- `public/sw.js` service worker: TMDB images cache-first. Users may need to reopen the app to get a new build.

## Data model
- Film = bundled data + user overrides `u` (poster, backdrop, backdropPos, logo, tags, rating, copies, digital, …) + optional `u.match`
  (TMDB re-match). `u.logo`: chosen title logo path, or `"none"` for text only. Copies are physical; Digital is a film-level setting.
- Prefs: `usePref(key, default)` stores scalar strings only (no function updaters). Arrays/objects → `useStored` (JSON, updaters).
- Key prefs: `shelf-look` (theme id), `shelf-catalog-tone` (light/dark/auto, shared by all two-tone looks), `shelf-theme` (Archive Mix/Champagne),
  `shelf-np-accent`, `shelf-title-style` (logo/text), `shelf-pinned-shelves`.
- Pinned chips (Library filter row, Tonight): synced `pins` in useData, one list per screen, helpers in `src/data/pins.js`.

## Themes
- Registry: `LOOKS` in `src/theme/looks.js` (name, brand words, "pick another" wording, status-bar colors). Two-tone looks: `TONED`
  (editorial, videoclub, gallery, colorfield) get `html[data-tone="dark"]`.
- Cut looks (Neon, Catalog, Giallo, Technicolor, Noir, After Hours) live in `archive/looks/` (not bundled) with restore steps.
- Applied as `html[data-look=<id>]` (+ `data-tone`, `data-accent` for Now Playing). Everything reads CSS variables
  (--bg, --label, --accent, --accent-text, …), so new screens theme themselves if they use the variables.
- Theme page (You → Theme): tiles grouped "Main features" / "Midnight movies" (`THEME_GROUPS`), swatches read from each look's own CSS
  via `lookPalette()`. Collage and year-in-review look pickers use the same palettes.
- The six handoff looks follow Jack's "The Shelf Claude Design Specs" (palettes, fonts, radii; kept in the Claude project's knowledge,
  not the repo) except: the Home banner stays full-bleed in every look (Jack's call). Dark tones of the light looks are extrapolated.

## Title logos (lots of past bugs here — test all cases)
- `LogoTitle` → `LogoTitleArt`. TMDB `.svg` logos are always requested as `.png` (Safari can't size SVGs; 0px titles).
- Each logo's tone is measured on a canvas and cached in localStorage (`shelf-logo-art-v1`, see `src/components/LogoTitle.jsx`): `dark` → flipped light with
  `invert(1) hue-rotate(180deg)` (never a silhouette), `vivid` (mostly strong color) → Terminal/Noir lift it before tinting, `light`, `empty`.
- Light looks' film page: dark logos keep their colors; light/vivid logos are replaced by the name in the look's type (`.logo-alt`).
- Always check: white, black, outlined, banner-backed, red, navy, tall logos × several looks. `test/visual/shots.cjs logos` does this.

## Testing
- `npm test` (merge + seasons unit tests), `npx vite build`.
- Visual harness (Playwright, everything mocked with SVGs, offline): see header of `test/visual/shots.cjs`.
  Baseline = build of `main` in a git worktree served on another port. Typical: `themes` for all looks on both builds, then `diff`.
  Runs are deterministic (fixed clock, fonts awaited, errors exit 1): for refactors use `same` (byte-for-byte), not `diff`.
- Preview servers started in the sandbox can die between commands; start with `setsid nohup npx vite preview --port 4173 &`.

## Cross-agent session handoff
Read [AGENT_HANDOFF.md](AGENT_HANDOFF.md) and recent `docs/handoffs/` entries at the start of each session. Add your own dated entry on your side branch after substantive work, and never treat another agent's unmerged branch as approved production code.
