# 2026-12-22 · Claude · Faster film taps, tint on the Tonight picker, first shelf, no Log button

Jack asked for each of these and said to push when complete. No stored data changed.

- **Tap delay from Library.** What was left after content-visibility: Safari's engine still redrew the visible tiles' shadows as the page started to move, both ways,
  plus two large blurs behind the banner. The wall now drops its shadows while a page is open, and the blurs are made at a tenth of the size.
  WebKit in the sandbox (software renderer, 2x, median of the first two frames): Library 442 -> 110 ms, now level with Home; going back 314 -> 111 ms.
  `fmtDate` also reuses one date formatter. Not an iPhone number.
- **Poster tint** (Theme) now sets Home's strength too, and exists for Now Playing: Home (blurred banner) and its flat film page. Default is Strong, as before.
- **First shelf** is the big one in every look; the `leadShelf` flag is gone.
- **Log a watch button** is off the film page. On deck is a pill under the scores, beside Trailer. "Last watched" opens the log sheet (log, or remove a bad watch).
- **Glow in Video Club** took the cream button color; it now follows the look's accent. Other looks unchanged (Jack: Colorfield's is right as it was).

## Not checked
- Jack's iPhone.

## Follow-up: the big quote on film pages
A film's reviews open with the newest posted one as a big quote on the film's color (Jack picked B; the picture version repeated the
page's own banner). `FilmReviews` in features/Reviews.jsx, `.review-card.quote` beside `.review-lead` in styles.css. Drafts sit below it.
Suspect, not fixed: 36 films in collection.json lack Oct-Nov 2026 watches that history.json has (Halloween III reads "Never logged").
Jack's synced diary may cover them; waiting on what his phone shows.
