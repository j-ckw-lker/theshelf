#!/usr/bin/env python3
"""Drive-In's face (Young Serif) sets numbers the old way: 3, 4, 5, 7 and 9 hang below the line. It also has figures that stand on it,
but a canvas can't ask for those, so this makes a digits-only file where they are the default, for share cards.
Run after updating the font:  pip install fonttools brotli && python3 scripts/gen-lining-figures.py"""
import os
from fontTools import subset
from fontTools.ttLib import TTFont
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
font = TTFont(os.path.join(ROOT, "node_modules/@fontsource/young-serif/files/young-serif-latin-400-normal.woff2"))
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
subset.save_font(font, os.path.join(ROOT, "src/theme/fonts/young-serif-lining.woff2"), opt)
