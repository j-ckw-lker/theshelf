# 2026-12-25, Claude: Cover Flow in the Library

Branch `claude/project-thread-7npjf2`, on top of 5f486c7. Jack tried a mockup, then said "build and push".

- Third Library view beside the wall and the list: `features/Flow.jsx`, styles in one block in styles.css. The header's wall/list toggle is now a three-way picker (all looks), and Preferences → Library → Opens as has it too.
- Swipe, tap a side poster to bring it over, tap the middle one to turn it over (synopsis, credits, Open film page). Hold for the usual menu. Letters, stars or decades under the posters can be dragged, depending on the sort.
- Follow-up (Jack): a First button returns to the first film, filters kept. The Library tab does the same (`rewindFlow`) before a second tap clears search and filters; it used to clear them at once.
- In this view search folds into an icon and the fade-watched eye is left out, to give the posters the height.
- The film's color follows each look's own rule: blur (Soft Focus, Glasshouse), flat (Now Playing), band (Colorfield). Poster tint Off/Light/Strong applies. `FilmWash` takes a `live` canvas for it.
- No data or sync changes; the view is saved on the device in the existing `shelf-libview`.

Gotchas: covers must stay in their own stacking context (`.flow-stage` z-index 0) or they take the taps; don't isolate the Library's `<main>`, its Filter sheet has to cover the tab bar.
A list refresh must not scroll when the place hasn't changed, or it cancels a scroll that's under way.

Two new tests in flows.cjs, `library-flow` and `library-flow-back` in shots.cjs. Not confirmed on Jack's iPhone yet: how smooth the flick is with the real app around it.
