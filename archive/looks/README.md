# Archived looks

Cut from the app on Dec 18 2026 (Jack's call): **Neon, Catalog (light + dark), Giallo, Technicolor, Noir, After Hours**.
Cut on Dec 20 2026 (Jack's call): **Archive (the original), Editorial (light + dark), Gallery (light + dark), Video store,
Terminal, Grindhouse**. Also Dec 20: **Halation**, which became the Glow setting (Theme > Adjust, `src/theme/glow.css`).
Cut on Dec 31 2026 (Jack's call): **Nightcap, Drive-In, Video Club (light + dark), Outpost, Reference**.
The app keeps Colorfield, Soft Focus, Now Playing and Glasshouse.
Nothing here is imported or bundled. Kept verbatim so any one can come back.

Anyone whose saved look was cut lands on `DEFAULT_LOOK` (Colorfield, `src/theme/looks.js`), except Halation: index.html's boot
script moves its wearers to Soft Focus with Glow on Strong and the matching accent.

The Dec 20 looks (Halation too) and the Dec 31 ones are still offered on share cards (Collage, year in review, double features): their palettes are stored in
`src/theme/card-looks.js` and their fonts in `src/theme/card-fonts.css`. Archive's tokens are still the base layer of
`src/theme/styles.css` (every look is built on top of them), so only its selector, Theme tile and Colors row went.

| File | What's in it |
|---|---|
| `themes-cut.css` | CSS for Neon, Catalog, Giallo, Technicolor, Noir (was `src/themes.css`), their font imports, Noir's logo filters |
| `afterhours-gen-looks.txt` | After Hours tokens + rules (was generated from `scripts/gen-looks.py`) |
| `accents-cut.txt` | Accent options for Noir, After Hours, Catalog (was `scripts/gen-accents.py`) |
| `app-registry.txt` | The `LOOKS` entries, Theme page blurbs, collage touches removed from `src/App.jsx` |
| `themes-cut-2.css` | Dec 20: Video store, Terminal, Grindhouse (was `src/theme/themes.css`), their fonts, Terminal's logo tints, Archive's Mix tokens |
| `handoff-cut-gen-looks.txt` | Dec 20: Editorial and Gallery tokens, dark tones and rules (was `scripts/gen-looks.py`) |
| `accents-cut-2.txt` | Dec 20: accent options for Terminal, Grindhouse, Editorial, Gallery (was `scripts/gen-accents.py`) |
| `app-registry-2.txt` | Dec 20: `LOOKS` entries, Theme groups and blurbs |
| `halation-cut.txt` | Dec 20: Halation's gen-looks entry and block, accents, LOOKS entry, blurb, and how to restore it |
| `five-cut-gen-looks.txt` | Dec 31: tokens, dark tone, type sizes, shared groups and blocks of the five (was `scripts/gen-looks.py`) |
| `accents-cut-3.txt` | Dec 31: their accent options, and what the accent script lost with them |
| `app-registry-3.txt` | Dec 31: `LOOKS` entries, blurbs, Video Club's glow rule, and the look settings only they used |

## Bringing one back
One of Dec 31's: `b6bf1de` is the last commit that had them, so compare any file with `git show b6bf1de:<file>`.
1. Paste its CSS back into `src/theme/themes.css` (Neon/Catalog/Giallo/Technicolor/Noir, including any font imports it uses),
   or its block back into `scripts/gen-looks.py` (After Hours, Dec 31's five) and run `python3 scripts/gen-looks.py`.
2. Accents: paste into `ACCENTS` in `scripts/gen-accents.py` and run it.
3. Re-add its `LOOKS` entry in `src/theme/looks.js` (and `TONED` for a two-tone look), its blurb in `THEME_BLURBS` in
   `src/theme/registry.js`, and remove it from `RETIRED_LOOKS` in `src/theme/card-looks.js` (its live CSS takes over).
   Collage flourishes (Noir blinds, Technicolor frame) are in `app-registry.txt`.
4. Add it back to `LOOKS_ALL` in `test/visual/shots.cjs` and run the harness.
Fonts nothing in the app or on the share cards uses are gone from package.json (Dec 25 2026): `npm install` the `@fontsource/…` packages its CSS
imports. After Hours also needs its font imports back in
`scripts/gen-looks.py`: `space-grotesk/latin-600`, `dm-mono/latin-400`, `dm-mono/latin-500`.
