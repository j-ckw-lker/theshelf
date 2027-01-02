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
- React 18 + Vite, plain CSS, no router. `src/App.jsx` (~460 lines) is only the shell: tabs and tab memory, page stack, overlays, state composition.
  Rare screens (Collage, Wrapped, Backup, Stats, Theme, Doubles) are `lazyScreen`s (hooks.js), preloaded when the app goes idle.
  - `src/features/` one file per screen family: Home, Library (+ person/label lists), Flow (its Cover Flow view), Film (+ log, artwork, copy, details sheets), Add, Doubles,
    Deck, Diary, Reviews, Challenge (Cult of Personality 2027), Stats, Wrapped (year in review), Collage, cards (share card designs: year, double features), Backup (sync + imports), Theme, Prefs, Tags, You.
  - `src/components/` shared UI: MovieSearch (TMDB search-as-you-type + result row: Add, fix match, challenge swap), sharecard (one canvas kit + useCardRender + shareImage for every share image; display type goes through `K.disp`, which never asks for a weight the face lacks; CardStudio = its pickers + `useCardStyle`, a card's look and accent; accents in theme/card-accents.js), Icon, Poster/Banner, Sheet (+ body scroll lock), StackPage, LogoTitle (logo measuring + cache live here, with the
    title, on purpose), controls (Switch, rows, stars, DateField, YearPick, JumpNav, bars, toast, press menu), PinRow (the pinned filter row on Home and in the Library).
  - `src/data/` stored data and derivation: `useData` (all stored data), `collection` (useCollection: films, removed, shelf films), `chores`
    (background upkeep: digital fold, Letterboxd backfill, TMDB lookup, posters and title logos saved ahead), `sync` + `sync-data` + `merge` (cloud sync, three-way merge),
    `backup-data`, `prefs` (usePref/useStored), `saves` (every save of data or settings; a failed one stays in memory and UpdateBar says so), `film` (deriveFilm), `copies` (formats, packaging, labels, edition notes), `history` (Letterboxd export,
    normTitle, shelfKeyResolver), `watches` (allWatches, rewatch provenance, wrapStats), `reviews` (useReviews), `diary`, `pins`, `groups` (Feels and Seasons: one set of add/rename/hide/remove), `bulk` (editing several films at once), `deck` (On deck: a film leaves only when taken off or watched, never for its age), `picks` (Tonight's pick + what's been shown), `shelves` (Home recipes),
    `pairs` (double features), `seasons`. Bundled JSON (collection, history, reviews export, seasons, curated…) in `src/data/bundled/`.
  - `src/services/` client fetch + cache: tmdb (proxy fetch, img URLs, shapeTmdbMovie), images, scores (OMDb), film-info (synopsis, trailer, director),
    art, poster-colors, upc, scan, streaming, offline, letterboxd feed. `src/lib.js` small generic helpers only (storage, dates incl. dayDate, formatting, RNG).
    `src/hooks.js` generic hooks (useEvent, useLongPress, useSwipeBack, lazyScreen, reduceMotion).
  - Rule: features import from components/data/services/theme and each other, never from App.jsx. No import cycles.
- `src/theme/`: `looks.js` the look list + `DEFAULT_LOOK` (plain data, also read by vite.config.js for index.html's boot script), `registry.js` everything
  else about looks (useLook/useLookId, tones, accents, applyLook, card palettes), `styles.css` base styles (every look builds on them), `themes.css`
  Now Playing, `looks.css` every other look — **generated**: edit `scripts/gen-looks.py` and run `python3 scripts/gen-looks.py`.
  Never hand-edit looks.css or accents.*. `card-looks.js` + `card-fonts.css`: retired looks that share cards can still wear.
- `api/` Vercel functions: `tmdb.js` (TMDB proxy, param allowlist), `img.js` (TMDB image proxy w92/w185/w342, jpg/png only),
  `omdb.js` (critic scores), `letterboxd.js` (RSS diary sync), `sync.js` (cloud backup, Upstash/KV), `upc.js` (barcode lookup).
  Shared helpers in `api/_lib/` (underscore: not deployed as endpoints): `origin.js`, `tmdb.js` (the one place that calls TMDB with the key).
  Env var names: TMDB_API_KEY, OMDB_API_KEY, KV_REST_API_URL/TOKEN or UPSTASH_REDIS_REST_URL/TOKEN.
- `public/sw.js` service worker: TMDB images cache-first. On launch the saved build opens at once (Dec 24: waiting for the server was up to 1s of black screen);
  the new one downloads behind it, and UpdateBar offers Reload (`reloadToNew`, which waits for it; the crash page uses it too). So the first launch after a deploy shows the old build. version.json lists the build's scripts so lazy screens get saved too.
  It keeps the scripts of the last two builds and drops older ones.
  Never call `keys()` on the picture cache while the app is in use: Safari's engine holds every picture back until it's done (half a second of blank film page, Jan 1). `tidy` does it as the app leaves the screen.
- Cover Flow (Dec 25, Library's third view, `features/Flow.jsx`): an empty native scroller takes the swipes, so the flick is the phone's own; 17 reused covers follow its position in one rAF loop outside React.
  Reflections are drawn once per poster, the page's light eases (keeping up with a hard flick would strobe), and nothing on the page scrolls down. Holding it opens the current film's menu. The view is `shelf-libview` (`LIBRARY_VIEWS`).
  Safari shows a cover mirrored past the halfway point of a flip, so it's hidden there.
- Launch draws only the tab on screen; Library and You are built when idle (App.jsx `built`), then stay mounted. Don't add work to App's first render lightly:
  it is most of the launch time. React and collection.json are their own files (vite.config.js), so a deploy re-downloads about 100 KB, not 270.

## Data model
- Film = bundled data + user overrides `u` (poster, backdrop, backdropPos, logo, tags, rating, copies, digital, …) + optional `u.match`
  (TMDB re-match). `u.logo`: chosen title logo path, or `"none"` for text only. Copies are physical; Digital is a film-level setting.
- Scanning (Add a film): `services/scan.js` runs the camera and must always stop it; `services/upc.js` turns the shop's title into film + edition and waits out the database's 6-a-minute limit. A label only counts
  by its full name ("Broken Arrow" is a film). Test with `ONLY=scan: node test/visual/flows.cjs`.
- Prefs: `usePref(key, default)` stores scalar strings only (no function updaters). Arrays/objects → `useStored` (JSON, updaters).
- Key prefs: `shelf-look` (theme id), `shelf-catalog-tone` (light/dark/auto, shared by all two-tone looks), `shelf-accents` (per-look accent map,
  Now Playing included; old `shelf-np-accent` is read as its fallback), `shelf-title-style` (logo/text), `shelf-pinned-shelves`.
- Wishlist: binned and its data deleted Dec 20 2026 (Jack). Old `want` in cloud copies or backups is ignored and dropped on the next save; device keys cleared by data/chores.js.
- Pinned review (`u.pinnedReview`, one per film): the day of the review its page leads with, not its id, which changes as a draft becomes the feed's copy and then the export's. Rules in `leadReview` / `canPin` (reviews.js).
- Blocked from Home's shelves: `u.offShelves` (hold menu, Preferences). Only `dealShelves` reads it; Library, search, See all and Tonight ignore it.
- Countries: `u.countries` (codes) replaces TMDB's list whole, and survives a re-match; `film.tmdbCountries` is TMDB's. Edited in Edit details, names and the pick list in `src/data/countries.js`.
- Home deals a shelf only with 8 films, a director's with 4 (`enough`, shelves.js); pinned ones are exempt, Tonight's filters unaffected.
- Pinned shelves on Home: device list `shelf-pinned-shelves`, in order. Hold a pinned shelf's name (or drag it with a mouse) to reorder; pinned shelves fold to their names meanwhile. A pin that can't be dealt today keeps its place (`moveShown`, pins.js).
- Pinned chips (Library filter row, Tonight): synced `pins` in useData, one list per screen, helpers in `src/data/pins.js`.
- Cult of Personality 2027 (You → row, `features/Challenge.jsx`): 53 slots bundled in `src/data/bundled/cop2027.json` (TMDB ids checked
  against each film's cast/crew). Synced field `cop` stores only per-slot overrides (date = done, rating, note, credit, swapped film, poster),
  so the seed is never written and can't overwrite progress. Helpers + merge rule in `src/data/challenge.js`, tests in test/challenge.test.mjs.

- TMDB numbers films and shows separately: use `movieId(film)` (services/tmdb.js) for any `/movie/…` lookup or match; it's null for a `tmdbType: "tv"` title.
- A form with a Save button uses `useUnfinished` (hooks.js), so closing it by accident loses nothing. Anything deleted goes through `undoable` (App.jsx). Small controls get their touch area from `--reach-*` (styles.css), never bigger looks.
- Text that saves itself uses `useDraft` (hooks.js), never a bare onBlur: leaving a page with the keyboard up fires no blur. Search boxes use `textMatch` (lib.js).
- Letterboxd feed: synced `lbSeen` ({ entry id: "film@date" }) lists entries any device has handled; an unlogged watch stays in it so none brings it back. merge.js drops a
  watch two devices handled apart when only one still has it. `shelf-lb-feed` is just this device's last-checked stamp.
- Order within a day: a watch has no time, so `data/log-order.js` reads Letterboxd's entry number out of the ids already kept (lbSeen, reviews). Sort watches, reviews or films by date through it (`newestFirst`, `byLastWatch`), never by date alone.
- Sync: a field missing from a cloud copy means "saved by an older build", never "cleared" (merge.js). `shelf-sync-meta` on the device may lag behind the saved data, never run ahead of it (sync.js `storeMeta`), or a restart sends old data over
  the cloud's newer copy. Bring copies in through `adopt` only. test/sync-client.test.mjs runs the real hooks against a stand-in cloud.

## Themes
- Four looks: Colorfield (default + fallback, light and dark), Soft Focus, Now Playing, Glasshouse. `LOOKS` in `src/theme/looks.js` (name, brand words,
  "pick another" wording, status-bar colors). Two-tone looks: `TONED` (colorfield) get `html[data-tone="dark"]`.
- Cut looks live in `archive/looks/` (not bundled) with restore steps: Neon, Catalog, Giallo, Technicolor, Noir, After Hours (Dec 18) and Archive,
  Editorial, Gallery, Video store, Terminal, Grindhouse, Halation (Dec 20), and Nightcap, Drive-In, Video Club, Outpost, Reference (Dec 31). All but the Dec 18 ones are still offered on share cards (`card-looks.js`).
- Applied as `html[data-look=<id>]` (+ `data-tone`, `data-accent` for Now Playing). Everything reads CSS variables
  (--bg, --label, --accent, --accent-text, …), so new screens theme themselves if they use the variables.
- Accents (Theme → Adjust): table in `scripts/gen-accents.py`; the first option is the look itself. Per-look rules use `--accent-rgb` / `--primary`, never a literal, so accents reach them.
  Glasshouse's "film" accent: `useFilmLit` (FilmColor.jsx) puts `.lit` + `--lit` on Home and film pages; `filmLight` (poster-colors.js) gives every hue the same brightness so it always reads. `ACCENT=ice` before shots.cjs wears one.
- Theme page (You → Theme): one tile per look, swatches read from each look's own CSS via `lookPalette()`. Share-card look pickers
  (`COLLAGE_LOOKS`) list the live looks, then the retired ones (stored palettes).
- Glow (Theme → Adjust, Off / Subtle / Strong; device pref `shelf-glow`, `html[data-glow]`): what was the Halation look, now a setting for any look
  on a dark page (`data-page="dark"`). `src/theme/glow.css` (loaded last): accent-colored rims + halo on film tiles (`.shelf-item`/`.wall` posters),
  chips, and the cold-start intro; scrolling rows get padding-block + negative margin so it isn't clipped. Never on banners (Jack).
  index.html's boot script moves old Halation wearers to Soft Focus + Glow Strong + their accent. `shots.cjs glow` tests that; `GLOW=strong` shoots with it.
- Glasshouse (Dec 25), in gen-looks.py: `LOOKS` tokens, `TYPE` (its headline sizes), then its block. `sel()` splits on commas, so never hand it an `:is(a, b)`. It has no color of its own (the film's picture lights it) and its tab bar floats:
  a sandbox browser draws a ghost of the page through that blur, so judge it on the iPhone. Mockups that lost (Matinee, Storyboard, Badlands, Lagoon) are only in `scripts/mock-looks.css` in git history (Dec 24).
- Glasshouse's switches (Theme → Adjust, Dec 31; `LOOK_SWITCHES` + `useExtras` in registry.js, device pref `shelf-extras`, `html[data-extras~="…"]`): Serif titles, Liquid glass, Shelves in bubbles, Centered title (phone only; its film line is 17.5px (19 felt cheap to Jack), 16px when the director's name is long, `.pick-meta.long`), Black page (and a black Cover Flow), Film's light on You. All off is plain Glasshouse.
  With the "Bronze and maroon" accent they are what was Royale, a look of its own for a day. Every mix must work: rules hang on one switch each, through `:where()` so they weigh what the look's own do and wide.css still wins; `--lamp` is the light on the glass (white, warm with bronze). In gen-looks.py a key "glasshouse+serif" means the look with that switch on.
  Liquid glass is `--edge` (panels) and `--edge-s` (chips, buttons), all inset shadows; only what floats over pictures blurs (the sandbox's Safari engine doesn't draw that blur). Maroon is too dark to read as type, so it only fills (`--velvet`). Pale pictures, and only those, are held further back with bronze, bubbles or black (`--rise`); every other film glows as with the switches off. The serif's digits come from `fonts/playfair-display-lining.woff2` (gen-lining-figures.py).
  `EXTRAS="serif liquid" ACCENT=bronze` before shots.cjs wears them.
- Laptop layout (Dec 31): a window 1000px or wider. `useWide()` / `isWide()` in hooks.js for what is built, `src/theme/wide.css` (loaded last) for how it looks: all of it sits inside one media query, so it can't reach the phone.
  The width is written in three places (hooks.js, wide.css, index.html's boot script). Every look shows there; a new one needs its own check in wide.css.
  Sidebar.jsx replaces the tab bar; the Library puts its search and filters in it through portals. A film opened from the Library sits in a panel beside a wall that stays live (`beside` in App.jsx), `holdWall` keeps the clicked film in place when the columns change, and `roomy` pages have two columns.
  The list is a table there (FilmTable.jsx). Films ticked there are changed together from `BulkBar.jsx`: `data/bulk.js` turns an edit into one patch per film, Format and Label only fill in blanks, and undo skips a setting you've changed since. Words that differ (right-click / hold) go in one template string: split text nodes shift the phone's letters by a fraction of a pixel.
- The film's own color (`filmColor` in looks.js, drawn by `features/FilmColor.jsx`, read by `useFilmColor` in services/poster-colors.js): Colorfield's band under
  the Home banner, Now Playing's film page (flat), Soft Focus's and Glasshouse's film page (blurred poster), and Home in all three (blurred banner). Theme → Poster tint Off / Light / Strong
  (device pref `shelf-film-tint`) sets the strength of all of them.
  Each strength is a `--most` and a `--least` (styles.css, Glasshouse's own in gen-looks.py): `useFilmTint` holds pale pictures back toward the least (`--dim`), so text stays readable, and in Glasshouse eases loud ones (`--calm`). Cover Flow reads `flowColor` first (looks.js): Colorfield blurs
  there only; on a light page it's a pale wash (`data-page="light"` rules in styles.css).
  Glasshouse's comes back at the foot of the film page (`FilmFoot`, `filmFoot` in looks.js), dimmed for pale posters (`--dim`) so the text there stays readable.
  Grey pictures keep the look's own color. Film tile shadows are the `--tile-shadow` variable, so the "this film" and "tonight" rings always win.
- While a page is open (`.under.parked`) the Library wall drops its shadows: Safari's engine redraws the wall as a film page slides, and shadows are most of that.
  Don't add `content-visibility` to its tiles: tried Dec 22, no faster taps on top of this and about 6x slower scrolling. Time taps AND scrolling after touching the wall.
- Synopses of bundled films ship with the app (`bundled/overviews.json`; rerun `node scripts/gen-overviews.mjs` when collection.json gains films). Others are fetched on first open.
- Writers (`film.writers`, Jan 2 2027): in collection.json, filled by `node scripts/gen-writers.mjs` (rerun when it gains films); rule in `writersOf` (tmdb.js). Films added or re-matched before then are looked up once into the device's own
  `shelf-writers` (collection.js), never into synced data. Who a film's people are, for search and a person's page: `CREDITS` / `creditedOn` (film.js).
- Film pages: what comes from the network (scores, trailer, an added film's synopsis, director) goes through `useHeld` (StackPage.jsx), so it lands once, after the slide; landing mid-slide stuttered on
  the iPhone. The page from the director down is built after the slide too.
- Big blurs are drawn at a tenth of the size and scaled up (`.film-wash`, `.banner-blur`, `.banner-fill`, `.hero-fill`).
- Film pages have no Log a watch button (Jack logs on Letterboxd): "Last watched" opens the log sheet, also the only place to remove a watch; holding a poster still offers it.
- A picture already on the phone appears at once, others fade in (`useArrived` in Poster.jsx). Phones upright only: manifest `orientation`, plus a cover in styles.css because iPhones ignore it.
- Home: your rating sits on the banner beside the title in every look (one rule in styles.css).
- Cold-start intro (Dec 20): index.html paints the Home header's brand mark (`.intro .brand`, styled by the same per-look `.brand` rules) and its boot
  scripts play it once per launch (sessionStorage `shelf-intro`; never with Reduce Motion) and dismiss it once it has played AND #root has drawn
  (tap skips, 4s cap). The rise is CSS held paused until index.html adds .go one frame after the app's first render (iOS shows nothing of the page before that, so starting at first paint played it unseen); an invisible 64px image makes WebKit paint the background early. CSS at the end of styles.css; its glow bloom in glow.css. The harness skips it; `shots.cjs intro` films it.
  The app under it is `visibility: hidden` until the rise is done: in an iPhone's first frames the tab bar shows past anything laid over it (a covering box-shadow failed, Dec 24).
- The handoff looks follow Jack's "The Shelf Claude Design Specs" (palettes, fonts, radii; kept in the Claude project's knowledge,
  not the repo) except: the Home banner stays full-bleed in every look (Jack's call). Dark tones of the light looks are extrapolated.

## Title logos (lots of past bugs here — test all cases)
- `LogoTitle` → `LogoTitleArt`. TMDB `.svg` logos are always requested as `.png` (Safari can't size SVGs; 0px titles).
- Each logo's tone is measured on a canvas and cached in localStorage (`shelf-logo-art-v1`, see `src/components/LogoTitle.jsx`): `dark` → flipped light with
  `invert(1) hue-rotate(180deg)` (never a silhouette), `vivid` (mostly strong color), `light`, `empty`.
- Light looks' film page: dark logos keep their colors; light/vivid logos are replaced by the name in the look's type (`.logo-alt`).
- Always check: white, black, outlined, banner-backed, red, navy, tall logos × several looks. `test/visual/shots.cjs logos` does this.

## Testing
- `npm test` (unit tests), `npx vite build`.
- Visual harness (Playwright, everything mocked with SVGs, offline): see header of `test/visual/shots.cjs`.
  Baseline = build of `main` in a git worktree served on another port. Typical: `themes` for all looks on both builds, then `diff`.
  Runs are deterministic (fixed clock, fonts awaited, errors and error-boundary crashes exit 1): for refactors use `same` (byte-for-byte), not `diff`.
  A full `cover` run is slow (~15 min per look in the sandbox): start it early, in the background.
- `WIDE=1` before `shots.cjs` shoots a laptop window; `ONLY=Laptop node test/visual/flows.cjs 4173` clicks through that layout.
- Safari's engine: `test/visual/get-webkit.sh` once per sandbox, then `ENGINE=webkit` before `shots.cjs` or `flows.cjs` (limits in `engine.cjs`). Not iOS itself.
- `node test/visual/flows.cjs 4173` (served build, mocked, ~1 min): taps through the navigation, note-saving, copy, search and removal bugs fixed Dec 22.
- Preview servers started in the sandbox can die between commands; start with `setsid nohup npx vite preview --port 4173 &`.

## Cross-agent session handoff
Read [AGENT_HANDOFF.md](AGENT_HANDOFF.md) and recent `docs/handoffs/` entries at the start of each session. Add your own dated entry on your side branch after substantive work, and never treat another agent's unmerged branch as approved production code.
