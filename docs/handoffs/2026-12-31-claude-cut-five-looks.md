# 2026-12-31, Claude: five looks cut, bigger film line in Glasshouse

Branch `claude/project-thread-wnb21v`, from `main` b6bf1de. Merged (0a5abe4).

## Five looks out (Jack: "night cap, drive in, video club, outpost and reference. keep the collage and yearinreview card theme options tho")
- Archived in `archive/looks/` with restore steps. A phone or laptop still set to one shows Colorfield; the saved choice isn't touched.
- On share cards all five (and Video Club dark) stay, under the same ids, so a card already set to one keeps it. Palettes in `card-looks.js`, fonts in `card-fonts.css`.
  They wear the look's own accent now, not one picked under Theme; the card accent picker still works.
- Went with them, since nothing else used it: Theme's "Rounded / Squared off" groups, looks a laptop didn't offer, Video Club's film names under Home's posters, text-only and two-tone accents, `--card-display`.
- Stylesheet 38.9 to 32.3 KB gzipped.

## Bigger film line (Jack's screenshot: "increase font size to fill empty space better")
- Glasshouse with Centered title: year, runtime and director 14.5 to 19px, the reason under it 13 to 17px. Names over 16 letters (Paul Thomas Anderson) get 16px, or they'd be cut off. Both lines have a fixed height, so the panel doesn't jump between films.

## Checked
- Every CSS rule of the staying looks compared between the two builds: the same set. Shots byte-identical: 20 on the phone in all five configurations, Glasshouse with its other switches and bronze, 8 on a laptop, 14 of You and its pages; only the Theme page differs.
- 18 share cards (year, year's collage, double feature, in the six palettes) byte-identical. Unit tests, all flows.
- Seen, older than this, left alone: an empty collage's "Nothing watched yet." asks for a font weight the card kit doesn't load first, so it can draw a touch bolder.

## Follow-ups, same day
- Stray lines at the top and bottom of picked chips with the bronze accent (Jack's screenshot): the maroon gradient started over under the chip's see-through border. `border-box` on that fill. Home, Library, its filters, film pages and You scanned for the same thing in four mixes: only those chips had it.
- The count on a picked filter chip was black on maroon; it takes the chip's own text color now.
- Home deals no shelves by label ("From Criterion"), Jack: "not really a way i decide on a film". The same recipes fed Tonight's Shelf filter, so they left there too. A pinned one just doesn't show. The Library's Distributor filter and label pages stay.
- Centered title's film line came down again, 19 to 17.5px, and the reason 17 to 15.5px (Jack: "it makes the app feel cheap at the size it is now").
