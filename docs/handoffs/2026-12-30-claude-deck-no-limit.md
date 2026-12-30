# 2026-12-30 · Claude · On deck: no more day limit

Branch `claude/project-thread-hk0km2`, base 8f8673e. Jack: films shouldn't fall off the deck unless he takes them off; "just remove the 7 day time limit". The Dec 22 rule (a watch takes a film off) stays, his call.

- `liveDeck` (src/data/deck.js) no longer looks at a film's age. It leaves when taken off, watched, or no longer in the collection.
- Gone with it: Preferences → On deck (3 to 14 days), the "Leaving soon" section, the Keep button, faded tiles, "this week" wording. Device key `shelf-deck-days` is cleared by chores.js. Stored deck items are unchanged.
- Checked: unit tests; flows.cjs (new: a 40-day-old film stays, a watched one leaves); 11 looks before and after: Home, Library, film page and You identical, only On deck, its shelf, its line on the film page and Preferences differ. New harness screens `deck-shelf`, `deck-full`, `film-deck` have films on deck.
- Limit: films that already expired were deleted from the deck and can't be brought back. A device still on the old build keeps expiring films until it reloads.
