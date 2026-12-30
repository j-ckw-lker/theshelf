# 2026-12-30, Claude: accent colors on share cards

Branch `claude/project-thread-zho65y`. Not merged: waits for Jack's "push".

- New Accent row above Look on the year card, collages and double features: the look's own color, then eight others. One choice for every card and
  every look (device pref `shelf-card-accent`, "" = the look's own). Colors live in `src/theme/card-accents.js`, which shifts their lightness until they
  read (4.5:1) on the look's background; hue and saturation stay.
- `useCardStyle(lookKey)` + `StylePicker` (CardStudio.jsx) replace the look pref each card kept by itself; draw functions take `style` ({ look, accent }) and `cardCanvas` turns it into a palette.
- Year card: "My year in film" and the average's star now take the accent, also without a choice. With "The Shelf presents" gone it only colored three tiny labels.

Checked: unit tests (new: every accent on light and dark pages), flows (new: pick, change look, go back), before/after in all looks: the collage and
year page tops are byte-identical, only the year card and the double-feature sheet's new row differ. Not tried on a real iPhone.
