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
  "afterhours": dict(light=False, bg="#191B1A", surface="#272A27", raised="#303330", selected="#3C3526", text="#F0EDE5", text2="#ABB0A8",
    text3="#80857D", primary="#E9B454", onPrimary="#191B1A", accent="#E9B454", divider="#383C37", control="#777D75", nav="#1E211F",
    danger="#FF9B92", star="#E9B454", band="#191B1A", glyph="#E9B454",
    body='"Space Grotesk"', display='"Space Grotesk", system-ui, sans-serif', poster=3, btn=6, chip=5, card=8),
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
}
# Dark tones for the three light looks Jack wanted at night. Extrapolated from each identity (the handoff boards are light only):
# Editorial = ink page, ivory type, a brighter cobalt; Gallery = gallery after hours, white fill, warm vermilion;
# Colorfield = deep teal ink, bright teal fill, warm coral.
DARKS = {
  # Video Club "Back Room": bottle-green night, parchment buttons, brick links (Jack's pick, 2026-12-17)
  "videoclub": dict(light=False, bg="#13201A", surface="#1C2C24", raised="#22352C", selected="#2C4235", text="#F2E7D0", text2="#B5AD96",
    text3="#8C8670", primary="#F2E7D0", onPrimary="#13201A", accent="#E8806B", divider="#2A3A31", control="#7E8A7C", nav="#15231C",
    danger="#FF8F86", star="#E8806B", band="#13201A", glyph="#E8806B"),
  "editorial": dict(light=False, bg="#15171A", surface="#202329", raised="#272A31", selected="#26305A", text="#EEEAE0", text2="#A9ADA6",
    text3="#868A84", primary="#4F69E0", onPrimary="#FFFFFF", accent="#93A6F7", divider="#2E3238", control="#7A8079", nav="#181A1E",
    danger="#FF8F86", star="#93A6F7", band="#15171A", glyph="#7189F2"),
  "gallery": dict(light=False, bg="#121312", surface="#1E201F", raised="#272928", selected="#323432", text="#F4F4F1", text2="#A6AAA6",
    text3="#838783", primary="#F4F4F1", onPrimary="#121312", accent="#F27060", divider="#2B2D2C", control="#7F837F", nav="#151615",
    danger="#FF8F86", star="#F27060", band="#121312", glyph="#FFFFFF"),
  "colorfield": dict(light=False, bg="#0F2422", surface="#183331", raised="#1F3D3A", selected="#1F4844", text="#EEF3EF", text2="#A6BBB6",
    text3="#849994", primary="#3DB6A2", onPrimary="#06201C", accent="#F28C70", divider="#24423E", control="#6F8E87", nav="#112825",
    danger="#FF8F86", star="#F28C70", band="#0F2422", glyph="#F28C70"),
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
       "   Six looks from the Dec 2026 design handoff: Editorial, After Hours, Video Club, Gallery, Soft Focus, Colorfield.",
       "   The Home banner stays full-bleed in all of them (Jack's call); everything under it follows the handoff boards. */"]
for f in ["lora/latin-400", "lora/latin-500", "lora/latin-600", "manrope/latin-400", "manrope/latin-500", "manrope/latin-600", "manrope/latin-700", "manrope/latin-800",
          "space-grotesk/latin-600", "dm-mono/latin-400", "dm-mono/latin-500", "fraunces/latin-600", "fraunces/latin-700",
          "dm-sans/latin-400", "dm-sans/latin-500", "dm-sans/latin-600", "dm-sans/latin-700", "jost/latin-500", "jost/latin-600", "jost/latin-700",
          "inter/latin-700", "inter/latin-800"]:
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
out.append(sel(ALL, ".hero-eyebrow") + " { display: inline-flex; align-items: center; gap: 7px; align-self: flex-start; margin-bottom: -4px; font-family: var(--font); font-size: 13px; font-weight: 600; letter-spacing: 0.2px; color: rgba(255, 255, 255, 0.94); text-shadow: 0 1px 8px rgba(0, 0, 0, 0.55); }")
out.append(sel(ALL, ".hero-eyebrow::before") + " { content: \"\"; width: 7px; height: 7px; border-radius: 50%; background: var(--glyph); }")
out.append(sel(ALL, ".hero-bottom") + " { bottom: 14px; }")
# Size logos to their real shape (they're PNGs now), so the eyebrow sits on the logo, not on empty letterbox space above it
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
# Film page title on a light page: a dark logo keeps its real colors; a light or colored logo (white, gold, yellow) would
# vanish, so it is shown as dark ink (a pale logo has no detail to lose). Dark/readable logos keep their colors.
out.append(sel(LIGHT, ".film-title img.logo-dark, .film-title img.logo-ink", light_only=True) + " { filter: none; }")
out.append(sel(LIGHT, ".film-title img.logo-in:not(.logo-dark):not(.logo-ink)", light_only=True) + " { filter: brightness(0) opacity(0.88); }")   # pale logos would vanish on the page: show them as dark ink, never the name instead
# Tall black logos (Pulp Fiction) reach up into the dark part of the backdrop and get lost: on a light page the fade to the page color starts higher.
out.append(sel(LIGHT, ".film-hero::after", light_only=True) + " { height: 210px; }")
out.append(sel(LIGHT, ".film-title span", light_only=True) + " { text-shadow: none; }")
out.append(sel(LIGHT, ".film-page", light_only=True) + " { box-shadow: -10px 0 30px rgba(40, 35, 25, 0.18); }")
out.append(sel(LIGHT, ".toast", light_only=True) + " { box-shadow: 0 8px 24px rgba(40, 35, 25, 0.16); }")
out.append(sel(LIGHT, ".badge", light_only=True) + " { color: var(--label); }")
out.append(sel(LIGHT, ".seg button.on", light_only=True) + " { box-shadow: inset 0 0 0 1px var(--control), 0 1px 2px rgba(0, 0, 0, 0.06); }")

out.append("\n/* ---------- dark looks ---------- */")
out.append(sel(DARK, ".hero::after", plus_dark=True) + " { height: 190px; background: linear-gradient(to bottom, rgba(var(--bg-rgb), 0), rgba(var(--bg-rgb), 0.92)); }")

# Looks that put the star rating on the banner (boards: Editorial, After Hours, Video Club, Soft Focus)
STARS = ["editorial", "afterhours", "videoclub", "softfocus"]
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

/* ---------- After Hours: Space Grotesk / DM Mono, graphite, amber ---------- */
html[data-look="afterhours"] .hero { border-bottom: 2px solid var(--primary); }
html[data-look="afterhours"] .hero-top .brand { font-weight: 700; letter-spacing: -0.6px; font-size: 28px; }
html[data-look="afterhours"] .hero-title span { font-size: 48px; font-weight: 700; text-transform: uppercase; letter-spacing: -1.4px; line-height: 0.96; }
html[data-look="afterhours"] .film-title span { font-weight: 700; letter-spacing: -0.8px; }
html[data-look="afterhours"] .page-head h1 { font-weight: 700; letter-spacing: -0.8px; }
html[data-look="afterhours"] .shelf-head h2 { font-size: 21px; font-weight: 600; letter-spacing: -0.3px; }
html[data-look="afterhours"] .hero-stars { color: var(--primary); }
/* DM Mono only for technical metadata and counts */
html[data-look="afterhours"] .pick-meta, html[data-look="afterhours"] .shelf-head p, html[data-look="afterhours"] .tonight-line .tnum,
html[data-look="afterhours"] .shelf-item span, html[data-look="afterhours"] .seg-n { font-family: "DM Mono", ui-monospace, monospace; font-size: 12.5px; letter-spacing: 0; }
html[data-look="afterhours"] .pick-meta { font-size: 13px; }
html[data-look="afterhours"] .deal-head > span { text-transform: uppercase; letter-spacing: 1.2px; font-size: 11.5px; font-weight: 600; }
html[data-look="afterhours"] .tab.on { color: var(--primary); }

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
Path(__file__).resolve().parent.parent.joinpath("src/looks.css").write_text("\n".join(out) + "\n")
print("wrote src/looks.css")
