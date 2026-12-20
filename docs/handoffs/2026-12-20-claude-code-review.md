# 2026-12-20 — Claude: code review + day log

- Agent: Claude (Opus 5.5). Base: `main` 2770496. Branch: `claude/project-thread-4vgihi` (this entry only, no app code).
- Scope: read-only review of code/architecture after the App.jsx split and the Dec 20 merges, plus product ideas. Nothing below is approved; Jack picks.
- Checks run: `npm test` green, `npx vite build` green. No visual changes, so no harness run.

## What shipped Dec 19–20 (all on main, deploys green per their own entries)

- App.jsx split: 7,036 → ~608 lines; `features/`, `components/`, `data/`, `services/`, `theme/`. Harness `same` mode (byte-identical runs). Boot script paints saved look from frame one (A9). Synopsis no longer sticks on "Loading" (aa9667d).
- Reviews: all 1,406 Letterboxd reviews bundled, owned or not, matched to app-added films by title ±1 year (fa1c152).
- Library format pills (d9da62f), then replaced by **pinned filter chips**: synced `pins`, press-and-hold to pin/unpin, toast (b21eb34).
- **Tonight 2.0**: sliders chip + pinned Tonight filters (100 min / Comfort / Unseen), reason line under the hero. Shortlist, skip, finish-by, count line, dark lifted panel all scratched by Jack. On deck "Pick for me" removed; Soft Focus Details outlined (03d4459).
- "Limited" packaging dropped; stored Limited reads as Collector's, storage untouched (6325345).
- **Share/export studio**: one canvas kit (`components/sharecard.js`), one-sheet year card, Double bill + Marquee double-feature cards (f454fe7); follow-up fixes: no average beside 4★+/5★ filters, poster order picker, night sheet Done (9677c40).
- Library Gallery poster framing in every look (a4de5e0).
- Store mode cut; scanning only adds films (4de8365).
- Home banner starts below the status bar with blurred fill, like the film page (3bbae9b).
- Theme row removed from Preferences; You → Theme is the only entry (2375ed3).
- Soft Focus Home shelf titles 23 → 21px (2770496).

## Review findings, ranked by payoff

1. **App.jsx still owns data work.** Six one-time/background effects live in the shell: Orbit/Amazon wishlist import, digital-copy fold, Letterboxd rating backfill for added films, TMDB lookup for hand-added films, offline poster caching, review key remapping. They belong in `data/` (one `migrations.js` run from useData, plus `services/offline`). Removes ~120 lines from the shell and makes them testable. Low risk, no behaviour change, provable with `same`.
2. **Look application is spread over three places**: App.jsx effects (data-theme, data-accent, tone media query), `registry.applyLook`, and the index.html boot script. Two prefs for one concept (`shelf-np-accent` vs `shelf-accents`). One `useLook()` in `theme/` that sets every attribute, and folding Now Playing's accent into the per-look map (read old pref as fallback, no storage change needed), would make it one rule.
3. **Three wishlist identity functions**: `wantId` (wantlist.js, case-sensitive, `year||""`), `mergeWishlist` key (sync-data.js, lowercased), merge.js `w.film + "|" + w.year` (writes "undefined" for missing years; box sets use `""`, so harmless today). Fix: one `wantKey` in `data/`, but changing case-folding changes merge semantics for existing synced data, so it needs Jack's OK and a merge test first.
4. **Loose top-level modules**: `lib.js` (194 lines, imported by 38 files: dates, TMDB fetch, copy/label/format rules, RNG, money) is a junk drawer; `merge.js`, `sync-data.js`, `backup-data.js`, `diary.js`, `reviews.js`, `wantlist.js`, `offline.js`, `scan.js`, `pairs.js`, `shelves.js`, `streaming.js`, `imports.js`, `seasons.js` still sit in `src/`. Split lib into `data/copies.js` (formats, packages, labels, badges), `services/tmdb.js`, and a small `util.js`; move the rest under data/services. Mechanical, `same`-provable.
5. **Duplicated small rules**: title normalising (history.normTitle vs an inline one in Add.jsx), `fromThisSite` copy-pasted in api/omdb.js and api/upc.js (audit A12), `T12:00:00` date parsing in 6 files (lib already has helpers).
6. **Bundle**: main chunk 884 KB (293 KB gzip), ~378 KB of it is `collection.json`. Fine on wifi, noticeable cold on cellular. Options: lazy-load rare screens (Stats, Wrapped, Collage, Backup, Tags, cards) or ship the collection as a cached JSON fetch. Measure cold start first (see hero-loading method).
7. Minor dead CSS: `.fnote`, `.logo-ink`, `.pair-posters`, `.visually-hidden` have no users (verify, then drop). Film.jsx (827) and Doubles.jsx (517) are the next files to split if they grow.

Verdict: structure is good now (no cycles, features don't import App, one canvas kit, one pins store). The remaining mess is the shell still doing data chores, theme logic in three places, and the old loose modules. None is urgent; 1+2+4 together is one tidy refactor pass.

## Ideas pitched to Jack (not approved)

Pitched in the thread: cleanup pass (findings 1, 2, 4, 5); Library "Spines" view (generated spines from poster colours, label, title in the look's type); "On this day" from his own diary on Home/Diary; "Where is it?" physical-shelf locator derived from his shelving order (needs his OK if it adds a stored field); Colorfield Home meta-band polish; Soft Focus ambient poster tint on the film page; trimming looks he never uses to cut the harness tax. First picks: cleanup pass, Spines view, On this day.

## Next safe task

Whatever Jack picks. Don't touch merge semantics (wishlist key) without his OK.
