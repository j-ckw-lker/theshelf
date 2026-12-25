#!/usr/bin/env python3
"""Generates src/theme/looks.css: the handoff looks still in the app (Video Club, Soft Focus, Colorfield) from the Dec 2026 design handoff (The_Shelf_Claude_Design_Specs).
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
  "videoclub": dict(light=True, bg="#F5EAD4", surface="#EEE0C4", raised="#FFF5E3", selected="#E0DCC6", text="#253C30", text2="#5B6351",
    text3="#827C67", primary="#253C30", onPrimary="#F5EAD4", accent="#A53E32", divider="#D2C4A9", control="#8B8067", nav="#F5EAD4",
    danger="#A52A28", star="#A53E32", band="#253C30", glyph="#C04A36",
    body='"DM Sans"', display='"Fraunces", Georgia, serif', poster=6, btn=20, chip=18, card=14),
  "softfocus": dict(light=False, bg="#10131E", surface="#1F2332", raised="#292D3D", selected="#292D3D", text="#F6F4F9", text2="#A6A9BD",
    text3="#7F839A", primary="#C4B5FD", onPrimary="#191328", accent="#C4B5FD", divider="#303442", control="#777D96", nav="#161925",
    danger="#FF9B92", star="#C4B5FD", band="#10131E", glyph="#C4B5FD",
    body='"Manrope"', display='"Manrope", system-ui, sans-serif', poster=7, btn=26, chip=20, card=14),
  "colorfield": dict(light=True, bg="#EAE4D9", surface="#D9E2DB", raised="#F5F1E8", selected="#CDDCD5", text="#163B3A", text2="#4A5F5D",
    text3="#6A7D79", primary="#176960", onPrimary="#FFFFFF", accent="#A8432C", divider="#CCCEC3", control="#677F77", nav="#EAE4D9",
    danger="#A52A28", star="#A8432C", band="#163B3A", glyph="#D2593F",
    body='"DM Sans"', display='"Jost", system-ui, sans-serif', poster=7, btn=22, chip=19, card=15),
  # Mockups, Dec 24: Matinee, Drive-In, Storyboard
  "matinee": dict(light=True, bg="#F1C3B5", surface="#F8DACF", raised="#FFF4EA", selected="#FFE3D6", text="#2B1635", text2="#68475F",
    text3="#8A6577", primary="#B3202C", onPrimary="#FFFFFF", accent="#A31525", divider="#D9A597", control="#A5706F", nav="#FFF4EA",
    danger="#8E1020", star="#B3202C", band="#B3202C", glyph="#FFD9A8",
    body='"Barlow"', display='"Barlow Condensed", "Oswald", sans-serif', poster=3, btn=6, chip=6, card=6),
  "drivein": dict(light=False, bg="#17123A", surface="#3A2359", raised="#4A2A66", selected="#5C3170", text="#FFF3E6", text2="#DDC3D6",
    text3="#B095B8", primary="#FFB45C", onPrimary="#2A1033", accent="#FFC27A", divider="#6B4478", control="#B98BB0", nav="#130B26",
    danger="#FF9B92", star="#FFC27A", band="#17123A", glyph="#FFB45C",
    body='"Outfit"', display='"Shrikhand", Georgia, serif', poster=10, btn=25, chip=20, card=18),
  "badlands": dict(light=False, bg="#3A1C22", surface="#4E2722", raised="#5E3024", selected="#7A4326", text="#FFF0D6", text2="#E3C3A2",
    text3="#BE9A80", primary="#F6B84A", onPrimary="#34160F", accent="#FFCB6B", divider="#7B4A34", control="#C08E66", nav="#22100F",
    danger="#FF9C8A", star="#FFCB6B", band="#3A1C22", glyph="#F6B84A",
    body='"Instrument Sans"', display='"Caprasimo", Georgia, serif', poster=6, btn=12, chip=10, card=12),
  "outpost": dict(light=False, bg="#050B16", surface="#0E1B2A", raised="#142536", selected="#18383F", text="#EAF6F7", text2="#A3BBC4",
    text3="#7B949F", primary="#8FF2C8", onPrimary="#04201A", accent="#8FF2C8", divider="#22384A", control="#5E8290", nav="#040912",
    danger="#FF9B92", star="#8FF2C8", band="#050B16", glyph="#8FF2C8",
    body='"Sora"', display='"Michroma", "Sora", sans-serif', poster=2, btn=3, chip=3, card=4),
  "lagoon": dict(light=False, bg="#0C6379", surface="#0B4E66", raised="#0D5A73", selected="#12708A", text="#F2FCF8", text2="#BFE0E2",
    text3="#93BFC6", primary="#FFE27A", onPrimary="#07303F", accent="#FFE27A", divider="#2C7F92", control="#7DBAC4", nav="#03172B",
    danger="#FFB0A2", star="#FFE27A", band="#0C6379", glyph="#FFE27A",
    body='"Nunito Sans"', display='"Bagel Fat One", "Nunito Sans", sans-serif', poster=16, btn=26, chip=20, card=22),
  "glasshouse": dict(light=False, bg="#0E0F12", surface="#1B1D22", raised="#25282E", selected="#33373F", text="#F7F8FA", text2="#B4B8C0",
    text3="#8A8F99", primary="#F7F8FA", onPrimary="#111317", accent="#F7F8FA", divider="#33363D", control="#6D727C", nav="#1B1D22",
    danger="#FF8F86", star="#FFD479", band="#0E0F12", glyph="#F7F8FA",
    body='"Inter"', display='"Inter", system-ui, sans-serif', poster=12, btn=26, chip=18, card=22),
  "reference": dict(light=False, bg="#0B0C0D", surface="#141618", raised="#1C1F21", selected="#24282A", text="#EFECE4", text2="#A5A39C",
    text3="#7C7A74", primary="#EFECE4", onPrimary="#0B0C0D", accent="#FF7A45", divider="#2A2D2F", control="#5C5E5E", nav="#0B0C0D",
    danger="#FF6B6B", star="#FF7A45", band="#0B0C0D", glyph="#FF7A45",
    body='"Geist"', display='"Geist", system-ui, sans-serif', poster=2, btn=2, chip=2, card=2),
  "nightcap": dict(light=False, bg="#170A10", surface="#27131C", raised="#331A25", selected="#46222F", text="#FBEFEC", text2="#CBA9AC",
    text3="#A08086", primary="#F3BBA9", onPrimary="#2A0F17", accent="#F3BBA9", divider="#40232E", control="#8C6069", nav="#1D0D14",
    danger="#FF9387", star="#F3BBA9", band="#170A10", glyph="#F3BBA9",
    body='"Plus Jakarta Sans"', display='"Plus Jakarta Sans", system-ui, sans-serif', poster=10, btn=26, chip=20, card=24),
  "storyboard": dict(light=True, bg="#E9E8E1", surface="#DEDDD5", raised="#F5F4EE", selected="#D3DCE8", text="#2B2D33", text2="#5B5E68",
    text3="#7C7F88", primary="#2B2D33", onPrimary="#F5F4EE", accent="#1F5FA8", divider="#C4C4BC", control="#6B6E78", nav="#E9E8E1",
    danger="#B3261E", star="#C0392B", band="#2B2D33", glyph="#F5F4EE",
    body='"Karla"', display='"Architects Daughter", "Comic Sans MS", cursive', poster=2, btn=4, chip=4, card=4),
}
# Dark tones for the light looks Jack wanted at night. Extrapolated from each identity (the handoff boards are light only):
# Colorfield = black page and charcoal cards, dark teal only on the banner strip and tab pill, bright teal fill, warm coral (Jack, Dec 18).
DARKS = {
  # Video Club "Back Room": black page, charcoal cards, bottle green only on selected, parchment buttons, brick links (Jack, Dec 17; black Dec 18)
  "videoclub": dict(light=False, bg="#000000", surface="#141513", raised="#1C1E1B", selected="#1C2C24", text="#F2E7D0", text2="#B5AD96",
    text3="#8C8670", primary="#F2E7D0", onPrimary="#13201A", accent="#E8806B", divider="#252723", control="#7E8A7C", nav="#000000",
    danger="#FF8F86", star="#E8806B", band="#000000", glyph="#E8806B"),
  "colorfield": dict(light=False, bg="#000000", surface="#121615", raised="#1A1F1E", selected="#183331", text="#EEF3EF", text2="#A6BBB6",
    text3="#849994", primary="#3DB6A2", onPrimary="#06201C", accent="#F28C70", divider="#222A28", control="#6F8E87", nav="#000000",
    danger="#FF8F86", star="#F28C70", band="#000000", glyph="#F28C70"),
  "matinee": dict(light=False, bg="#170C20", surface="#28172F", raised="#33203A", selected="#4A2540", text="#FBE3D8", text2="#C9A5AE",
    text3="#A08090", primary="#E2414B", onPrimary="#FFFFFF", accent="#FF9C8C", divider="#432A4A", control="#8D6A80", nav="#1D1027",
    danger="#FF8F86", star="#FF9C8C", band="#170C20", glyph="#FF9C8C"),
  "storyboard": dict(light=False, bg="#0F3266", surface="#1A4079", raised="#1E4785", selected="#2A5798", text="#F0F6FF", text2="#B3CBEB",
    text3="#8FAFD8", primary="#F0F6FF", onPrimary="#0F3266", accent="#FFD166", divider="#3A66A3", control="#8FB4E3", nav="#0C2A58",
    danger="#FFB0A6", star="#FFD166", band="#0F3266", glyph="#FFD166"),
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
       "   Three looks from the Dec 2026 design handoff: Video Club, Soft Focus, Colorfield (Editorial and Gallery: archive/looks/).",
       "   The Home banner stays full-bleed in all of them (Jack's call); everything under it follows the handoff boards. */"]
for f in ["manrope/latin-400", "manrope/latin-500", "manrope/latin-600", "manrope/latin-700", "manrope/latin-800",
          "fraunces/latin-600", "fraunces/latin-700",
          "dm-sans/latin-400", "dm-sans/latin-500", "dm-sans/latin-600", "dm-sans/latin-700", "jost/latin-500", "jost/latin-600", "jost/latin-700",
          "barlow/latin-400", "barlow/latin-500", "barlow/latin-600", "barlow/latin-700", "barlow-condensed/latin-600", "barlow-condensed/latin-700", "barlow-condensed/latin-800",
          "shrikhand/latin-400", "outfit/latin-400", "outfit/latin-500", "outfit/latin-600", "outfit/latin-700", "architects-daughter/latin-400", "karla/latin-400", "karla/latin-500", "karla/latin-600", "karla/latin-700",
          "caprasimo/latin-400", "michroma/latin-400", "bagel-fat-one/latin-400", "instrument-sans/latin-400", "instrument-sans/latin-500", "instrument-sans/latin-600", "instrument-sans/latin-700",
          "sora/latin-400", "sora/latin-500", "sora/latin-600", "nunito-sans/latin-400", "nunito-sans/latin-600", "nunito-sans/latin-700", "inter/latin-400", "inter/latin-500", "inter/latin-600", "inter/latin-700",
          "geist/latin-300", "geist/latin-400", "geist/latin-500", "geist/latin-600", "plus-jakarta-sans/latin-400", "plus-jakarta-sans/latin-500", "plus-jakarta-sans/latin-600", "plus-jakarta-sans/latin-700"]:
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
  --raised: {t["raised"]}; --switch-off: {t["divider"] if t["light"] else t["control"]};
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
out.append(sel(ALL, ".hero-top .brand, .intro .brand") + " { display: inline-flex; align-items: center; gap: 9px; font-size: 26px; color: #fff; }")
out.append(sel(ALL, ".hero-top .brand em, .intro .brand em") + " { font-style: normal; }")
out.append(sel(ALL, ".hero-top .brand::before, .intro .brand::before") + f''' {{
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
out.append(sel(LIGHT, ".list-bar .back", light_only=True) + " { color: var(--label); background: var(--surface); }")   # no picture behind it: paper, not dark glass
out.append(sel(LIGHT, ".hero .caps-badge.solid", light_only=True) + " { background: #fff; color: #111; }")
out.append(sel(["videoclub"], ".pick-info", light_only=True) + " { margin-top: 6px; }")
# Tall black logos (Pulp Fiction) reach up into the dark part of the backdrop and get lost: on a light page the fade to the page color starts higher.
out.append(sel(LIGHT, ".film-hero::after", light_only=True) + " { height: 210px; }")
out.append(sel(LIGHT, ".film-title span", light_only=True) + " { text-shadow: none; }")
out.append(sel(LIGHT, ".film-page", light_only=True) + " { box-shadow: -10px 0 30px rgba(40, 35, 25, 0.18); }")
out.append(sel(LIGHT, ".toast", light_only=True) + " { box-shadow: 0 8px 24px rgba(40, 35, 25, 0.16); }")
out.append(sel(LIGHT, ".badge", light_only=True) + " { color: var(--label); }")
out.append(sel(LIGHT, ".seg button.on", light_only=True) + " { box-shadow: inset 0 0 0 1px var(--control), 0 1px 2px rgba(0, 0, 0, 0.06); }")

out.append("\n/* ---------- dark looks ---------- */")
out.append(sel(DARK, ".hero::after", plus_dark=True) + " { height: 190px; background: linear-gradient(to bottom, rgba(var(--bg-rgb), 0), rgba(var(--bg-rgb), 0.92)); }")

# Looks where Pick another is the dominant action (spec: prefer it unless the product prioritises Details; boards 4-6 show it)
SWAP = ["softfocus", "colorfield", "videoclub", "matinee", "drivein", "badlands", "outpost", "lagoon", "glasshouse", "reference", "nightcap", "storyboard"]
out.append(sel(SWAP, ".btn-row:has(> .btn-another) .btn-another") + " { order: -1; flex: 1.7; background: var(--primary); color: var(--on-primary); border: 0; }")
out.append(sel(SWAP, ".btn-row:has(> .btn-another) .btn-primary") + " { background: var(--surface); color: var(--label); border: 1px solid var(--control); }")  # Details is outlined in every look (Jack, Dec 20)
# Red-family link accents (Video Club brick, Colorfield coral) sit too close to danger red:
# when a link is paired with a destructive button, the safe one takes the theme's ink/primary and the destructive one gets weight.
REDLINK = ["videoclub", "colorfield"]
out.append(sel(REDLINK, '.link:has(+ button[style*="--danger"])') + " { color: var(--primary); }")
out.append(sel(REDLINK, 'button[style*="--danger"], .danger') + " { font-weight: 600; }")

out.append(r'''
/* ---------- Video Club: Fraunces / DM Sans, parchment, bottle green, brick red ---------- */
/* A tape-box stripe closes the banner; Home's posters stand on a store shelf, with their names on its lip */
html[data-look="videoclub"] { --ledge: #253C30; --ledge-ink: #F5EAD4; --tile-shadow: 0 0 0 1px rgba(37, 60, 48, 0.35), 0 4px 10px rgba(70, 50, 20, 0.16); }
html[data-look="videoclub"][data-tone="dark"] { --ledge: #1C2C24; --ledge-ink: #F2E7D0; --tile-shadow: 0 0 0 1px rgba(255, 255, 255, 0.12), 0 6px 14px rgba(0, 0, 0, 0.4); }
html[data-look="videoclub"] .hero { border-bottom: 9px solid; border-image: linear-gradient(to top, #2F5A45 3px, #D9983A 3px 6px, #A53E32 6px) 0 0 9 / 0 0 9px; }
html[data-look="videoclub"] .shelf > .shelf-row { background: linear-gradient(var(--ledge), var(--ledge)) -20px 100% / calc(100% + 40px) 44px no-repeat content-box border-box; }
html[data-look="videoclub"] .shelf > .shelf-row .shelf-item { gap: 0; }
html[data-look="videoclub"] .shelf > .shelf-row .shelf-item > span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; height: 30px; margin: 7px 0; line-height: 15px; white-space: normal; text-wrap: pretty; font-weight: 600; color: var(--ledge-ink); }
html[data-look="videoclub"] .shelf > .shelf-row .poster { border-radius: 4px 4px 1px 1px; --tile-shadow: 0 0 0 1px rgba(37, 60, 48, 0.3), 3px 0 6px rgba(0, 0, 0, 0.2); }
html[data-look="videoclub"] :is(.hero-top, .intro) .brand { font-family: "Fraunces", Georgia, serif; font-weight: 700; font-size: 29px; letter-spacing: -0.4px; text-transform: lowercase; }
html[data-look="videoclub"] .hero-title span { font-weight: 700; font-size: 46px; letter-spacing: -0.8px; line-height: 1; }
html[data-look="videoclub"] .film-title span { font-weight: 700; letter-spacing: -0.4px; }
html[data-look="videoclub"] .page-head h1 { font-weight: 700; letter-spacing: -0.4px; }
html[data-look="videoclub"] .shelf-head h2 { font-family: "Fraunces", Georgia, serif; font-weight: 700; font-size: 22px; color: var(--primary); }
html[data-look="videoclub"] .sheet-bar h2 { font-family: "Fraunces", Georgia, serif; font-weight: 600; font-size: 19px; }
html[data-look="videoclub"] .tab.on { color: var(--accent-text); }
html[data-look="videoclub"] .tab.on svg { background: rgba(165, 62, 50, 0.12); border-radius: 14px; padding: 4px 14px; margin: -4px 0 -1px; box-sizing: content-box; }
html[data-look="videoclub"][data-tone="dark"] .shelf-head h2 { color: var(--label); }
html[data-look="videoclub"][data-tone="dark"] .tab.on svg { background: rgba(232, 128, 107, 0.16); }

/* ---------- Soft Focus: Manrope, deep indigo, lavender ---------- */
html[data-look="softfocus"] .hero { border-radius: 0 0 16px 16px; }
html[data-look="softfocus"] :is(.hero-top, .intro) .brand { font-weight: 700; letter-spacing: -0.6px; font-size: 28px; }
html[data-look="softfocus"] .hero-title span { font-size: 46px; font-weight: 700; letter-spacing: -1.4px; line-height: 0.98; }
html[data-look="softfocus"] .film-title span { font-weight: 700; letter-spacing: -0.8px; }
html[data-look="softfocus"] .page-head h1 { font-weight: 700; letter-spacing: -0.8px; }
html[data-look="softfocus"] .shelf-head h2 { font-size: 21px; font-weight: 600; letter-spacing: -0.4px; }
html[data-look="softfocus"] .shelf.lead h2 { letter-spacing: -0.6px; }
html[data-look="softfocus"] .btn { height: 52px; }
html[data-look="softfocus"] .btn-row:has(> .btn-another) .btn-primary { background: transparent; } /* outlined like the pills (Jack, Dec 20) */
html[data-look="softfocus"] .deal-head { border-top: 0; margin-top: 12px; padding-top: 4px; }
html[data-look="softfocus"] .tab.on { color: var(--primary); }
html[data-look="softfocus"] .tab.on svg { background: rgba(196, 181, 253, 0.16); border-radius: 14px; padding: 4px 14px; margin: -4px 0 -1px; box-sizing: content-box; }

/* ---------- Colorfield: Jost / DM Sans, oat (Jack, Dec 22: warm white glared), teal, brick-coral ---------- */
html[data-look="colorfield"] :is(.hero-top, .intro) .brand { font-family: "Jost", system-ui, sans-serif; font-weight: 600; font-size: 29px; letter-spacing: -0.3px; }
html[data-look="colorfield"] .hero::after { height: 150px; background: linear-gradient(to bottom, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.7)); }
html[data-look="colorfield"] .hero-title span { font-size: 42px; font-weight: 600; letter-spacing: -0.6px; line-height: 1; }
html[data-look="colorfield"] .film-title span { font-weight: 600; letter-spacing: -0.4px; }
html[data-look="colorfield"] .page-head h1 { font-weight: 600; letter-spacing: -0.4px; }
html[data-look="colorfield"] .pick-info { background: var(--selected); margin: -6px -20px 4px; padding: 14px 20px 16px; border-radius: 0 0 16px 16px; transition: background-color 0.3s; }
html[data-look="colorfield"] .pick-why { color: var(--label); font-weight: 500; }
html[data-look="colorfield"] .pick-info.colored { background: hsl(var(--film-color) 25%); }
html[data-look="colorfield"] .colored :is(.pick-meta, .strip span) { color: rgba(255, 255, 255, 0.82); }
html[data-look="colorfield"] .pick-info .strip > div { padding-block: 2px; }
html[data-look="colorfield"] .colored .strip > div { border-color: rgba(255, 255, 255, 0.24); }
html[data-look="colorfield"] .colored :is(.pick-why, .strip b) { color: #fff; }
html[data-look="colorfield"] .shelf-head h2 { font-size: 23px; font-weight: 600; }
html[data-look="colorfield"] .btn { height: 50px; }
html[data-look="colorfield"] .deal-head { border-top: 0; margin-top: 20px; padding-top: 4px; }
html[data-look="colorfield"] .tab.on { color: var(--primary); }
html[data-look="colorfield"] .tab.on svg { background: var(--selected); border-radius: 14px; padding: 4px 14px; margin: -4px 0 -1px; box-sizing: content-box; }
''')
out.append(Path(__file__).resolve().parent.joinpath("mock-looks.css").read_text())
Path(__file__).resolve().parent.parent.joinpath("src/theme/looks.css").write_text("\n".join(out) + "\n")
print("wrote src/theme/looks.css")
