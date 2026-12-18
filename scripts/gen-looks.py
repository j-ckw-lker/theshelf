#!/usr/bin/env python3
"""Generates src/looks.css: the six looks from the Dec 2026 design handoff (The_Shelf_Claude_Design_Specs).
Palettes are the handoff's semantic roles, mapped onto the app's existing variables so every screen inherits them.
Edit the table below and re-run:  python3 scripts/gen-looks.py"""
from pathlib import Path

GLYPH = ("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect x='2' y='6' width='3.2' height='13.6' rx='.4'/%3E"
         "%3Crect x='7' y='2.6' width='3.2' height='17' rx='.4'/%3E%3Crect x='12' y='8' width='3.2' height='11.6' rx='.4'/%3E"
         "%3Cpath d='M16.4 5.2l3-.8 3.4 14.6-3 .8z'/%3E%3Crect x='1' y='20.8' width='22.4' height='2.2' rx='.4'/%3E%3C/svg%3E")

def rgb(h):
    h = h.lstrip("#"); return ", ".join(str(int(h[i:i + 2], 16)) for i in (0, 2, 4))

# Spec roles: background, surface, raised (surfaceRaised), selected (surfaceSelected), text, text2, primary, onPrimary,
# accent, divider, control (controlBorder), nav, danger. Extras: band (status-bar strip on light looks), glyph (brand mark).
LOOKS = {
  "editorial": dict(light=True, bg="#F1EDE4", surface="#E7E6DD", raised="#FBF8F1", selected="#DCE2F5", text="#202421", text2="#5C625C",
    text3="#7D827B", primary="#2947B8", onPrimary="#FFFFFF", accent="#2947B8", divider="#CDD0C8", control="#757D73", nav="#F1EDE4",
    danger="#A52A28", star="#2947B8", band="#202421", glyph="#3D5BD0",
    body='"Manrope"', display='"Lora", Georgia, serif', poster=4, btn=10, chip=9, card=12),
  "videoclub": dict(light=True, bg="#F5EAD4", surface="#EEE0C4", raised="#FFF5E3", selected="#E0DCC6", text="#253C30", text2="#5B6351",
    text3="#827C67", primary="#253C30", onPrimary="#F5EAD4", accent="#A53E32", divider="#D2C4A9", control="#8B8067", nav="#F5EAD4",
    danger="#A52A28", star="#A53E32", band="#253C30", glyph="#C04A36",
    body='"DM Sans"', display='"Fraunces", Georgia, serif', poster=6, btn=20, chip=18, card=14),
  "gallery": dict(light=True, bg="#FAFAF8", surface="#F0F1EF", raised="#FFFFFF", selected="#E7E8E4", text="#181A19", text2="#676C68",
    text3="#8A8E8A", primary="#181A19", onPrimary="#FFFFFF", accent="#C14032", divider="#E1E3DF", control="#868B86", nav="#FAFAF8",
    danger="#A52A28", star="#C14032", band="#181A19", glyph="#FFFFFF",
    body='"Inter"', display='"Inter", system-ui, sans-serif', poster=5, btn=11, chip=19, card=12),
  "softfocus": dict(light=False, bg="#10131E", surface="#1F2332", raised="#292D3D", selected="#292D3D", text="#F6F4F9", text2="#A6A9BD",
    text3="#7F839A", primary="#C4B5FD", onPrimary="#191328", accent="#C4B5FD", divider="#303442", control="#777D96", nav="#161925",
    danger="#FF9B92", star="#C4B5FD", band="#10131E", glyph="#C4B5FD",
    body='"Manrope"', display='"Manrope", system-ui, sans-serif', poster=7, btn=26, chip=20, card=14),
  "colorfield": dict(light=True, bg="#F8F6EF", surface="#E4EFEB", raised="#FFFFFF", selected="#DCEAE6", text="#163B3A", text2="#526765",
    text3="#768985", primary="#176960", onPrimary="#FFFFFF", accent="#B54A32", divider="#D4DFD9", control="#738B83", nav="#F8F6EF",
    danger="#A52A28", star="#B54A32", band="#163B3A", glyph="#D2593F",
    body='"DM Sans"', display='"Jost", system-ui, sans-serif', poster=7, btn=22, chip=19, card=15),
  # Layout families (Jack's First Press / Intermission handoff, Dec 18): tokens from each spec; layout rules at the end (data-layout).
  "firstpress": dict(light=True, bg="#F4F1E8", surface="#EAE6DB", raised="#FCF9F1", selected="#DCE4E8", text="#222220", text2="#59584F",
    text3="#6E685D", primary="#173343", onPrimary="#FFFFFF", accent="#173343", divider="#C9C3B6", control="#807A6D", nav="#F4F1E8",
    danger="#A42829", star="#173343", band="#222220", glyph="#222220",
    body='"Inter"', display='"Playfair Display", Georgia, serif', poster=4, btn=7, chip=7, card=9),
  "intermission": dict(light=True, bg="#F5EFEA", surface="#EDE4E6", raised="#FFF9F5", selected="#EAD5DF", text="#2B222C", text2="#665460",
    text3="#75656D", primary="#633C58", onPrimary="#FFF8F4", accent="#633C58", divider="#D4C5CB", control="#8A7383", nav="#F5EFEA",
    danger="#A42829", star="#633C58", band="#2B222C", glyph="#633C58",
    body='"DM Sans"', display='"Newsreader", Georgia, serif', poster=4, btn=15, chip=20, card=13),
}
# Dark tones for the three light looks Jack wanted at night. Extrapolated from each identity (the handoff boards are light only):
# Editorial = ink page, ivory type, a brighter cobalt; Gallery = gallery after hours, white fill, warm vermilion;
# Colorfield = black page and charcoal cards, dark teal only on the banner strip and tab pill, bright teal fill, warm coral (Jack, Dec 18).
DARKS = {
  # Video Club "Back Room": black page, charcoal cards, bottle green only on selected, parchment buttons, brick links (Jack, Dec 17; black Dec 18)
  "videoclub": dict(light=False, bg="#000000", surface="#141513", raised="#1C1E1B", selected="#1C2C24", text="#F2E7D0", text2="#B5AD96",
    text3="#8C8670", primary="#F2E7D0", onPrimary="#13201A", accent="#E8806B", divider="#252723", control="#7E8A7C", nav="#000000",
    danger="#FF8F86", star="#E8806B", band="#000000", glyph="#E8806B"),
  "editorial": dict(light=False, bg="#15171A", surface="#202329", raised="#272A31", selected="#26305A", text="#EEEAE0", text2="#A9ADA6",
    text3="#868A84", primary="#4F69E0", onPrimary="#FFFFFF", accent="#93A6F7", divider="#2E3238", control="#7A8079", nav="#181A1E",
    danger="#FF8F86", star="#93A6F7", band="#15171A", glyph="#7189F2"),
  "gallery": dict(light=False, bg="#121312", surface="#1E201F", raised="#272928", selected="#323432", text="#F4F4F1", text2="#A6AAA6",
    text3="#838783", primary="#F4F4F1", onPrimary="#121312", accent="#F27060", divider="#2B2D2C", control="#7F837F", nav="#151615",
    danger="#FF8F86", star="#F27060", band="#121312", glyph="#FFFFFF"),
  "colorfield": dict(light=False, bg="#000000", surface="#121615", raised="#1A1F1E", selected="#183331", text="#EEF3EF", text2="#A6BBB6",
    text3="#849994", primary="#3DB6A2", onPrimary="#06201C", accent="#F28C70", divider="#222A28", control="#6F8E87", nav="#000000",
    danger="#FF8F86", star="#F28C70", band="#000000", glyph="#F28C70"),
  "firstpress": dict(light=False, bg="#20221F", surface="#2C2E2A", raised="#353732", selected="#39494F", text="#F4F1E8", text2="#C6C0B4",
    text3="#A4A094", primary="#C0D5DF", onPrimary="#142C39", accent="#C0D5DF", divider="#50534A", control="#9A9A8F", nav="#20221F",
    danger="#FF9B91", star="#C0D5DF", band="#20221F", glyph="#F4F1E8"),
  "intermission": dict(light=False, bg="#211B28", surface="#302635", raised="#392E40", selected="#50384A", text="#F1E8DB", text2="#CBBFC9",
    text3="#A99CA9", primary="#E7B9C4", onPrimary="#241B28", accent="#E7B9C4", divider="#574452", control="#A18B9B", nav="#211B28",
    danger="#FFAAA6", star="#E7B9C4", band="#211B28", glyph="#E7B9C4"),
}
ALL = list(LOOKS)
LIGHT = [k for k, v in LOOKS.items() if v["light"]]
DARK = [k for k, v in LOOKS.items() if not v["light"]]

def sel(keys, tail, light_only=False, plus_dark=False):
    """html:is([data-look=a], [data-look=b]) <tail>, for each comma part of tail.
    light_only: skip the dark tone of toned looks. plus_dark: also match the dark tone of the toned looks."""
    parts = [f'[data-look="{k}"]' for k in keys] + ([f'[data-look="{k}"][data-tone="dark"]' for k in DARKS] if plus_dark else [])
    pre = "html:is(" + ", ".join(parts) + ")" + (':not([data-tone="dark"])' if light_only else "")
    return ",\n".join(f"{pre} {t.strip()}" for t in tail.split(","))

out = ["/* GENERATED by scripts/gen-looks.py — edit the script, not this file.",
       "   Looks from the Dec 2026 design handoff (Editorial, Video Club, Gallery, Soft Focus, Colorfield; After Hours archived)",
       "   and two layout families (First Press, Intermission).",
       "   These keep the full-bleed Home banner (Jack's call); the layout families swap it for a poster feature. */"]
for f in ["lora/latin-400", "lora/latin-500", "lora/latin-600", "manrope/latin-400", "manrope/latin-500", "manrope/latin-600", "manrope/latin-700", "manrope/latin-800",
          "space-grotesk/latin-600", "dm-mono/latin-400", "dm-mono/latin-500", "fraunces/latin-600", "fraunces/latin-700",
          "dm-sans/latin-400", "dm-sans/latin-500", "dm-sans/latin-600", "dm-sans/latin-700", "jost/latin-500", "jost/latin-600", "jost/latin-700",
          "inter/latin-700", "inter/latin-800",
          "playfair-display/latin-500", "playfair-display/latin-600", "playfair-display/latin-500-italic", "newsreader/latin-400", "newsreader/latin-500", "newsreader/latin-400-italic", "newsreader/latin-500-italic", "newsreader/latin-600", "newsreader/latin-600-italic"]:
    out.append(f'@import "@fontsource/{f}.css";')

out.append("\n/* ---------- tokens ---------- */")
def tokens(selector, t, k):
    hi = rgb(t["text"]); acc = rgb(t["accent"]); bg = rgb(t["bg"])
    over = "rgba(255, 255, 255, %s)" if not t["light"] else f"rgba({hi}, %s)"
    out.append(f'''{selector} {{
  {"color-scheme: light;" if t["light"] else "color-scheme: dark;"}
  --bg: {t["bg"]}; --bg-2: {t["surface"]}; --sheet: {t["raised"] if t["light"] else t["surface"]};
  --label: {t["text"]}; --hi-rgb: {hi}; --ink-rgb: {hi}; --bg-rgb: {bg};
  --label-2: {t["text2"]}; --label-3: {t["text3"]};
  --rule: {t["divider"]}; --rule-soft: {over % "0.07"};
  --fill: {t["surface"]}; --fill-strong: {t["raised"]};
  --accent: {t["primary"]}; --accent-text: {t["accent"]}; --accent-rgb: {acc}; --accent-soft: rgba({acc}, 0.14);
  --star: {t["star"]}; --people: {t["text"]};
  --mark-fill: {t["selected"]}; --mark-line: {t["control"]}; --mark-ink: {t["accent"]};
  --danger: {t["danger"]};
  --bar-bg: {t["nav"]}; --float-bg: {t["raised"]}; --menu-bg: {t["raised"]};
  --raised: {t["raised"]}; --raised-2: {t["surface"]}; --switch-off: {t["divider"] if t["light"] else t["control"]};
  --empty-a: {t["surface"]}; --empty-b: {t["selected"]}; --dim: {t["control"]};
  --radius-poster: {t["poster"]}px;
  --primary: {t["primary"]}; --on-primary: {t["onPrimary"]}; --surface: {t["surface"]}; --selected: {t["selected"]};
  --control: {t["control"]}; --band: {t["band"]}; --glyph: {t["glyph"]};
  --r-btn: {t["btn"]}px; --r-chip: {t["chip"]}px; --r-card: {t["card"]}px;
  --font: {t["body"]}, -apple-system, system-ui, sans-serif;
  --font-display: {t["display"]};
}}''')
for k, t in LOOKS.items(): tokens(f'html[data-look="{k}"]', t, k)
for k, t in DARKS.items(): tokens(f'html[data-look="{k}"][data-tone="dark"]', {**LOOKS[k], **t}, k)

out.append("\n/* ---------- shared components (all six) ---------- */")
out.append(sel(ALL, ".hero-top .brand") + " { display: inline-flex; align-items: center; gap: 9px; font-size: 26px; color: #fff; }")
out.append(sel(ALL, ".hero-top .brand em") + " { font-style: normal; }")
out.append(sel(ALL, ".hero-top .brand::before") + f''' {{
  content: ""; width: 26px; height: 26px; flex: none; background: var(--glyph); filter: drop-shadow(0 1px 6px rgba(0, 0, 0, 0.35));
  -webkit-mask: url("{GLYPH}") center / contain no-repeat; mask: url("{GLYPH}") center / contain no-repeat;
}}''')
out.append(sel(ALL, ".hero-bottom") + " { bottom: 14px; }")
# Size logos to their real shape (they're PNGs now), so there's no empty letterbox space around them
out.append(sel(ALL, ".hero-title img") + " { height: auto; max-height: 92px; }")
out.append(sel(ALL, ".film-title img") + " { height: auto; max-height: 76px; }")
out.append(sel(ALL, ".hero-title span") + " { text-shadow: 0 2px 18px rgba(0, 0, 0, 0.6); }")
out.append(sel(ALL, ".pick-meta") + " { font-size: 14.5px; }")
out.append(sel(ALL, ".pick-meta span + span::before") + " { content: \"·\"; margin-right: 12px; opacity: 0.7; }")
out.append(sel(ALL, ".btn-ico") + " { display: inline-grid; }")
# buttons: one dominant fill, tonal secondary with a functional control boundary
out.append(sel(ALL, ".btn") + " { height: 48px; border-radius: var(--r-btn); font-size: 15px; font-weight: 600; transition: transform 0.15s, filter 0.15s; }")
out.append(sel(ALL, ".btn:active") + " { transform: scale(0.98); }")
out.append(sel(ALL, ".btn-primary") + " { background: var(--primary); color: var(--on-primary); }")
out.append(sel(ALL, ".btn-primary:active") + " { filter: brightness(" + "0.92" + "); }")
out.append(sel(ALL, ".btn-outline") + " { background: var(--surface); border: 1px solid var(--control); color: var(--label); }")
out.append(sel(ALL, ".sheet-foot .btn") + " { height: 50px; }")
# chips, segmented controls, search, switches, groups
out.append(sel(ALL, ".chip") + " { border: 1px solid var(--control); border-radius: var(--r-chip); background: transparent; }")
out.append(sel(ALL, ".chip.on") + " { background: var(--primary); border-color: var(--primary); color: var(--on-primary); }")
out.append(sel(ALL, ".chip-more") + " { border-style: dashed; color: var(--accent-text); }")
out.append(sel(ALL, ".seg") + " { background: var(--surface); border-radius: var(--r-chip); }")
out.append(sel(ALL, ".seg button") + " { border-radius: calc(var(--r-chip) - 2px); }")
out.append(sel(ALL, ".seg button.on") + " { background: var(--selected); color: var(--label); box-shadow: inset 0 0 0 1px var(--control); }")
out.append(sel(ALL, ".search") + " { background: var(--surface); border-radius: var(--r-chip); }")
out.append(sel(ALL, ".switch.on") + " { background: var(--primary); }")
out.append(sel(ALL, ".caps-badge.solid") + " { background: var(--primary); color: var(--on-primary); }")
out.append(sel(ALL, ".you-group") + " { background: var(--raised); border-radius: var(--r-card); }")
out.append(sel(ALL, ".sheet") + " { background: var(--sheet); }")
out.append(sel(ALL, ".toast") + " { background: var(--raised); color: var(--label); border: 1px solid var(--rule); border-radius: var(--r-card); }")
out.append(sel(ALL, ".shelf-head .link") + " { color: var(--accent-text); font-weight: 600; }")
out.append(sel(ALL, ".filter-btn .count") + " { background: var(--primary); color: var(--on-primary); }")
out.append(sel(ALL, ".tabbar") + " { background: var(--bar-bg); border-top: 1px solid var(--rule); }")
out.append(sel(ALL, ".tab") + " { position: relative; color: var(--label-2); font-size: 10.5px; }")
out.append(sel(ALL, ".tab.on") + " { font-weight: 700; }")

out.append("\n/* ---------- light looks: dark banner, then a light page ---------- */")
out.append(sel(LIGHT, "body::after", light_only=True) + " { content: \"\"; position: fixed; z-index: 100; top: 0; left: 0; right: 0; height: var(--top); background: var(--band); pointer-events: none; }")
out.append(sel(LIGHT, ".hero", light_only=True) + " { color: #fff; }")
out.append(sel(LIGHT, ".hero-bg", light_only=True) + " { background: #1c1b19; }")
out.append(sel(LIGHT, ".hero::after", light_only=True) + " { height: 190px; background: linear-gradient(to bottom, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.8)); }")
out.append(sel(LIGHT, ".icon-btn.glass, .back", light_only=True) + " { color: #fff; }")
out.append(sel(LIGHT, ".hero .caps-badge.solid", light_only=True) + " { background: #fff; color: #111; }")
out.append(sel(LIGHT, ".pick-meta", light_only=True) + " { margin-top: 6px; }")
# Tall black logos (Pulp Fiction) reach up into the dark part of the backdrop and get lost: on a light page the fade to the page color starts higher.
out.append(sel(LIGHT, ".film-hero::after", light_only=True) + " { height: 210px; }")
out.append(sel(LIGHT, ".film-title span", light_only=True) + " { text-shadow: none; }")
out.append(sel(LIGHT, ".film-page", light_only=True) + " { box-shadow: -10px 0 30px rgba(40, 35, 25, 0.18); }")
out.append(sel(LIGHT, ".toast", light_only=True) + " { box-shadow: 0 8px 24px rgba(40, 35, 25, 0.16); }")
out.append(sel(LIGHT, ".badge", light_only=True) + " { color: var(--label); }")
out.append(sel(LIGHT, ".seg button.on", light_only=True) + " { box-shadow: inset 0 0 0 1px var(--control), 0 1px 2px rgba(0, 0, 0, 0.06); }")

out.append("\n/* ---------- dark looks ---------- */")
out.append(sel(DARK, ".hero::after", plus_dark=True) + " { height: 190px; background: linear-gradient(to bottom, rgba(var(--bg-rgb), 0), rgba(var(--bg-rgb), 0.92)); }")

# Looks that put the star rating on the banner (boards: Editorial, Video Club, Soft Focus)
STARS = ["editorial", "videoclub", "softfocus"]
out.append(sel(STARS, ".hero-stars") + " { display: block; position: absolute; right: 0; bottom: 12px; font-size: 17px; letter-spacing: 1.5px; color: #fff; text-shadow: 0 1px 8px rgba(0, 0, 0, 0.6); }")
out.append(sel(STARS, ".pick-meta .rating") + " { display: none; }")
out.append(sel(STARS, ".hero-title") + " { max-width: calc(100% - 112px); }")
out.append(sel(ALL, ".hero-title span.long") + " { font-size: 34px !important; line-height: 1.04 !important; }")   # long names (Across the Spider-Verse) stay at 2-3 lines   # keep long titles clear of a full five-star rating
# Looks where Pick another is the dominant action (spec: prefer it unless the product prioritises Details; boards 4-6 show it)
SWAP = ["gallery", "softfocus", "colorfield"]
out.append(sel(SWAP, ".btn-row:has(> .btn-another) .btn-another") + " { order: -1; flex: 1.7; background: var(--primary); color: var(--on-primary); border: 0; }")
out.append(sel(SWAP, ".btn-row:has(> .btn-another) .btn-primary") + " { background: var(--surface); color: var(--label); }")
out.append(sel(["gallery", "colorfield"], ".hero-title") + " { max-width: 88%; }")
# Red-family link accents (Video Club brick, Gallery vermilion, Colorfield coral) sit too close to danger red:
# when a link is paired with a destructive button, the safe one takes the theme's ink/primary and the destructive one gets weight.
REDLINK = ["videoclub", "gallery", "colorfield"]
out.append(sel(REDLINK, '.link:has(+ button[style*="--danger"])') + " { color: var(--primary); }")
out.append(sel(REDLINK, 'button[style*="--danger"], .danger') + " { font-weight: 600; }")

out.append(r'''
/* ---------- Editorial Collector: Lora / Manrope, ivory, ink, cobalt ---------- */
html[data-look="editorial"] .hero-top .brand { font-family: "Lora", Georgia, serif; font-weight: 500; font-size: 29px; letter-spacing: -0.2px; }
html[data-look="editorial"] .hero-title span { font-weight: 400; font-size: 48px; line-height: 1.02; letter-spacing: -0.6px; }
html[data-look="editorial"] .film-title span { font-weight: 400; letter-spacing: -0.3px; }
html[data-look="editorial"] .page-head h1 { font-weight: 400; font-size: 34px; letter-spacing: -0.3px; }
html[data-look="editorial"] .shelf-head h2 { font-family: "Lora", Georgia, serif; font-weight: 400; font-size: 23px; }
html[data-look="editorial"] .sheet-bar h2 { font-family: "Lora", Georgia, serif; font-weight: 500; font-size: 19px; }
html[data-look="editorial"] .deal-head { border-top: 1px solid var(--rule); }
html[data-look="editorial"] .tab.on { color: var(--primary); }
html[data-look="editorial"] .tab.on::before { content: ""; position: absolute; top: -1px; left: 50%; width: 40px; margin-left: -20px; height: 2px; background: var(--primary); }

/* ---------- Video Club: Fraunces / DM Sans, parchment, bottle green, brick red ---------- */
html[data-look="videoclub"] .hero { border-radius: 0 0 14px 14px; }
html[data-look="videoclub"] .hero-top .brand { font-family: "Fraunces", Georgia, serif; font-weight: 700; font-size: 29px; letter-spacing: -0.4px; text-transform: lowercase; }
html[data-look="videoclub"] .hero-title span { font-weight: 700; font-size: 46px; letter-spacing: -0.8px; line-height: 1; }
html[data-look="videoclub"] .film-title span { font-weight: 700; letter-spacing: -0.4px; }
html[data-look="videoclub"] .page-head h1 { font-weight: 700; letter-spacing: -0.4px; }
html[data-look="videoclub"] .shelf-head h2 { font-family: "Fraunces", Georgia, serif; font-weight: 700; font-size: 22px; color: var(--primary); }
html[data-look="videoclub"] .sheet-bar h2 { font-family: "Fraunces", Georgia, serif; font-weight: 600; font-size: 19px; }
html[data-look="videoclub"] .shelf-item .poster { box-shadow: 0 0 0 1px rgba(37, 60, 48, 0.35), 0 4px 10px rgba(70, 50, 20, 0.16); }
html[data-look="videoclub"] .tab.on { color: var(--accent-text); }
html[data-look="videoclub"] .tab.on svg { background: rgba(165, 62, 50, 0.12); border-radius: 14px; padding: 4px 14px; margin: -4px 0 -1px; box-sizing: content-box; }
html[data-look="videoclub"][data-tone="dark"] .shelf-head h2 { color: var(--label); }
html[data-look="videoclub"][data-tone="dark"] .tab.on svg { background: rgba(232, 128, 107, 0.16); }
html[data-look="videoclub"][data-tone="dark"] .shelf-item .poster { box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.12), 0 6px 14px rgba(0, 0, 0, 0.4); }

/* ---------- Gallery: Inter, porcelain, ink, one vermilion ---------- */
html[data-look="gallery"] .hero-top .brand { font-weight: 700; letter-spacing: -0.6px; font-size: 27px; }
html[data-look="gallery"] .hero-title span { font-size: 42px; font-weight: 700; letter-spacing: -1.2px; line-height: 1; }
html[data-look="gallery"] .film-title span { font-weight: 700; letter-spacing: -0.8px; }
html[data-look="gallery"] .page-head h1 { font-weight: 700; letter-spacing: -0.9px; }
html[data-look="gallery"] .shelf-head h2 { font-size: 23px; font-weight: 700; letter-spacing: -0.5px; }
html[data-look="gallery"] .pick-meta .rating { color: var(--star); }
html[data-look="gallery"] .deal-head { border-top: 0; margin-top: 12px; padding-top: 4px; }
html[data-look="gallery"] .tab.on { color: var(--label); }
html[data-look="gallery"] .tab.on::after { content: ""; position: absolute; bottom: 3px; left: 50%; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: var(--accent-text); }

/* ---------- Soft Focus: Manrope, deep indigo, lavender ---------- */
html[data-look="softfocus"] .hero { border-radius: 0 0 16px 16px; }
html[data-look="softfocus"] .hero-top .brand { font-weight: 700; letter-spacing: -0.6px; font-size: 28px; }
html[data-look="softfocus"] .hero-title span { font-size: 46px; font-weight: 700; letter-spacing: -1.4px; line-height: 0.98; }
html[data-look="softfocus"] .film-title span { font-weight: 700; letter-spacing: -0.8px; }
html[data-look="softfocus"] .page-head h1 { font-weight: 700; letter-spacing: -0.8px; }
html[data-look="softfocus"] .shelf-head h2 { font-size: 23px; font-weight: 600; letter-spacing: -0.4px; }
html[data-look="softfocus"] .btn { height: 52px; }
html[data-look="softfocus"] .btn-row:has(> .btn-another) .btn-primary { background: transparent; border: 0; }
html[data-look="softfocus"] .deal-head { border-top: 0; margin-top: 12px; padding-top: 4px; }
html[data-look="softfocus"] .tab.on { color: var(--primary); }
html[data-look="softfocus"] .tab.on svg { background: rgba(196, 181, 253, 0.16); border-radius: 14px; padding: 4px 14px; margin: -4px 0 -1px; box-sizing: content-box; }

/* ---------- Colorfield: Jost / DM Sans, warm white, teal, brick-coral ---------- */
html[data-look="colorfield"] .hero-top .brand { font-family: "Jost", system-ui, sans-serif; font-weight: 600; font-size: 29px; letter-spacing: -0.3px; }
html[data-look="colorfield"] .hero::after { height: 150px; background: linear-gradient(to bottom, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.7)); }
html[data-look="colorfield"] .hero-title span { font-size: 42px; font-weight: 600; letter-spacing: -0.6px; line-height: 1; }
html[data-look="colorfield"] .film-title span { font-weight: 600; letter-spacing: -0.4px; }
html[data-look="colorfield"] .page-head h1 { font-weight: 600; letter-spacing: -0.4px; }
html[data-look="colorfield"] .pick-meta { background: var(--selected); color: var(--label-2); margin: -6px -20px 4px; padding: 14px 20px 16px; border-radius: 0 0 16px 16px; }
html[data-look="colorfield"] .pick-meta .rating::before { display: none; }
html[data-look="colorfield"] .pick-meta .rating { margin-left: auto; color: var(--star); font-size: 16px; letter-spacing: 1px; }
html[data-look="colorfield"] .shelf-head h2 { font-size: 23px; font-weight: 600; }
html[data-look="colorfield"] .btn { height: 50px; }
html[data-look="colorfield"] .deal-head { border-top: 0; margin-top: 12px; padding-top: 4px; }
html[data-look="colorfield"] .tab.on { color: var(--primary); }
html[data-look="colorfield"] .tab.on svg { background: var(--selected); border-radius: 14px; padding: 4px 14px; margin: -4px 0 -1px; box-sizing: content-box; }
''')
out.append(r'''
/* ---------- Layout families: First Press (data-layout="press") and Intermission (data-layout="stage") ----------
   Measured off Jack's two boards (390-pt phone). Same features as every look: the Home pick is a poster feature instead of the
   banner, the film page drops its banner, titles are set in type, poster walls get captions. Only these two looks carry
   data-layout, so nothing here reaches the other looks. Display weight per family: --dw. */
html[data-layout="press"] { --dw: 600; }
html[data-layout="stage"] { --dw: 500; }

/* type everywhere */
html[data-layout] .shelf-head h2, html[data-layout] .sheet-bar h2, html[data-layout] .page-head h1 { font-family: var(--font-display); font-weight: var(--dw); letter-spacing: -0.01em; }
html[data-layout] .page-head h1 { font-size: 44px; line-height: 50px; }
html[data-layout="stage"] .page-head h1 { font-size: 38px; line-height: 46px; }
html[data-layout="press"] .page-head { padding-bottom: 12px; border-bottom: 1px solid var(--rule); }
html[data-layout] .sheet-bar h2 { font-size: 22px; }
html[data-layout] .shelf-head h2 { font-size: 26px; line-height: 1.1; }
html[data-layout] .shelf-head p { font-size: 15px; color: var(--label-2); }
html[data-layout] .page.you .section-label { font-family: var(--font-display); font-size: 24px; text-transform: none; letter-spacing: 0; font-weight: var(--dw); color: var(--label); }

/* icons: thin outline like the boards; header controls plain, no glass */
html[data-layout] .icon-btn svg, html[data-layout] .tab svg, html[data-layout] .you-ic svg { stroke-width: 1.6; }
html[data-layout] .icon-btn { color: var(--label); }
html[data-layout] .hero-top .icon-btn.glass { background: transparent; color: var(--label); -webkit-backdrop-filter: none; backdrop-filter: none; box-shadow: none; }
html[data-layout] .hero-top .icon-btn svg { width: 24px; height: 24px; }
html[data-layout] .tabbar { border-top: 1px solid var(--rule); }
html[data-layout] .tab { font-size: 13px; font-weight: 500; color: var(--label); gap: 2px; }
html[data-layout] .tab svg { width: 25px; height: 25px; }
html[data-layout] .tab.on { color: var(--primary); font-weight: 700; }
html[data-layout] .tab.on svg { stroke-width: 2.2; }

/* ----- Home ----- */
html[data-layout] .feature { padding: calc(var(--top) + 8px) 20px 0; display: flex; flex-direction: column; gap: 18px; }
html[data-layout] .hero-top { position: static; }
html[data-layout] .hero-top .brand { color: var(--label); text-shadow: none; font-family: var(--font-display); font-weight: var(--dw); }
html[data-layout] .hero-top .brand::before { display: none; }
html[data-layout] .feature-poster { display: block; padding: 0; }
html[data-layout] .feature-poster .poster { border-radius: var(--radius-poster); }
html[data-layout] .feature-text { min-width: 0; display: flex; flex-direction: column; gap: 12px; }
html[data-layout] .feature-text .caps-badge { align-self: flex-start; }
html[data-layout] .feature-title { display: block; padding: 0; font-family: var(--font-display); font-weight: var(--dw); color: var(--label); overflow-wrap: anywhere; }
html[data-layout] .feature .pick-meta { font-size: 17px; color: var(--label); flex-wrap: wrap; row-gap: 2px; }
html[data-layout] .feature .pick-meta .rating { display: none; }   /* boards: no stars on the pick; the film page has them */
html[data-layout] .feature .tonight-line { margin-top: -4px; font-size: 14px; }
html[data-layout] .shelf-row { gap: 12px; scroll-padding-inline: 20px; }
html[data-layout] .shelf-item { width: calc((100vw - 64px) / 3); max-width: 160px; }
html[data-layout] .shelf-item .poster { width: 100%; border-radius: var(--radius-poster); }
html[data-layout] .shelf-item span { display: none; }   /* boards: posters only in shelf strips */
html[data-layout] .shelf-links .link::after { content: " \2192"; }

/* First Press: header rule, poster left (43%), big serif caps, meta in ink, two square navy actions with arrows */
html[data-layout="press"] .hero-top { padding-bottom: 12px; border-bottom: 1px solid var(--rule); }
html[data-layout="press"] .hero-top .brand { font-size: 44px; letter-spacing: -0.02em; line-height: 1; }
html[data-layout="press"] .hero-top .brand em { font-style: normal; }
html[data-layout="press"] .feature-main { display: grid; grid-template-columns: 43% 1fr; gap: 18px; align-items: start; }
html[data-layout="press"] .feature-title { font-size: 44px; line-height: 0.98; letter-spacing: -0.01em; text-align: left; text-transform: uppercase; }
html[data-layout="press"] .feature-title.long { font-size: 24px; line-height: 1.08; }
html[data-layout="press"] .feature .pick-meta span:nth-child(n+3) { flex-basis: 100%; }
html[data-layout="press"] .feature .pick-meta span:nth-child(n+3)::before { display: none; }
html[data-layout="press"] .feature .btn-row { flex-direction: column; gap: 10px; margin-top: 4px; }
html[data-layout="press"] .feature .btn-row > .btn { flex: none; height: 42px; border-radius: 4px; justify-content: space-between; padding: 0 14px 0 16px; font-size: 16px; }
html[data-layout="press"] .feature .btn-row > .btn::after { content: "\2192"; font-size: 20px; font-weight: 400; }
html[data-layout="press"] .feature .btn-row .btn-ico { display: none; }
html[data-layout="press"] .feature .btn-outline { background: transparent; border: 1px solid var(--label); color: var(--label); }
html[data-layout="press"] .feature .tonight-line { padding-top: 12px; border-top: 1px solid var(--rule); }
html[data-layout="press"] .deal-head { border-top: 0; padding-top: 0; margin-top: 10px; margin-bottom: 14px; font-family: var(--font-display); font-style: italic; font-weight: 400; font-size: 25px; color: var(--label); }
html[data-layout="press"] .deal-head .filter-btn { font-family: var(--font); font-style: normal; }
html[data-layout="press"] .shelf:not(.deck-shelf) { border-bottom: 1px solid var(--rule); margin: 0 20px; padding-bottom: 16px; }
html[data-layout="press"] .shelf:not(.deck-shelf) .shelf-head { padding-left: 0; padding-right: 0; }
html[data-layout="press"] .shelf:not(.deck-shelf) .shelf-row { margin: 0 -20px; }
html[data-layout="press"] .shelf-links .link { color: var(--label); font-size: 15px; }

/* Intermission: letter-spaced caps wordmark, centered poster (52%), italic title, rose Pick another first */
html[data-layout="stage"] .hero-top .brand { font-size: 30px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.16em; }
html[data-layout="stage"] .hero-top .brand em { font-style: normal; }
html[data-layout="stage"] .feature-main { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; }
html[data-layout="stage"] .feature-poster { width: 52%; max-width: 230px; }
html[data-layout="stage"] .feature-text { width: 100%; align-items: center; gap: 10px; }
html[data-layout="stage"] .feature-text .caps-badge { align-self: center; }
html[data-layout="stage"] .feature-title { font-size: 44px; line-height: 1.06; font-style: italic; font-weight: 600; text-align: center; }
html[data-layout="stage"] .feature-title.long { font-size: 28px; }
html[data-layout="stage"] .feature .pick-meta { justify-content: center; }
html[data-layout="stage"] .feature .btn-row { width: 88%; gap: 18px; margin-top: 8px; }
html[data-layout="stage"] .feature .btn { height: 46px; border-radius: 8px; font-size: 17px; font-weight: 500; }
html[data-layout="stage"] .feature .btn-ico { display: none; }
html[data-layout="stage"] .btn-row:has(> .btn-another) .btn-another { order: -1; flex: 1.4; background: var(--primary); color: var(--on-primary); border: 0; }
html[data-layout="stage"] .btn-row:has(> .btn-another) .btn-primary { background: transparent; color: var(--label); border: 1.5px solid var(--label); }
html[data-layout="stage"] .deal-head { border-top: 1px solid var(--rule); padding-top: 18px; font-family: var(--font-display); font-size: 26px; font-weight: 600; color: var(--label); }
html[data-layout="stage"] .deal-head .filter-btn { font-family: var(--font); font-weight: 500; }
html[data-layout="stage"] .teasers { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 14px 20px 4px; }
html[data-layout="stage"] .teaser { position: relative; aspect-ratio: 182 / 118; border-radius: 6px; overflow: hidden; background: var(--surface); border: 1px solid var(--rule); text-align: left; padding: 0; }
html[data-layout="stage"] .teaser img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
html[data-layout="stage"] .teaser::after { content: ""; position: absolute; inset: 0; background: linear-gradient(to bottom, rgba(0, 0, 0, 0.05) 20%, rgba(0, 0, 0, 0.88)); }
html[data-layout="stage"] .teaser-text { position: absolute; z-index: 1; left: 12px; right: 10px; bottom: 9px; display: flex; flex-direction: column; color: #fff; text-shadow: 0 1px 8px rgba(0, 0, 0, 0.6); }
html[data-layout="stage"] .teaser-text b { font-family: var(--font-display); font-weight: 600; font-size: 21px; line-height: 1.02; }
html[data-layout="stage"] .teaser-text span { font-size: 13px; opacity: 0.9; margin-top: 3px; }

/* ----- Library and See all: outlined search, chips, count/sort line over a rule, 3 captioned columns ----- */
html[data-layout] .search { background: transparent; border: 1px solid var(--control); height: 42px; color: var(--label); }
html[data-layout] .search input::placeholder { color: var(--label-2); }
html[data-layout="press"] .search { border-radius: 4px; border-color: var(--rule); }
html[data-layout="stage"] .search { border-radius: 21px; }
html[data-layout] .lib-bar { flex-wrap: wrap; row-gap: 14px; column-gap: 10px; font-size: 16px; color: var(--label); }
html[data-layout] .lib-bar .chip { height: 40px; display: inline-flex; align-items: center; gap: 7px; padding: 0 14px; font-size: 15px; font-weight: 500; border: 1px solid var(--control); background: transparent; color: var(--label); }
html[data-layout="press"] .lib-bar .chip { border-radius: 4px; border-color: var(--rule); }
html[data-layout="stage"] .lib-bar .chip { border-radius: 20px; }
html[data-layout] .lib-bar .lib-count { order: 5; flex: 1 0 auto; }
html[data-layout] .lib-bar .density { order: 6; }
html[data-layout] .lib-bar .sort { order: 7; color: var(--label); font-size: 16px; }
html[data-layout] .lib-bar::after { content: ""; order: 8; flex-basis: 100%; height: 0; border-top: 1px solid var(--rule); margin-top: -4px; }
html[data-layout="stage"] .lib-bar::after { border-top: 0; }
html[data-layout] .wall { gap: 18px 12px; padding: 0 20px; align-items: start; }   /* start: a stretched <button> centers its content, so short captions pushed posters down */
html[data-layout] .wall .poster { border-radius: var(--radius-poster); }
html[data-layout] .wall-cap { display: flex; flex-direction: column; gap: 2px; margin-top: 7px; text-align: left; }
html[data-layout] .wall-cap b { font-size: 15px; font-weight: 600; line-height: 1.25; color: var(--label); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
html[data-layout] .wall-cap span { font-size: 13px; color: var(--label); }
html[data-layout="stage"] .wall-cap b { font-size: 16px; font-weight: 400; }
html[data-layout="stage"] .wall-cap span { display: none; }

/* ----- Film page: a plain bar (back, centered wordmark), poster + type, edition card ----- */
html[data-layout] .film-hero { height: calc(var(--top) + 56px); background: var(--bg); }
html[data-layout] .film-hero::after, html[data-layout] .film-hero .banner-blur, html[data-layout] .film-hero .banner-img,
html[data-layout] .film-hero .banner-fill, html[data-layout] .banner-edit { display: none; }
html[data-layout] .film-hero .back { background: transparent; -webkit-backdrop-filter: none; backdrop-filter: none; color: var(--label); padding: 0; left: 16px; }
html[data-layout] .film-hero .back span { display: none; }
html[data-layout] .film-hero .back svg { width: 26px; height: 26px; stroke-width: 1.6; }
html[data-layout] .film-brand { position: absolute; left: 60px; right: 60px; top: calc(var(--top) + 12px); text-align: center; font-family: var(--font-display); font-weight: var(--dw); font-size: 28px; line-height: 1.2; color: var(--label); }
html[data-layout="stage"] .film-brand { font-size: 22px; text-transform: uppercase; letter-spacing: 0.16em; top: calc(var(--top) + 15px); }
html[data-layout="press"] .film-hero { border-bottom: 1px solid var(--rule); margin: 0 20px; }
html[data-layout="press"] .film-hero .back { left: -4px; }
html[data-layout] .film-head { margin-top: 18px; align-items: flex-start; }
html[data-layout] .film-head .poster { box-shadow: none; border-radius: var(--radius-poster); width: 100%; }
html[data-layout] .film-title span { font-weight: var(--dw); text-shadow: none; letter-spacing: -0.01em; }
html[data-layout] .film-head .who { font-size: 17px; color: var(--label); }
html[data-layout] .film-head .meta { font-size: 16px; color: var(--label); }
html[data-layout] .film-body section.edition .stat-head h2 { font-family: var(--font-display); font-weight: var(--dw) !important; font-size: 23px !important; }
html[data-layout="press"] .film-head > button:first-child { width: 43%; flex: none; }
html[data-layout="press"] .film-title span { font-size: 44px; line-height: 1.0; }
html[data-layout="press"] .film-title.long span { font-size: 26px; line-height: 1.06; }
html[data-layout="press"] .film-head .btn-row { flex-direction: column; gap: 10px; margin-top: 14px; }
html[data-layout="press"] .film-head .btn-row > .btn { flex: none; height: 42px; border-radius: 4px; font-size: 16px; }
html[data-layout="press"] .film-head .btn-outline { background: transparent; border: 1px solid var(--label); color: var(--label); }
html[data-layout="press"] .film-body section.edition { border: 1px solid var(--rule); border-radius: 4px; padding: 12px 14px; }
html[data-layout="stage"] .film-head { flex-direction: column; align-items: center; text-align: center; gap: 14px; }
html[data-layout="stage"] .film-head > button:first-child { width: 57%; max-width: 240px; }
html[data-layout="stage"] .film-head > div { width: 100%; display: flex; flex-direction: column; align-items: center; }
html[data-layout="stage"] .film-title span { font-size: 46px; line-height: 1.06; font-style: italic; font-weight: 600; }
html[data-layout="stage"] .film-title.long span { font-size: 30px; }
html[data-layout="stage"] .film-head .meta { justify-content: center; }
html[data-layout="stage"] .film-body section.edition { background: var(--surface); border-radius: 12px; padding: 14px 16px; }
html[data-layout="stage"] .film-body > .btn-row .btn { height: 46px; border-radius: 8px; }

/* ----- You: collection record, insights, plain ruled rows ----- */
html[data-layout] .you-id strong { font-family: var(--font-display); font-weight: var(--dw); font-size: 24px; }
html[data-layout] .you-record { display: flex; gap: 18px; align-items: center; padding-bottom: 18px; border-bottom: 1px solid var(--rule); }
html[data-layout] .you-record-art { width: 36%; flex: none; padding: 0; }
html[data-layout] .you-record-art .poster { border-radius: var(--radius-poster); aspect-ratio: 13 / 14; }
html[data-layout] .you-record-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
html[data-layout] .you-record-label { font-family: var(--font-display); font-weight: var(--dw); font-size: 24px; color: var(--label); }
html[data-layout] .you-record-count { display: flex; align-items: center; justify-content: space-between; padding: 0; font-family: var(--font-display); font-weight: 700; font-size: 40px; line-height: 1.15; color: var(--label); font-variant-numeric: lining-nums; text-align: left; }
html[data-layout] .you-record-count svg { display: none; }
html[data-layout] .you-add { margin-top: 12px; height: 46px; border-radius: 4px; justify-content: space-between; padding: 0 14px 0 18px; font-size: 17px; }
html[data-layout] .you-sec-head { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 0 0 6px; font-family: var(--font-display); font-weight: var(--dw); font-size: 24px; color: var(--label); text-align: left; }
html[data-layout] .you-group { background: none; border-radius: 0; }
html[data-layout] .you-row { padding: 0 2px; gap: 14px; }
html[data-layout] .you-ic, html[data-layout] .you-ic.plain { background: none; color: var(--label); width: 26px; }
html[data-layout] .you-ic svg { width: 22px; height: 22px; }
html[data-layout] .you-rb { min-height: 44px; }
html[data-layout] .you-row + .you-row .you-rb { border-top: 1px solid var(--rule); }
html[data-layout] .you-lbl { font-size: 16px; font-weight: 600; }
html[data-layout] .you-val { font-size: 15px; color: var(--label); }
html[data-layout="stage"] .you-record { flex-direction: column; align-items: stretch; }
html[data-layout="stage"] .you-record-art, html[data-layout="stage"] .you-add { display: none; }
html[data-layout="stage"] .you-record-label { font-family: var(--font); font-size: 19px; font-weight: 500; }
html[data-layout="stage"] .you-record-count { font-family: var(--font); font-weight: 500; font-size: 44px; }
html[data-layout="stage"] .you-record-count svg { display: block; }
html[data-layout="stage"] .you-sec-head { font-family: var(--font); font-size: 19px; font-weight: 600; }
html[data-layout="stage"] .you-sec-head svg { display: none; }
html[data-layout="stage"] .you-lbl { font-weight: 400; font-size: 17px; }
''')

Path(__file__).resolve().parent.parent.joinpath("src/looks.css").write_text("\n".join(out) + "\n")
print("wrote src/looks.css")
