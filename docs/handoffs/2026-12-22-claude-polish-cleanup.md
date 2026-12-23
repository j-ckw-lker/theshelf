# 2026-12-22 · Claude · Polish cleanup batch

Branch `claude/project-thread-uxuhfo`, base 3c7020b. Jack asked for more polish ideas and said "all the above" to: this cleanup, a You page banner, a big quote
on Reviews. Not merged; waits for "push". No stored-data change.

- Back button on pages without a banner (`.list-bar .back`) is the look's own surface color in the light looks, not dark glass.
- Home shelf headers: the pin and See all sit on the count's line.
- Feels, Seasons, Tags & labels: Rename and Remove appear only after Edit; Done saves a name still being typed. Feels and Seasons were two copies of the
  same two screens; now one pair (`GroupsView`, `GroupPick` in features/Tags.jsx, `KINDS` holds what differs).
- You → Settings: Feels and Seasons have their own icons (heart, leaf).
- Review previews drop blank lines between paragraphs (`snug`), so a cut-off no longer leaves a line with only "…".
- Cult of Personality: the tag button is a chip, the size of the filters under it.

## You banner and Reviews quote (Jack picked B on both, from mockups in project files `polish-ideas/`)
- You opens on the last film watched: `.hero` + `Banner`, your name and Letterboxd link, "Last watched" (opens the film, or the diary if it isn't owned).
  The numbers sit in `PickInfo` (now takes a `backdrop`), so Colorfield gets the same colored band as Home.
- Reviews: the newest posted review is `LeadReview`, over its film's picture and in that picture's color; the list starts at the second one. Drafts tab unchanged.
- Films you don't own: `useWatchBanner` (services/art.js) asks TMDB once and remembers it on the device (`shelf-watch-banner`), else the poster.

## Checked
- `npm test`; all 29 flows (two new). The search flow timed out once while screenshots were running alongside and passed when re-run on its own.
- Cleanup vs main: 20 screens x 6 configs. Then banner/quote vs cleanup: 14 screens x 6, only You, Reviews and the review sheet over Reviews differ.
- Real TMDB art in Chromium. Safari's engine: You and Reviews in two looks, both new flows. Not checked on an actual iPhone.
