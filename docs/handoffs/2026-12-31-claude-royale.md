# Royale, a navy and copper look (Dec 31, 2026)

- Agent: Claude. Base: `main` at 6191ef2. Branch: `claude/project-thread-wnb21v`. Not merged; waits for Jack's "push".
- Asked: a phone look in Glasshouse's style with navy, copper/gold and maroon. From two mockups Jack picked B, Royale (not picked: A, "Blue Hour", Glasshouse's own shapes with a copper button). Pictures and mock CSS: project files `navy-copper/`.

## What it is
- Playfair Display + Inter; Home's title, stars and Tonight panel centered, a double copper line round the panel, floating tab bar. Phone only, dark only.
- Maroon #872940 is 2.1:1 on navy, so it is only a fill (`--velvet`) with cream text (7.5:1). Copper text on navy is 9.8:1.
- The film's light stops partway down so the page stays navy, and is about half as strong as elsewhere.
- A navy shade behind the top of the banner keeps the copper mark visible on pale pictures (Chinatown).
- The face's own digits hang below the line; `gen-lining-figures.py` now makes a lining set for it too, used in the app and on share cards.

## Round two (Jack, same day)
- Asked: darker blue, a lighter bronze accent, shelves in bubbles like Nightcap, and Cover Flow with the poster's tint on a black background.
- Page #0A1530 is now #060E25; copper is now bronze (#DFB487, text #EAC79D, 12:1 on the page). Panels and the tab bar are rounder to sit with the bubbles.
- Cover Flow: `main:has(.flow)::before` is black, and `.film-wash.live::after` fades the light to black at the edges. An overlay, not a mask, because the canvas under it changes every frame. Poster tint Off leaves plain black.
- The colors and contrast under "What it is" are the first round's.

## Round three (Jack, same day): "more of a liquid glass look, maybe"
- Panels, chips, buttons and the tab bar are clear, thick glass: highlight top left, bronze bottom right, light pooled inside the top. Capsule shapes. The double bronze line round tonight's panel went. On deck (You) is a glass card too.
- Real bending at the edges needs an SVG backdrop filter, which Safari doesn't support, so it's drawn with inset shadows. They cost no blur while scrolling; only the tab bar and the round buttons over pictures use backdrop-filter.
- The sandbox's WebKit doesn't draw backdrop-filter (even `invert` does nothing), and Chromium leaves a ghost. The tab bar's tint is dark enough to read without the blur.

## Round four (Jack, same day): navy out, "glasshouse black with the poster tint energy for the whole theme"
- Page #000. The glass, tab bar and shadows lost their blue. Bronze, maroon, type, shapes and bubbles stay.
- Glasshouse's film light rules are now a FILM_LIT group both looks use, foot of the film page included. Royale left SKY, so its fixed background and the 4px fix under it are gone.
- Royale holds pale pictures further back: at Glasshouse's strength La Strada's Home was flat grey and bronze links sank into it. Lowest contrast measured on Kill Bill Vol. 1, La Strada, Barry Lyndon and Fargo is 4.6:1.
- You is lit by its own banner (`youWash`); `HomeWash` takes a path now. The Library wall, Stats and Theme have no film of their own and are plain black.
- Checked: other nine looks byte-identical to `main` (44 shots, plus You in each, plus Glasshouse in a laptop window), unit tests, 66 flows, logos, Safari's engine.
- The colors and navy reasoning in the rounds above are history.

## Shared code
- Nightcap's shelf bubbles moved to a BUBBLED group both looks use.
- Glasshouse's floating tab bar rules moved to a FLOAT group both looks use. `ONE_WEIGHT` split from `SKY`, and `MELT` no longer includes everything in `SKY`.

## Checked
- Home, shelves, film and Library in the other nine looks (11 with dark tones): 44 shots byte-identical to `main`.
- Logos: white, black, outlined, banner-backed, red, navy, maroon, tall, on Home and the film page. Long names. Glow strong. Safari's engine (Home, shelves, film, Library).
- Unit tests; all 66 tap-through flows.

## Open
- Not seen on Jack's iPhone: the tab bar's blur and scrolling. No accent choices yet.
