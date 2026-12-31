# 2026-12-31, Claude: the laptop layout

- Base: `main` 015116e. Branch `claude/project-thread-hgqegi`. Jack approved the mockups (see laptop-mockups), four looks for the laptop, and pushing when done.
- Not in this round: editing several films at once from the list. It writes stored data, so it needs an undo and its own round.

## What changed
- From 1000px wide: a sidebar (tabs, search, Library filters) instead of the tab bar, a wall that fits as many posters as the window allows, films opening in a panel beside it (or the full window), a sortable list, two-column film pages, full-width Home, a wider You.
- Colorfield, Soft Focus, Now Playing and Glasshouse only. Another saved look shows as Colorfield there and the saved choice isn't touched.
- Keyboard: `/` searches from anywhere, Escape closes a page. Right-click opens a poster's menu.
- Banners ask for TMDB's original file on a wide window only (about 0.2 to 1.1 MB each).
- Below 1240px the sidebar and panel narrow and the list drops columns.
- No stored data changed. One new device setting: `shelf-side-filters` (which filter groups are unfolded).

## Cleaned up
- The filter sheet and the sidebar share their counts and chips. An inline style on Home's Tonight block became a rule. The film page's sections are named parts, laid out in one or two columns.

## Checked
- Phone: Home, shelves, film page and Library in all 11 look and tone combinations, plus 45 more screens in Colorfield: 89 of 89 shots byte-identical to `main`.
- Laptop: all four looks (Colorfield in both tones) at 1440px with real posters; also 1024, 1240 and 1920.
- Five new `Laptop:` flows, in Chromium and WebKit. Unit tests, the full flows run (Chromium) and the build.

## Not checked, or known
- Not seen on a real laptop. Dragging to reorder (On deck, pinned filters) is built for a finger and doesn't work with a mouse.
- `/` does nothing until the Library has been built, a moment after launch.
