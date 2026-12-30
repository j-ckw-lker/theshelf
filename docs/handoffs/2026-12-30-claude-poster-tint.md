# 2026-12-30, Claude: stronger poster tint, Cover Flow in more looks

Branch `claude/project-thread-wb5bs6`, on top of bfffcf1. Jack asked for a stronger poster tint (Glasshouse above all) and for it in Cover Flow wherever it suits the look, then said "push".

- Home, film pages: richer and stronger in Soft Focus, Now Playing and Glasshouse (Glasshouse most). Each strength is now a most and a least, and pale pictures (`useFilmDim`) fall back toward the least, which is the old strength or slightly above it.
- Cover Flow: Nightcap and Drive-In take the blurred poster mixed with their own page color, Reference its main color, Video Club (light and dark) the band Colorfield has. `flowColor` in looks.js. Outpost left out: its aurora is its light.
- Those looks get the Poster tint row in Theme (Reference, Nightcap, Drive-In); it sets Cover Flow only there. Video Club's band, like Colorfield's, has no strength.
- Small grey type over a blurred Cover Flow page is lighter so it reads. Reference's chip outlines are see-through there, the solid grey vanished on a tinted page.
- Gotcha: a look's own `.film-wash.strong` rule in looks.css outranks `.film-wash.live.strong` unless that one starts with `html[data-look]`; Glasshouse's Cover Flow went weaker before that was fixed.

Checked: unit tests, flows.cjs, before/after shots of all looks, and real posters (Alien, Suspiria, Fargo, Vertigo, Audition). Not checked on Jack's iPhone.
