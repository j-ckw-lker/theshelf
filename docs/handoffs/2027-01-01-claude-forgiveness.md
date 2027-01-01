# Design audit, batch 1: forgiveness (Jan 1 2027)

Branch `claude/project-thread-afe3xz`. Not live until Jack says push.

- Add a copy, Edit copy and Log a watch keep an unfinished entry when closed by a tap outside or a drag down (`useUnfinished`, hooks.js; in memory only). Cancel and Start over throw it away on purpose.
- Deleting a copy, watch, review draft or double feature, and taking a film off deck, now offer Undo like removing a film does. Undo stays 7 seconds. All of it goes through `undoable` in App.jsx.
- Search: a missing or extra space or hyphen no longer matters (`textMatch`), and a search with no answer shows the closest spellings (`closest`, lib.js) in the Library and Add to On deck.
- Small controls answer up to 12 px past their edges: one block in styles.css, `--reach-y` / `--reach-x`.
- The faintest grey is stronger in Colorfield light, Soft Focus and Now Playing. Ticked Cult of Personality rows lose the strikethrough and read clearly.
- Sheets take focus, keep Tab inside and give focus back. Pictures that fail stay hidden. TMDB errors are in plain words, with Try again in the artwork picker. The banner's Top / Middle / Bottom control is dark glass in every look.

Checks: unit tests, all of flows.cjs (six new flows), and 23 screens in each of the five looks before and after. Not checked on an iPhone or with VoiceOver.
