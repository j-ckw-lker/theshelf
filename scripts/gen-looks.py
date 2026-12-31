#!/usr/bin/env python3
"""Generates src/theme/looks.css: every look but Now Playing. Video Club, Soft Focus and Colorfield come from the Dec 2026 design handoff
(The_Shelf_Claude_Design_Specs); Outpost, Drive-In, Glasshouse, Reference and Nightcap were designed here on Dec 24.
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
  # Added Dec 24 2026 (Jack), dark only
  "outpost": dict(light=False, bg="#050B16", surface="#0E1B2A", raised="#142536", selected="#18383F", text="#EAF6F7", text2="#A3BBC4",
    text3="#7B949F", primary="#8FF2C8", onPrimary="#04201A", accent="#8FF2C8", divider="#22384A", control="#5E8290", nav="#040912",
    danger="#FF9B92", star="#8FF2C8", band="#050B16", glyph="#8FF2C8",
    body='"Sora"', display='"Michroma", "Sora", sans-serif', poster=2, btn=3, chip=3, card=4),
  "drivein": dict(light=False, bg="#0E0D19", surface="#1D172A", raised="#2A2137", selected="#3A2C40", text="#F8F1EE", text2="#C3B6BF",
    text3="#93858F", primary="#F0B878", onPrimary="#1E1420", accent="#F0B878", divider="#382D43", control="#7E6E80", nav="#0C0B15",
    danger="#FF9B92", star="#F0B878", band="#0E0D19", glyph="#F0B878",
    body='"Outfit"', display='"Young Serif", Georgia, serif', poster=8, btn=25, chip=20, card=18),
  "glasshouse": dict(light=False, bg="#0E0F12", surface="#1B1D22", raised="#25282E", selected="#33373F", text="#F7F8FA", text2="#B4B8C0",
    text3="#8A8F99", primary="#F7F8FA", onPrimary="#111317", accent="#F7F8FA", divider="#33363D", control="#6D727C", nav="#1B1D22",
    danger="#FF8F86", star="#FFD479", band="#0E0F12", glyph="#F7F8FA",
    body='"Inter"', display='"Inter", system-ui, sans-serif', poster=9, btn=26, chip=18, card=22),
  "reference": dict(light=False, bg="#0B0C0D", surface="#141618", raised="#1C1F21", selected="#24282A", text="#EFECE4", text2="#A5A39C",
    text3="#7C7A74", primary="#EFECE4", onPrimary="#0B0C0D", accent="#FF7A45", divider="#2F3234", control="#5C5E5E", nav="#0B0C0D",
    danger="#FF6B6B", star="#FF7A45", band="#0B0C0D", glyph="#FF7A45",
    body='"Geist"', display='"Geist", system-ui, sans-serif', poster=0, btn=2, chip=2, card=2),
  "nightcap": dict(light=False, bg="#170A10", surface="#27131C", raised="#331A25", selected="#46222F", text="#FBEFEC", text2="#CBA9AC",
    text3="#A08086", primary="#F3BBA9", onPrimary="#2A0F17", accent="#F3BBA9", divider="#40232E", control="#8C6069", nav="#1D0D14",
    danger="#FF9387", star="#F3BBA9", band="#170A10", glyph="#F3BBA9",
    body='"Plus Jakarta Sans"', display='"Plus Jakarta Sans", system-ui, sans-serif', poster=9, btn=26, chip=20, card=24),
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
}
ALL = list(LOOKS)
LIGHT = [k for k, v in LOOKS.items() if v["light"]]
DARK = [k for k, v in LOOKS.items() if not v["light"]]

def sel(keys, tail, light_only=False, plus_dark=False):
    """html:is([data-look=a], [data-look=b]) <tail>, for each comma part of tail.
    light_only: skip the dark tone of toned looks. plus_dark: also match the dark tone of the toned looks.
    A key "look+switch" is the look with one of its switches on (Theme > Adjust). It weighs no more than the look alone, so what comes later wins."""
    parts = [(lambda look, _, sw: f'[data-look="{look}"]' + (f':where([data-extras~="{sw}"])' if sw else ""))(*k.partition("+")) for k in keys] + ([f'[data-look="{k}"][data-tone="dark"]' for k in DARKS] if plus_dark else [])
    pre = "html:is(" + ", ".join(parts) + ")" + (':not([data-tone="dark"])' if light_only else "")
    return ",\n".join(f"{pre} {t.strip()}" for t in tail.split(","))

out = ["/* GENERATED by scripts/gen-looks.py — edit the script, not this file.",
       "   Video Club, Soft Focus and Colorfield from the Dec 2026 design handoff (Editorial and Gallery: archive/looks/), then Dec 24's five.",
       "   The Home banner stays full-bleed in all of them (Jack's call); everything under it follows the handoff boards. */"]
for f in ["manrope/latin-400", "manrope/latin-500", "manrope/latin-600", "manrope/latin-700", "manrope/latin-800",
          "fraunces/latin-600", "fraunces/latin-700",
          "dm-sans/latin-400", "dm-sans/latin-500", "dm-sans/latin-600", "dm-sans/latin-700", "jost/latin-500", "jost/latin-600", "jost/latin-700",
          "michroma/latin-400", "sora/latin-400", "sora/latin-500", "sora/latin-600", "young-serif/latin-400", "outfit/latin-400", "outfit/latin-500", "outfit/latin-600",
          "inter/latin-400", "inter/latin-500", "inter/latin-600", "inter/latin-700", "geist/latin-400", "geist/latin-500", "geist/latin-600",
          "plus-jakarta-sans/latin-400", "plus-jakarta-sans/latin-500", "plus-jakarta-sans/latin-600", "plus-jakarta-sans/latin-700",
          "playfair-display/latin-600", "playfair-display/latin-600-italic"]:
    out.append(f'@import "@fontsource/{f}.css";')

out.append("\n/* ---------- tokens ---------- */")
def tokens(selector, t):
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
for k, t in LOOKS.items(): tokens(f'html[data-look="{k}"]', t)
for k, t in DARKS.items(): tokens(f'html[data-look="{k}"][data-tone="dark"]', {**LOOKS[k], **t})

out.append("\n/* ---------- shared components (all three) ---------- */")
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
out.append(sel(ALL, ".btn-primary:active") + " { filter: brightness(0.92); }")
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
SWAP = ["softfocus", "colorfield", "videoclub", "outpost", "drivein", "glasshouse", "reference", "nightcap"]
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
# ---------- Dec 24's five ----------
# Headline type: weight, then (size, letter-spacing) for the brand, Home's title, a page title, a shelf's name and the first shelf's name.
# long: Home's size for a long film name. film: letter-spacing of the film page's title (its size, where the face runs wide or fat).
TYPE = {
  "outpost":    dict(weight=400, brand=(17, 1.6), hero=(27, 0.4), page=(23, 1.4), shelf=(14.5, 1), lead=(19, 1), long=19, film=0.3, film_size=19),
  "drivein":    dict(weight=400, brand=(23.5, -0.4), hero=(39, -0.8), page=(32, -0.5), shelf=(20, -0.3), lead=(25, -0.4), long=30, film=-0.4, film_size=25),
  "glasshouse": dict(weight=700, brand=(25, -0.9), hero=(44, -1.8), page=(34, -1.2), shelf=(21, -0.6), lead=(26, -0.9), long=34, film=-0.9),
  "reference":  dict(weight=400, brand=(21, -0.5), hero=(42, -1.9), page=(34, -1.4), shelf=(20, -0.5), lead=(26, -1), long=34, film=-0.9),
  "nightcap":   dict(weight=700, brand=(26, -0.9), hero=(43, -1.6), page=(34, -1.1), shelf=(20, -0.5), lead=(26, -0.9), long=34, film=-0.8),
  "glasshouse+serif": dict(weight=600, brand=(26, -0.2), hero=(42, -0.6), page=(34, -0.4), shelf=(21, -0.2), lead=(26, -0.4), long=32, film=-0.3),
}
NEW = [k for k in TYPE if "+" not in k]
out.append("\n/* ---------- Dec 24's five: headline type ---------- */")
for k, t in TYPE.items():
    size = lambda part: f"font-size: {t[part][0]}px; letter-spacing: {t[part][1]}px;"
    out.append(sel([k], ".hero-top .brand, .intro .brand, .hero-title span, .film-title span, .page-head h1, .shelf-head h2, .film-h2, .dir-name strong, .list-title h1, .you-who h1") + f" {{ font-weight: {t['weight']}; }}")
    out.append(sel([k], "") .rstrip() + f" {{ --long-title: {t['long']}px; }}")
    out.append(sel([k], ".hero-top .brand, .intro .brand") + f" {{ {size('brand')} }}")
    out.append(sel([k], ".hero-title span") + f" {{ {size('hero')} line-height: 1; }}")
    out.append(sel([k], ".film-title span") + f" {{ letter-spacing: {t['film']}px;{' font-size: %spx;' % t['film_size'] if 'film_size' in t else ''} }}")
    out.append(sel([k], ".page-head h1") + f" {{ {size('page')} }}")
    out.append(sel([k], ".shelf-head h2") + f" {{ {size('shelf')} }}")
    out.append(sel([k], ".shelf.lead .shelf-head h2") + f" {{ {size('lead')} }}")

# --pane: the see-through panel these looks lay over their backgrounds (Reference, a flat page, has none)
PANED = ["outpost", "drivein", "glasshouse", "nightcap"]
out.append("\n/* ---------- Dec 24's five: shared shapes ---------- */")
out.append(sel(NEW, ".deal-head") + " { border-top: 0; }")
out.append(sel(PANED, ".dl, .you-group") + " { background: var(--pane); border: 0; border-radius: var(--r-card); }")
out.append(sel(PANED, ".dl") + " { padding: 4px 16px; }")
out.append(sel(PANED, ".dl > div:last-child") + " { border-bottom: 0; }")
out.append(sel(PANED, ".deck-shelf, .chip:not(.on)") + " { background: var(--pane); }")
# Pages painted with a sky that stands still while they scroll; the banners melt into it. Drawn at a tenth of the size:
# Safari's engine redraws it on every frame of a scroll, and at full size that made Outpost's Library half again as slow
SKY = ["outpost", "drivein"]
out.append(sel(SKY, "body, #root, .hero, .hero-bg, .film-hero") + " { background: none; }")
out.append(sel(SKY, "body::before") + ' { content: ""; position: fixed; z-index: -1; top: 0; left: 0; width: 10%; height: calc((100% - var(--tabbar)) / 10); transform: scale(10); transform-origin: 0 0; will-change: transform; background: var(--sky); }')
out.append(sel(SKY, ".film-page") + " { background: var(--sky); }")
MELT = SKY + ["nightcap"]
out.append(sel(MELT, ".hero, .hero-bg, .film-hero") + " { background: none; }")
out.append(sel(MELT, ".hero::after, .film-hero::after") + " { display: none; }")
out.append(sel(MELT, ".hero-bg, .film-hero") + " { -webkit-mask-image: linear-gradient(#000 45%, transparent 96%); mask-image: linear-gradient(#000 45%, transparent 96%); }")
# Every shelf on Home in a bubble of its own
BUBBLED = ["nightcap", "glasshouse+bubbles"]
out.append(sel(BUBBLED, ".shelf:not(.deck-shelf)") + " { margin: 14px 12px 0; padding: 18px 0 14px; border-radius: 26px; overflow: hidden; background: var(--pane); }")
out.append(sel(BUBBLED, ".shelf:not(.deck-shelf) .shelf-head") + " { padding-inline: 18px; }")
out.append(sel(BUBBLED, ".shelf:not(.deck-shelf) .shelf-row") + " { padding: 20px 18px; margin-block: -18px -14px; scroll-padding-inline: 18px; }   /* room for the tile shadows, and the Glow setting's */")
# Faces with one weight: never let the browser fake a bold, and set a review's quote in the text face
out.append(sel(SKY, "").rstrip() + " { font-synthesis-weight: none; }")
out.append(sel(SKY, ".lead-text") + " { font-family: var(--font); }")

out.append(r'''
/* ---------- Outpost: polar night. An aurora over every page; tonight's controls on a slab of ice ---------- */
html[data-look="outpost"] { --pane: rgba(150, 214, 224, 0.09); --surface: rgba(150, 214, 224, 0.09); --fill: rgba(150, 214, 224, 0.1);
  --rule: rgba(178, 226, 232, 0.2); --tile-shadow: 0 0 0 1px rgba(178, 236, 232, 0.2), 0 0 22px rgba(var(--accent-rgb), 0.1);
  --aurora-1: 62, 224, 164; --aurora-2: 48, 196, 176; --aurora-3: 118, 96, 214;   /* an accent brings its own (gen-accents.py) */
  --sky: radial-gradient(ellipse 46% 30% at 12% 30%, rgba(var(--aurora-1), 0.42), transparent), radial-gradient(ellipse 60% 22% at 58% 22%, rgba(var(--aurora-2), 0.36), transparent),
    radial-gradient(ellipse 34% 34% at 96% 38%, rgba(var(--aurora-3), 0.4), transparent), radial-gradient(ellipse 90% 26% at 50% 104%, rgba(126, 178, 200, 0.34), transparent), linear-gradient(#050B16, #08182A 45%, #0D2438); }
html[data-look="outpost"] :is(.brand, .hero-title span, .film-title span, .page-head h1, .shelf-head h2, .film-h2, .dir-name strong, .list-title h1) { text-transform: uppercase; }
html[data-look="outpost"] :is(.film-h2, .dir-name strong, .list-title h1) { font-size: 15px; line-height: 1.35; letter-spacing: 0.8px; }
html[data-look="outpost"] :is(.hero-title span, .film-title span) { line-height: 1.2; }
html[data-look="outpost"] .shelf-head h2 { line-height: 1.35; }
html[data-look="outpost"] :is(body, .btn, .chip, .seg button) { letter-spacing: -0.3px; }
html[data-look="outpost"] .hero:not(.you-hero) + div { margin: 6px 14px 0; padding: 16px !important; background: linear-gradient(160deg, rgba(190, 240, 240, 0.2), rgba(120, 190, 210, 0.07) 60%);
  box-shadow: inset 0 0 0 1px rgba(196, 240, 240, 0.24), inset 0 1px 0 rgba(235, 255, 255, 0.5); clip-path: polygon(0 0, calc(100% - 20px) 0, 100% 20px, 100% 100%, 20px 100%, 0 calc(100% - 20px)); }
html[data-look="outpost"] .hero:not(.you-hero) + div .fmt-pills { margin-inline: -16px; padding-inline: 16px; }
html[data-look="outpost"] .btn-row:has(> .btn-another) .btn-another { background: linear-gradient(rgba(255, 255, 255, 0.32), transparent 60%, rgba(0, 40, 40, 0.1)), var(--primary); }
html[data-look="outpost"] .tabbar { border-top-color: rgba(var(--accent-rgb), 0.35); }
html[data-look="outpost"] .tab.on { color: var(--primary); }

/* ---------- Drive-In: the last of the dusk, dark enough to read by ---------- */
html[data-look="drivein"] { --pane: rgba(255, 236, 226, 0.07); --surface: var(--pane); --fill: var(--pane); --control: rgba(255, 232, 220, 0.24);
  --label-2: rgba(250, 240, 236, 0.74); --label-3: rgba(250, 240, 236, 0.56); --rule: rgba(255, 232, 220, 0.13);
  --tile-shadow: 0 0 0 1px rgba(255, 232, 220, 0.08), 0 10px 22px rgba(6, 3, 14, 0.45);
  --sky: linear-gradient(#0E0D19, #151228 36%, #211731 62%, #33203A 84%, #472A38); }
/* Share cards: figures that stand on the line (gen-lining-figures.py) */
@font-face { font-family: "Young Serif Lining"; src: url("./fonts/young-serif-lining.woff2") format("woff2"); font-weight: 400; unicode-range: U+30-39; }
html[data-look="drivein"] { --card-display: "Young Serif Lining", "Young Serif", Georgia, serif; }
html[data-look="drivein"] .hero:not(.you-hero) { height: calc(var(--top) + 390px); margin-bottom: -76px; }
html[data-look="drivein"] .hero:not(.you-hero) .hero-bg { -webkit-mask-image: linear-gradient(#000 46%, transparent 86%); mask-image: linear-gradient(#000 46%, transparent 86%); }
html[data-look="drivein"] .hero:not(.you-hero) .hero-bottom { bottom: 84px; }
html[data-look="drivein"] .hero:not(.you-hero) + div { position: relative; z-index: 2; }
html[data-look="drivein"] .btn { height: 52px; font-size: 16px; }
html[data-look="drivein"] .wall { gap: 9px; padding: 0 14px; }
html[data-look="drivein"] .wrap-hero b { font-variant-numeric: normal; }   /* tabular figures leave gaps in this face */
html[data-look="drivein"] .tabbar { border-top-color: rgba(var(--accent-rgb), 0.28); }
html[data-look="drivein"] .tab.on { color: var(--primary); }

/* Colorfield and Video Club, dark: pale posters held back on the black page. Their solid chip outlines vanish on a tinted page, so there they're see-through */
html:is([data-look="colorfield"], [data-look="videoclub"])[data-tone="dark"] .film-wash.live.strong { --least: 0.55; --most: 1; }
html:is([data-look="colorfield"], [data-look="videoclub"])[data-tone="dark"] .film-wash.live.light { --least: 0.4; --most: 0.7; }
html:is([data-look="colorfield"], [data-look="videoclub"]) .page:has(~ .film-wash.live) { --control: rgba(var(--hi-rgb), 0.45); }
/* Drive-In and Nightcap have a page color worth keeping: in Cover Flow the film's light mixes with it instead of replacing it */
html[data-look="drivein"] .film-wash.live.strong, html[data-look="nightcap"] .film-wash.live.strong { --least: 0.5; --most: 0.75; }
html[data-look="drivein"] .film-wash.live.light, html[data-look="nightcap"] .film-wash.live.light { --least: 0.3; --most: 0.45; }
html[data-look="reference"] .page:has(~ .film-wash.live) { --edge: rgba(239, 236, 228, 0.24); }   /* the solid grey line vanishes on a tinted page */

/* ---------- Glasshouse: no color of its own. The film lights the page, controls are frosted glass, the tab bar floats ---------- */
html[data-look="glasshouse"] { --pane: rgba(255, 255, 255, 0.1); --surface: var(--pane); --fill: var(--pane); --control: rgba(255, 255, 255, 0.26);
  --label-2: rgba(247, 248, 250, 0.76); --label-3: rgba(247, 248, 250, 0.56); --rule: rgba(255, 255, 255, 0.14);
  --edge: inset 0 0 0 0.5px rgba(255, 255, 255, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.16); --tile-shadow: 0 10px 24px rgba(0, 0, 0, 0.36);
  --bar-gap: max(10px, calc(var(--bottom) - 8px)); --tabbar: calc(66px + var(--bar-gap)); }
html[data-look="glasshouse"] .film-wash { --rich: calc(1.9 * var(--calm)); height: 1300px; -webkit-mask-image: linear-gradient(#000 60%, transparent); mask-image: linear-gradient(#000 60%, transparent); }
html[data-look="glasshouse"] .film-wash img { height: 142px; }
html[data-look="glasshouse"] .film-wash.live { --rich: calc(1.6 * var(--calm)); }
html[data-look="glasshouse"] .film-wash.live canvas { transition: filter 0.35s; }
/* The poster's light again at the foot of a film's page: laid after the page's content and pulled up behind it, so it adds no length */
html[data-look="glasshouse"] .film-wash.film-foot { position: relative; height: 760px; margin-top: -760px; -webkit-mask-image: linear-gradient(transparent, #000 72%); mask-image: linear-gradient(transparent, #000 72%); }
html[data-look="glasshouse"] .film-wash.film-foot img { top: auto; bottom: -60px; height: 88px; transform-origin: 0 100%; filter: blur(6px) saturate(var(--rich)) brightness(0.72); }
html[data-look="glasshouse"] .film-wash.light { --least: calc(0.4 * var(--calm)); --most: calc(0.64 * var(--calm)); }
/* --calm (useFilmTint) eases loud posters back, in strength here and in color through --rich */
html[data-look="glasshouse"] .film-wash.strong { --least: calc(0.64 * var(--calm)); --most: var(--calm); }
html[data-look="glasshouse"] .film-wash.live.light { --least: calc(0.7 * var(--calm)); --most: 0; }
html[data-look="glasshouse"] .film-wash.live.strong { --least: var(--calm); --most: 0; }
html[data-look="glasshouse"] .film-wash.home.light { --least: calc(0.54 * var(--calm)); --most: calc(0.76 * var(--calm)); }
html[data-look="glasshouse"] .film-wash.home.strong { --least: calc(0.82 * var(--calm)); --most: var(--calm); }
html[data-look="glasshouse"] .film-wash.film-foot { --least: 0; }
html[data-look="glasshouse"] .hero:not(.you-hero) { height: calc(var(--top) + 392px); }
html[data-look="glasshouse"] .hero:not(.you-hero) .hero-bottom { bottom: 22px; }
html[data-look="glasshouse"] .hero:not(.you-hero) + div { position: relative; margin: 0 12px; padding: 16px !important; border-radius: 28px; background: linear-gradient(rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.05)), rgba(16, 18, 23, 0.4); box-shadow: var(--edge), 0 14px 34px rgba(0, 0, 0, 0.22); }
html[data-look="glasshouse"] .hero:not(.you-hero) + div .fmt-pills { margin-inline: -16px; padding-inline: 16px; }
html[data-look="glasshouse"] .pick-meta { font-weight: 500; color: var(--label); }
html[data-look="glasshouse"] .pick-why { color: var(--label-2); }
html[data-look="glasshouse"] .btn { height: 52px; font-size: 16px; }
html[data-look="glasshouse"] :is(.chip:not(.on), .btn-row:has(> .btn-another) .btn-primary) { border-color: transparent; box-shadow: var(--edge); }
html[data-look="glasshouse"] .chip-more { border-color: var(--control); box-shadow: none; }
html[data-look="glasshouse"] :is(.dl, .you-group) { box-shadow: var(--edge); }
html[data-look="glasshouse"] .deal-head { margin-top: 16px; padding-top: 0; }
html[data-look="glasshouse"] .shelf-head .link { color: var(--label-2); font-weight: 500; font-size: 14px; }
html[data-look="glasshouse"] .shelf-row { padding-block: 4px 26px; margin-block: -4px -26px; }
html[data-look="glasshouse"] .film-head .poster { border-radius: 14px; }
html[data-look="glasshouse"] .wall { gap: 8px; }
html[data-look="glasshouse"] .switch.on i { background: var(--on-primary); }   /* a white knob on a white switch */
/* Pages run to the bottom edge, under the bar, and leave room for it at their end */
html[data-look="glasshouse"] :is(.film-page, .nav-dim) { bottom: calc(0px - var(--drift, 0px)); }
html[data-look="glasshouse"] .film-inner { padding-bottom: calc(var(--tabbar) + 24px); }
html[data-look="glasshouse"] .tabbar { left: 50%; right: auto; bottom: var(--bar-gap); width: min(calc(100% - 56px), 420px); height: 62px; padding: 0 6px; border: 0; border-radius: 31px; transform: translate(-50%, var(--drift, 0px));
  background: rgba(36, 38, 44, 0.78); box-shadow: var(--edge), 0 12px 32px rgba(0, 0, 0, 0.45); }
html[data-look="glasshouse"] .tabbar-inner { height: 62px; align-items: center; }
html[data-look="glasshouse"] .tab { height: 50px; border-radius: 25px; }
html[data-look="glasshouse"] .tab.on { background: rgba(255, 255, 255, 0.16); font-weight: 600; }

/* Glasshouse's switches (Theme > Adjust; html[data-extras], the list is LOOK_SWITCHES in registry.js) and its bronze accent: what was Royale, a look of
   its own for a day (Dec 31). Any mix has to work. --lamp is the color of the light on the glass: white, or warm with bronze */
html[data-look="glasshouse"] { --lamp: 255, 255, 255; --edge-s: var(--edge); }
/* serif: Playfair Display, with figures that stand on the line (gen-lining-figures.py). Sizes are in TYPE */
@font-face { font-family: "Playfair Lining"; src: url("./fonts/playfair-display-lining.woff2") format("woff2"); font-weight: 600; unicode-range: U+30-39; }
html[data-look="glasshouse"]:where([data-extras~="serif"]) { --font-display: "Playfair Lining", "Playfair Display", Georgia, serif; }
html[data-look="glasshouse"]:where([data-extras~="serif"]) .pick-why { font-family: var(--font-display); font-weight: 600; font-size: 16px; }
html[data-look="glasshouse"]:where([data-extras~="serif"]) .sheet-bar h2 { font-family: var(--font-display); font-weight: 600; font-size: 19px; }
/* bubbles: Home's shelves (BUBBLED above) and On deck on You */
html[data-look="glasshouse"]:where([data-extras~="bubbles"]) .shelf:not(.deck-shelf) { box-shadow: var(--edge); }
html[data-look="glasshouse"]:where([data-extras~="bubbles"]) .deck-shelf { margin-inline: 0; border: 0; border-radius: 26px; overflow: hidden; box-shadow: var(--edge); }
/* centered: tonight's film like a title card. Phone only: a laptop lines everything up on the left */
@media (max-width: 999.98px) {
  html[data-look="glasshouse"]:where([data-extras~="centered"]) .hero:not(.you-hero) { height: calc(var(--top) + 410px); }
  html[data-look="glasshouse"]:where([data-extras~="centered"]) .hero:not(.you-hero) .hero-bottom { align-items: center; bottom: 20px; }
  html[data-look="glasshouse"]:where([data-extras~="centered"]) .hero:not(.you-hero) .hero-title { align-self: center; max-width: 100%; text-align: center; }
  html[data-look="glasshouse"]:where([data-extras~="centered"]) .hero:not(.you-hero) .hero-title img { margin-inline: auto; }
  html[data-look="glasshouse"]:where([data-extras~="centered"]) .hero-stars { position: static; letter-spacing: 2px; }
  html[data-look="glasshouse"]:where([data-extras~="centered"]) .hero:not(.you-hero) + div { padding-block: 20px 18px !important; }
  html[data-look="glasshouse"]:where([data-extras~="centered"]) .hero:not(.you-hero) + div .fmt-pills { justify-content: safe center; }
  html[data-look="glasshouse"]:where([data-extras~="centered"]) .hero:not(.you-hero) + div .pick-info { text-align: center; }
  html[data-look="glasshouse"]:where([data-extras~="centered"]) .pick-meta { justify-content: center; }
}
/* black: the page, and Cover Flow like a house with the lights down, where the poster's light pools behind it and the edges stay black */
html[data-look="glasshouse"]:where([data-extras~="black"]) { --bg: #000; --bg-rgb: 0, 0, 0; --band: #000; --bar-bg: #0C0C0D; }
html[data-look="glasshouse"]:where([data-extras~="black"]) .film-wash.live { --rich: calc(1.5 * var(--calm)); }
html[data-look="glasshouse"]:where([data-extras~="black"]) .film-wash.live::after { content: ""; position: absolute; inset: 0; background: radial-gradient(ellipse 100% 58% at 50% 50%, transparent 25%, #000); }   /* laid over, not a mask: the canvas under it changes on every frame */
html[data-look="glasshouse"]:where([data-extras~="black"]) .film-wash.live.light { --least: 0.4; --most: 0.7; }
html[data-look="glasshouse"]:where([data-extras~="black"]) .film-wash.live.strong { --least: 0.55; --most: 1; }
/* Pale pictures are held further back where bronze type or a bubble's lighter pane needs a darker page, and on a black one. Only those: --rise takes the
   floor from its lowest at a pale picture (--dim 0.5 or less) back to the look's own by --dim 0.68, so every other film glows as it does with the switches off */
html[data-look="glasshouse"]:where([data-accent="bronze"], [data-extras~="black"], [data-extras~="bubbles"]) .film-wash:not(.live) { --rise: clamp(0, (var(--dim) - 0.5) * 5.6, 1); }
html[data-look="glasshouse"]:where([data-accent="bronze"], [data-extras~="black"], [data-extras~="bubbles"]) .film-wash:not(.live, .film-foot).light { --least: calc((0.26 + 0.14 * var(--rise)) * var(--calm)); }
html[data-look="glasshouse"]:where([data-accent="bronze"], [data-extras~="black"], [data-extras~="bubbles"]) .film-wash:not(.live, .film-foot).strong { --least: calc((0.4 + 0.24 * var(--rise)) * var(--calm)); }
html[data-look="glasshouse"]:where([data-accent="bronze"], [data-extras~="black"], [data-extras~="bubbles"]) .film-wash.home.light.light { --least: calc((0.28 + 0.26 * var(--rise)) * var(--calm)); }
html[data-look="glasshouse"]:where([data-accent="bronze"], [data-extras~="black"], [data-extras~="bubbles"]) .film-wash.home.strong.strong { --least: calc((0.37 + 0.45 * var(--rise)) * var(--calm)); }
/* bronze (gen-accents.py has its colors): maroon velvet for what's pressed or picked, too dark to read as type. The top of the banner is darker, or the
   brand mark drowns in a pale one */
html[data-look="glasshouse"]:where([data-accent="bronze"]) .hero::before { background: linear-gradient(rgba(0, 0, 0, 0.74), rgba(0, 0, 0, 0)); }
html[data-look="glasshouse"]:where([data-accent="bronze"]) :is(.btn-primary, .btn-row:has(> .btn-another) .btn-another, .chip.on, .tab.on) { background: var(--velvet); color: var(--velvet-ink); }
html[data-look="glasshouse"]:where([data-accent="bronze"]) .btn-row:has(> .btn-another) .btn-primary { background: var(--surface); color: var(--label); }
html[data-look="glasshouse"]:where([data-accent="bronze"]) .chip.on { border-color: transparent; }
html[data-look="glasshouse"]:where([data-accent="bronze"]) :is(.pick-why, .shelf-head .link) { color: var(--accent-text); }
html[data-look="glasshouse"]:where([data-accent="bronze"]) .shelf-head h2 { color: #F6E4CB; }
html[data-look="glasshouse"]:where([data-accent="bronze"]) .film-head .poster { box-shadow: 0 0 0 1px rgba(var(--accent-rgb), 0.6), 0 12px 28px rgba(0, 0, 0, 0.6); }
/* liquid: clear, thick glass. A bright edge top left, one in the accent bottom right, light pooled inside the top and bounced off the foot. All box-shadow, so it
   costs a scroll nothing; only what floats over pictures (the tab bar, the round buttons) blurs what's behind it. --edge is for panels, --edge-s for chips and buttons */
html[data-look="glasshouse"]:where([data-extras~="liquid"]) {
  --edge: inset 1.5px 1.5px 1px -0.8px rgba(var(--lamp), 0.72), inset -1.5px -1.5px 1px -0.8px rgba(var(--accent-rgb), 0.62), inset 0 0 0 0.5px rgba(var(--lamp), 0.17),
    inset 0 16px 22px -18px rgba(255, 255, 255, 0.4), inset 0 -18px 26px -20px rgba(var(--accent-rgb), 0.42);
  --edge-s: inset 1px 1px 0.8px -0.5px rgba(var(--lamp), 0.66), inset -1px -1px 0.8px -0.5px rgba(var(--accent-rgb), 0.58), inset 0 0 0 0.5px rgba(var(--lamp), 0.17),
    inset 0 7px 9px -7px rgba(255, 255, 255, 0.36);
  --clear: linear-gradient(165deg, rgba(var(--lamp), 0.19), rgba(var(--lamp), 0.05) 45%, rgba(var(--lamp), 0.11)); --smoke: rgba(14, 13, 13, 0.6); }
html[data-look="glasshouse"]:where([data-extras~="liquid"]) .hero:not(.you-hero) + div { border-radius: 32px; background: var(--clear), rgba(12, 11, 11, 0.4); box-shadow: var(--edge), 0 18px 40px rgba(0, 0, 0, 0.42); }
html[data-look="glasshouse"]:where([data-extras~="liquid"]) :is(.shelf:not(.deck-shelf), .deck-shelf) { border-radius: 32px; }
html[data-look="glasshouse"]:where([data-extras~="liquid"][data-extras~="bubbles"]) .shelf:not(.deck-shelf) { background: var(--clear); }
html[data-look="glasshouse"]:where([data-extras~="liquid"]) :is(.btn-primary, .btn-another, .chip.on) { box-shadow: var(--edge-s); }
html[data-look="glasshouse"]:where([data-extras~="liquid"]) :is(.chip:not(.on), .btn-row:has(> .btn-another) .btn-primary, .btn-outline:not(.btn-another)) { border-color: transparent; box-shadow: var(--edge-s); }
html[data-look="glasshouse"]:where([data-extras~="liquid"]) .chip-more { border-color: var(--control); box-shadow: none; }
html[data-look="glasshouse"]:where([data-extras~="liquid"]) .seg button.on { background: rgba(var(--lamp), 0.16); box-shadow: var(--edge-s); }
html[data-look="glasshouse"]:where([data-extras~="liquid"]) :is(.search, .seg) { box-shadow: var(--edge-s); }
html[data-look="glasshouse"]:where([data-extras~="liquid"]) .sheet { border-radius: 32px 32px 0 0; box-shadow: inset 0 1.5px 1px -0.5px rgba(var(--lamp), 0.7), inset 0 20px 28px -22px rgba(255, 255, 255, 0.36); }
html[data-look="glasshouse"]:where([data-extras~="liquid"]) .tabbar { background: linear-gradient(rgba(var(--lamp), 0.16), rgba(var(--lamp), 0.06)), var(--smoke); -webkit-backdrop-filter: blur(18px) saturate(190%) brightness(0.72); backdrop-filter: blur(18px) saturate(190%) brightness(0.72); box-shadow: var(--edge), 0 14px 34px rgba(0, 0, 0, 0.6); }
html[data-look="glasshouse"]:where([data-extras~="liquid"]) .tab.on { box-shadow: var(--edge-s), 0 3px 10px rgba(0, 0, 0, 0.35); }
html[data-look="glasshouse"]:where([data-extras~="liquid"]) :is(.back, .icon-btn.glass) { background: linear-gradient(rgba(var(--lamp), 0.2), rgba(var(--lamp), 0.08)), var(--smoke); box-shadow: var(--edge-s), 0 6px 16px rgba(0, 0, 0, 0.35); }

/* ---------- Reference: a hi-fi faceplate. Hairlines, square corners, light type, one signal light ---------- */
html[data-look="reference"] { --tile-shadow: 0 0 0 1px rgba(239, 236, 228, 0.09); --edge: #3C3F41; }
html[data-look="reference"] body { letter-spacing: -0.1px; }
html[data-look="reference"] :is(.film-title span, .shelf:not(.lead) h2, .film-h2, .dir-name strong, .list-title h1, .you-who h1, .brand) { font-weight: 500; }
html[data-look="reference"] :is(.hero-top, .intro) .brand::before { width: 20px; height: 20px; }
html[data-look="reference"] .hero { border-bottom: 1px solid var(--rule); }
html[data-look="reference"] .hero:not(.you-hero) { height: calc(var(--top) + 350px); }
/* the film's numbers, laid out like a spec plate */
html[data-look="reference"] .hero:not(.you-hero) + div { padding-top: 0 !important; }
html[data-look="reference"] .hero:not(.you-hero) + div .pick-info { margin: 0 -20px 2px; gap: 0; }
html[data-look="reference"] .pick-meta { gap: 0; border-bottom: 1px solid var(--rule); color: var(--label); font-size: 15px; }
html[data-look="reference"] .pick-meta > span { padding: 13px 18px; border-left: 1px solid var(--rule); }
html[data-look="reference"] .pick-meta > span:first-child { padding-left: 20px; border-left: 0; }
html[data-look="reference"] .pick-meta > .dir { flex: 1; }
html[data-look="reference"] .pick-meta span + span::before { content: none; }
html[data-look="reference"] .pick-why { padding: 12px 20px 0; color: var(--label-2); }
html[data-look="reference"] .pick-why::before { content: ""; display: inline-block; width: 6px; height: 6px; margin: 0 9px 2px 0; border-radius: 50%; background: var(--accent-text); box-shadow: 0 0 8px rgba(var(--accent-rgb), 0.8); }
html[data-look="reference"] .btn { height: 50px; font-weight: 500; }
html[data-look="reference"] .btn-row:has(> .btn-another) { gap: 0; }
html[data-look="reference"] .btn-row:has(> .btn-another) .btn-another { border-radius: 2px 0 0 2px; }
html[data-look="reference"] .btn-row:has(> .btn-another) .btn-primary { background: transparent; border-left: 0; border-radius: 0 2px 2px 0; }
html[data-look="reference"] .chip:not(.on) { border-color: var(--edge); }
html[data-look="reference"] .search { background: transparent; border: 1px solid var(--edge); height: 42px; }
html[data-look="reference"] :is(.shelf-head .link, .deal-head .filter-btn) { color: var(--label-2); font-weight: 400; font-size: 14px; }
html[data-look="reference"] .shelf:not(.deck-shelf) { padding-top: 16px; border-top: 1px solid var(--rule); }
html[data-look="reference"] .deal-head + .shelf { margin-top: 14px; }
html[data-look="reference"] .wall { gap: 1px; padding: 0; }
html[data-look="reference"] .wall .poster { box-shadow: none; }
html[data-look="reference"] .you-group { background: transparent; border-block: 1px solid var(--rule); border-radius: 0; }
html[data-look="reference"] .tab.on { color: var(--label); font-weight: 500; }
html[data-look="reference"] .tab.on::before { content: ""; position: absolute; top: -1px; left: calc(50% - 17px); width: 34px; height: 2px; background: var(--accent-text); box-shadow: 0 0 10px rgba(var(--accent-rgb), 0.7); }

/* ---------- Nightcap: a wine-dark room, every shelf on its own soft card ---------- */
html[data-look="nightcap"] { --pane: linear-gradient(170deg, #331924, #24111A); --edge: inset 0 0 0 1px rgba(var(--accent-rgb), 0.1); --tile-shadow: 0 6px 16px rgba(10, 2, 6, 0.45); }
html[data-look="nightcap"] :is(#root, .film-page) { background: radial-gradient(ellipse 120% 520px at 50% 420px, #3B1826, rgba(59, 24, 38, 0)) no-repeat, var(--bg); }
html[data-look="nightcap"] .hero:not(.you-hero) { height: calc(var(--top) + 352px); }
html[data-look="nightcap"] .btn { height: 52px; font-weight: 700; }
html[data-look="nightcap"] .chip:not(.on) { background: rgba(251, 239, 236, 0.07); border-color: rgba(var(--accent-rgb), 0.24); }
html[data-look="nightcap"] .shelf:not(.deck-shelf) { box-shadow: var(--edge), inset 0 1px 0 rgba(255, 224, 214, 0.1); }
html[data-look="nightcap"] :is(.dl, .you-group) { box-shadow: var(--edge); }
html[data-look="nightcap"] .film-head .poster { border-radius: 12px; }
html[data-look="nightcap"] .wall { gap: 8px; }
html[data-look="nightcap"] .tab.on { color: var(--primary); }
html[data-look="nightcap"] .tab.on svg { background: rgba(var(--accent-rgb), 0.16); border-radius: 14px; padding: 4px 14px; margin: -4px 0 -1px; box-sizing: content-box; }
''')

Path(__file__).resolve().parent.parent.joinpath("src/theme/looks.css").write_text("\n".join(out) + "\n")
print("wrote src/theme/looks.css")
