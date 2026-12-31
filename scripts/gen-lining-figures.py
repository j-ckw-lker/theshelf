#!/usr/bin/env python3
"""Drive-In's face (Young Serif) and Glasshouse's serif (Playfair Display) set numbers the old way: 3, 4, 5, 7 and 9 hang below the line. Both also have
figures that stand on it, but a canvas can't ask for those, so this makes digits-only files where they are the default: share cards wear both,
and Glasshouse's serif wears its own everywhere.
Run after updating a font:  pip install fonttools brotli && python3 scripts/gen-lining-figures.py"""
import os
from fontTools import subset
from fontTools.ttLib import TTFont
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
for face, weight in [("young-serif", 400), ("playfair-display", 600)]:
    font = TTFont(os.path.join(ROOT, f"node_modules/@fontsource/{face}/files/{face}-latin-{weight}-normal.woff2"))
    gsub = font["GSUB"].table
    lining = {}
    for rec in gsub.FeatureList.FeatureRecord:
        if rec.FeatureTag == "lnum":
            for i in rec.Feature.LookupListIndex:
                for st in gsub.LookupList.Lookup[i].SubTable: lining.update(getattr(st, "ExtSubTable", st).mapping)
    for table in font["cmap"].tables:
        for ch in range(0x30, 0x3A):
            if ch in table.cmap: table.cmap[ch] = lining.get(table.cmap[ch], table.cmap[ch])
    opt = subset.Options(flavor="woff2", layout_features=["kern"])
    s = subset.Subsetter(opt); s.populate(unicodes=range(0x30, 0x3A)); s.subset(font)
    subset.save_font(font, os.path.join(ROOT, f"src/theme/fonts/{face}-lining.woff2"), opt)
