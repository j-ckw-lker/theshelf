# 2026-12-25: Claude: accents for the five new looks, a calmer Drive-In, two Glasshouse/Theme fixes

- Branch `claude/project-thread-6eks3k`, base main 3a33503. Jack, Dec 24, 11:28 PM Central: "looks good, build and push. also drive in needs work. font and background more subtle, polished, professional";
  11:42 PM: "go ahead with the quick fixes and push" (tighter Glasshouse Home, Theme page grouped by shape).
- **Accents**, in `scripts/gen-accents.py`: Outpost Ice / Violet / Rose (the aurora changes with them), Drive-In Neon teal / Pink, Glasshouse Champagne / the film's color, Reference Amber / Blue / Green
  (links, stars and lights only; buttons stay ivory), Nightcap Champagne / Absinthe / Violet. Dropped from the mockups with Jack's OK: Drive-In Cream (too close to the text), Glasshouse Sky.
  Literal colors in the looks' own rules became `--accent-rgb` / `--primary`.
- **The film's color** (Glasshouse): Home wears the banner's, a film page the poster's; elsewhere, and for grey pictures, it stays white. One brightness for every hue (test/film-light.test.mjs).
- **Drive-In**: Shrikhand is out, Young Serif in (over Outfit, Bricolage Grotesque and Instrument Serif: the first two looked like the other looks, the last was too thin). The sky went from violet-to-red to near-black plum;
  the button's glow and gradient and the bright line on the tab bar are gone.
- **Glasshouse Home**: the gap between tonight's pick and "Today's shelves" went from 42 to 16px. **Theme page**: Rounded (seven), Squared off (Outpost, Reference). The order also applies to share-card pickers.
- Checked: `cover` on the four original looks before and after: 222 of 228 byte-identical, the rest are the Theme page. After the two quick fixes, `themes` again on all six configurations: identical.
  `cover`, `logos`, `intro` on Drive-In; accents shot in all five looks; Safari's engine on Drive-In, Glasshouse (film color) and Outpost (Rose); `flows.cjs` 48 of 48 (one new); `npm test`.
- Parked by Jack: other ways to bring poster color to the bottom of Glasshouse's film page, where the tint has faded out.
- Follow-up (Jack's screenshot, 11:54 PM): with Glow on, the filter chips on Glasshouse's and Outpost's Home sat in 26px gaps instead of 14. Glow pads the row and takes it back with a negative margin; those looks'
  `margin: 0 -16px` wiped the second half. They set `margin-inline` now. **On `.fmt-pills` and `.shelf-row`, never use the `margin` shorthand in a look.** Measured in all nine looks, Glow off and Strong, both engines.
