# 2027-01-01 · Claude · Pin a favorite review on a film's page

Branch `claude/project-thread-hng6q8`, base ecc82e1. Jack: "pinning reviews in film pages would be cool if i like one more than the rest". Not merged; waits for "push".

- A posted review's sheet has "Pin to film" / "Unpin" beside "Open on Letterboxd". The pinned one is the film page's big quote, marked Pinned; the rest follow as before.
  One per film. Nothing pinned: the newest leads, as before. Offered only when the film is on the shelf and has two or more posted reviews.
- Stored as `u.pinnedReview`, the review's day, in the film's own settings. So it syncs, backs up and follows a rename with no new synced field, and older builds keep it.
  Not the review's id: that changes when a draft becomes the feed's copy, then the export's. Film + day is already what counts as one review (`combineReviews`).
- You → Reviews is unchanged: it still opens on the newest review.
- Cleaned up: the one-off function around `reviewOpen` in App.jsx, and `ReviewMeta`'s `date` option, which nothing used.
- Checked: unit tests (new: which review leads, when a pin is offered, pin and unpin through a sync), all of flows.cjs in Chromium (new: pin, undo, reload, unpin).
  `themes` and the unpinned review screens byte-identical to main in every look. New `cover` screens: `review-pinned`, `review-pin-sheet`; the laptop layout in Soft Focus only.
- Not run: Safari's engine.
