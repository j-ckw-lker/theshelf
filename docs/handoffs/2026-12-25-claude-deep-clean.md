# 2026-12-25: Claude: deep clean of the whole codebase

- Branch `claude/project-thread-jnx16q`, based on e93d529 with main cf6faf2 merged in. Jack, Dec 24, 10:35 PM Central: "run a deep clean on the code, and push when complete." Terms: no visible
  change, no change to stored data.
- Every file was read. About 200 lines net out of `src/`, and the first-load script went from 308 to 301 kB. What moved:
  - `data/groups.js`: Feels and Seasons had two copies of add, rename, hide, restore and remove. One now (`groupEdits`, `groupList`), and Tags edits both through it.
  - `useData`: one table of setters and one `changeAll` for edits across every film. `merge.js` reads the same and merges the same (its tests are untouched).
  - `PinRow`: Home's and the Library's pinned chips. `pins.js` holds the pin rules for both.
  - `controls`: `YearPick`, `JumpNav`, `RowButton`. `StackPage`: `BackBar`; Doubles and Backup use the shared page shell. `Film`: `GroupChips` for Feels, Season and Themes.
  - Share cards: one way to center, share, and draw thumbnails (`sharecard.js`). Double features: the night sheets share their sections.
  - Services: `pool` (lib.js) is the one "a few at a time" loop, `withImg` the one canvas image loader, `fetchFilm`/`findMovie` the two TMDB lookups. `api/_lib/tmdb.js` holds the TMDB key logic.
  - Styles: rules split over two places merged (`.filter-btn`, `.lib-bar`, `.fgroup`, `.sheet-head`, `.director-bio`, `.dir-films`, `.collage-preview`, `:root`), dead ones out.
    The two generators lost their unused branches; their output is the same.
  - Gone: 12 `@fontsource` packages nothing imports (`archive/looks/README.md` says how to get them back), two icons, unused exports, and one dead device cache (`shelf-colors`), cleared at launch.
- Checked: `cover` + `logos` before (e93d529) and after, all six look configurations, byte for byte: 270 of 276 identical on the first run; the other six
  (`film-lower`) were one sentence off by a hair, fixed and re-shot identical. `glow` identical. `npm test` 38 of 38. `flows.cjs` 46 of 46.
  Two checks were broken on main as well, both in the harness: `glow` clicked "Off" when Poster tint has an "Off" too, and the search flow timed out while the mock answered
  for 462 posters at once (the app itself takes about 60 ms there). Both fixed. main's only app change since e93d529 (logos saved ahead) runs in the service worker, which the harness blocks, so the
  before pictures still stand for cf6faf2. Not checked: a real iPhone, WebKit, scroll timing (the Library wall was not touched).
- Found, then fixed on the same branch after the deep clean shipped (Jack: "yep", then "push"): a film page forgot how far you had scrolled when you switched tabs and came
  back. `App.jsx` restored it, then `Film.jsx`'s `scrollTo(0, 0)` ran on mount and undid it. It now runs only when the page changes film. A page coming back with its tab is also built whole at once
  (`useSettled`), or a scroll near the bottom was cut short. New check in `flows.cjs`, which fails on main.
- Left alone on purpose: LogoTitle's measuring, the intro, `sync.js`, swipe and drag code, iOS workarounds. They are odd because the phone is.
- If text on a refactored screen differs by a hair in `same`: `text {value}` in JSX is two text nodes and is spaced differently from one string.
