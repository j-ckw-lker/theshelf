# 2026-12-25, Claude: poster light at the foot of Glasshouse's film page

Branch `claude/project-thread-yxteax`, on top of ed97b48. Not merged: waits for Jack's "push".

- Jack loves the poster tint fading as the page scrolls, but the bottom ended in plain black. From four mockups (second light, floor glow, tinted panels, banner again as an end card) he picked the second light: the blurred poster comes back up from the bottom edge.
- `FilmFoot` in FilmColor.jsx, turned on by `filmFoot` in looks.js, styled in Glasshouse's block of gen-looks.py. It follows Poster tint Off / Light / Strong, is built with the rest of the lower page after the slide, and adds no page length (laid after the content, pulled up behind it).
- At one fixed strength, a simulation over all 579 posters put "Remove from collection" under 4.5:1 contrast on 189 films and under 3:1 on 58. `useFilmDim` lowers the light by the poster's average lightness: none under 3:1, about 60 between 3 and 4.5.
- Class name is `film-foot`, not `foot`: `.foot` is the small-print style.

Checks: unit tests; 7 screens in all 11 look configurations against main, byte for byte, where only Glasshouse's `film-lower` and `film-foot` (new screen in shots.cjs) differ; flows.cjs; Safari's engine; real posters.
Not confirmed on Jack's iPhone: how it scrolls.
