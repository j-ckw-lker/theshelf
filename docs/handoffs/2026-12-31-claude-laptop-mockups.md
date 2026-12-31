# Laptop layout, mockups only (Dec 31, 2026)

- Agent: Claude. Base: `main` at 015116e. Branch: `claude/project-thread-hgqegi`. No app code changed, nothing live.
- Asked: Jack wants a laptop version, for both browsing and managing. Mockups first; he picks before anything is built.
- Direction: one app, a wide layout above a width breakpoint. The phone layout stays as it is.
- How they were made: the real build at 1440x860 with real art, reshaped by injected CSS plus some moved or added elements. Pictures and scripts are in the project files, `laptop-version/`.

## What the mockups show about the code
- Today every screen is a 560px column in the middle (`.app`, `.film-inner`, `.tabbar-inner`, `.sheet`).
- The tab bar turns into a sidebar with CSS. The Library's filters can sit in it: `LibraryFilter`'s groups are reusable, but they live inside a Sheet today.
- The film page fits a 440px side panel beside the wall as it is. A build has to stop `useBodyLock` from freezing the wall while the panel is open.
- The full-window film page needs its body split into two columns (Film.jsx renders one flat list).
- Cover Flow already fills the wider space. Its 17 covers don't reach the edges.
- Banners need TMDB's `original` size on a retina laptop; w1280 is short. The mockups use `original`.
- New work, not a restyle: the sortable list with columns, and editing several films at once (it writes stored data, so it needs an undo).

## Open
- Jack's pick. Only Colorfield and Soft Focus were mocked up; the You tab, sheets and the other seven looks were not.
