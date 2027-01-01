# Design audit, batch 1: forgiveness (Jan 1 2027)

Branch `claude/project-thread-afe3xz`. Not live until Jack says push.

- Add a copy, Edit copy and Log a watch keep an unfinished entry when closed by a tap outside or a drag down (`useUnfinished`, hooks.js; in memory only). Cancel and Start over throw it away on purpose.
- Deleting a copy, watch, review draft or double feature, and taking a film off deck, now offer Undo like removing a film does. Undo stays 7 seconds. All of it goes through `undoable` in App.jsx.
- Search: a missing or extra space or hyphen no longer matters (`textMatch`), and a search with no answer shows the closest spellings (`closest`, lib.js) in the Library and Add to On deck.
- Small controls answer up to 12 px past their edges: one block in styles.css, `--reach-y` / `--reach-x`.
- The faintest grey is stronger in Colorfield light, Soft Focus and Now Playing. Ticked Cult of Personality rows lose the strikethrough and read clearly.
- Sheets take focus, keep Tab inside and give focus back. Pictures that fail stay hidden. TMDB errors are in plain words, with Try again in the artwork picker. The banner's Top / Middle / Bottom control is dark glass in every look.

Checks: unit tests, all of flows.cjs (six new flows), and 23 screens in each of the five looks before and after. Not checked on an iPhone or with VoiceOver.

# Batches 2 and 3: Tonight, filters, film page (same branch, same day)

Jack picked the back arrow in the button row, and the film page folded and reordered.

- Tonight's filters take several per group: any of them, except feels, which a film must have all of (`filterTest`, shelves.js). Filters saved by older builds still read.
- A filter that is on but not pinned is named at the front of the pinned row, with an x (`PinRow`), on Home and in the Library. The count on Home's sliders chip is gone.
- Back arrow left of Pick another: `trail` in `shelf-home`, the films passed on today that still fit.
- Film page: tags, feels, season and themes show as one row and are edited in one sheet (`LabelsSheet`), where every option is one tap. Facts, notes and Double it up come before the director. On a laptop Double it up comes before the director in the left column.

Checks: unit tests, all of flows.cjs (three new flows), 11 screens in five looks against batch 1 (only the film page changed), new shots `home-filters`, `library-filtered`, `labels-sheet`. Not checked on an iPhone.
