# 2026-12-22 · Claude · Polish on all four looks

Branch `claude/project-thread-p7i2kk`, base 2734b48. Jack picked from mockups ("love em all", with a switcher for Soft Focus). Not merged; waits for "push".

- Colorfield: the Home info band joins the banner (light had a 12px gap: a shared `.pick-meta` margin outranked the look's own), holds the reason
  line, and takes the banner picture's color; grey pictures keep teal. Details is outlined like the other looks.
- Soft Focus: film pages are washed in the blurred poster. Theme > Poster tint: Off / Light / Strong (default Strong, device pref `shelf-film-tint`).
- Now Playing: film pages take the poster's main color; Home's first shelf is bigger (`leadShelf`, w342 posters); Shuffle has its icon.
- Video Club: tape stripe under the banner (border-image), Home shelves stand on a green ledge with the years on it. Only Home's shelves.
- Bug: the ring on "this film" in a filmography was lost in Now Playing and Video Club, because each look's tile shadow outranked it.
  Shadows are now one variable (`--tile-shadow`) read by one rule.
- Film page section headings use the look's display font (`.film-h2`, replacing four inline styles).
- Checked: 12 screens x 6 look configs before/after: only Home, film pages, Soft Focus's Theme page and Video Club's sheet over Home differ;
  Library, You, On deck, Stats byte-identical. `logos` for Soft Focus, Now Playing, Video Club; all flows; `npm test`; real TMDB art, Glow Strong on the ledge.
- Open: Chromium only. The Soft Focus wash is a large CSS blur with a mask, so it wants a look on Jack's iPhone.

## Follow-up: Colorfield light is oat

Jack: light Colorfield is too white. He picked oat (#EAE4D9) over cream and sand. Cards are #F5F1E8 instead of white; the teal tints, grey text, chip
outlines and coral links went a step darker to keep their contrast (links 4.7:1, grey text 5.4:1 on the page). One token row in gen-looks.py. Share cards
in Colorfield follow it, since they read the look's CSS. Checked: `themes` for the other five configs byte-identical, full `cover` for Colorfield looked over.

## Follow-up: pixelated Home banner (Jack's screenshot, two picks in a row)

- Cause, two parts. (1) TMDB sends `Access-Control-Allow-Origin` only when the request has an Origin, with no `Vary`. A banner the browser once cached
  from a plain request therefore fails the service worker's CORS fetch every time, for as long as that copy lives (a year). Reproduced in Chromium with a
  local server that behaves the same. Before, the worker quietly fell through to the page's own request. (2) On a failed fetch the worker first looked for
  any saved size, smallest first. This session's color read started saving a w92 of each banner, so that thumbnail won.
- Fix (`public/sw.js`): retry with `cache: "reload"`, which works and replaces the bad copy; then the page's own request; saved sizes last, nearest first,
  and a banner never takes less than w500. Three new cases in test/sw.test.mjs, all failing on the old worker.
- Also: empty stars in the rating picker were the same color as the sheet in the light looks, and barely there in the dark ones. Now ink at 18%.

## Follow-up: Video Club's ledge names the film

Jack: title instead of year. `tileTitles` in looks.js; a shelf that says something better than the year (length, last watched, director) keeps it. Two lines,
because on one line about 4 in 10 titles were cut. Checked: `themes` x6, only Video Club's Home shelves differ; Glow Strong; real art. Waits for "push".
