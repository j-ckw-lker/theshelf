# Archived looks

Cut from the app on Dec 18 2026 (Jack's call): **Neon, Catalog (light + dark), Giallo, Technicolor, Noir, After Hours**.
Nothing here is imported or bundled. Kept verbatim so any one can come back.

Anyone whose saved look was one of these lands on Archive (the original): `lookOf()` falls back to it.

| File | What's in it |
|---|---|
| `themes-cut.css` | CSS for Neon, Catalog, Giallo, Technicolor, Noir (was `src/themes.css`), their font imports, Noir's logo filters |
| `afterhours-gen-looks.txt` | After Hours tokens + rules (was generated from `scripts/gen-looks.py`) |
| `accents-cut.txt` | Accent options for Noir, After Hours, Catalog (was `scripts/gen-accents.py`) |
| `app-registry.txt` | The `LOOKS` entries, Theme page blurbs, collage touches removed from `src/App.jsx` |

## Bringing one back
1. Paste its CSS back into `src/theme/themes.css` (Neon/Catalog/Giallo/Technicolor/Noir, including any font imports it uses),
   or its block back into `scripts/gen-looks.py` (After Hours) and run `python3 scripts/gen-looks.py`.
2. Accents (Noir, After Hours, Catalog): paste into `ACCENTS` in `scripts/gen-accents.py` and run it.
3. In `src/theme/registry.js`: re-add its `LOOKS` entry, its id in `THEME_GROUPS` and blurb in `THEME_BLURBS`, and for Catalog put it back in `TONED`.
   Collage flourishes (Noir blinds, Technicolor frame) are in `app-registry.txt`.
4. Add it back to `LOOKS_ALL` in `test/visual/shots.cjs` and run the harness.
The fontsource packages are still in package.json, so no install is needed. After Hours also needs its font imports back in
`scripts/gen-looks.py`: `space-grotesk/latin-600`, `dm-mono/latin-400`, `dm-mono/latin-500`.
