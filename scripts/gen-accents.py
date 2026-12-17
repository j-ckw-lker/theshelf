#!/usr/bin/env python3
"""Generates src/accents.css and src/accents.js: the accent choices (Theme > Adjust) for looks built on one accent color.
Edit the table and re-run:  python3 scripts/gen-accents.py
Never hand-edit the outputs. Now Playing keeps its own accents (themes.css); looks built on a deliberate color pair
(Neon, Giallo, Video store, Technicolor, Colorfield) and Archive (Mix/Champagne) have none.

mode "full": the accent also fills buttons, chips and switches (fill, on-fill text, small-text tint).
mode "text": buttons stay the look's ink; only links, stars and highlights change (tint only).
Each option: (id, label, light (fill, on, text), dark (fill, on, text) or None). The first option is the look's own color:
no CSS, it is what the look already is. Looks in TONED give a dark tuple for every option after the first."""
from pathlib import Path

def rgb(h):
    h = h.lstrip("#"); return ", ".join(str(int(h[i:i + 2], 16)) for i in (0, 2, 4))

def T(fill="", on="", text=""): return (fill, on, text)

# kind: "orig" = original looks (mark-line/mark-fill are rgba of the accent), "hand" = handoff looks (selected tint, glyph).
ACCENTS = {
  "terminal": dict(mode="full", kind="orig", extra="people", opts=[
    ("amber", "Amber", T("#ffb000", "#050403", "#ffc640"), None),
    ("green", "Green", T("#33ff66", "#021a08", "#66ff8a"), None),
    ("white", "Paper white", T("#d8e6ff", "#05080f", "#e8f0ff"), None),
    ("cyan", "Cyan", T("#35d6ff", "#02141a", "#6fe3ff"), None)]),
  "noir": dict(mode="full", kind="orig", opts=[
    ("bone", "Bone", T("#f1eee6", "#000000", "#f1eee6"), None),
    ("blood", "Blood", T("#d63a2e", "#ffffff", "#f0685c"), None),
    ("brass", "Brass", T("#c9a35a", "#000000", "#dcba78"), None),
    ("steel", "Steel", T("#9fb4c7", "#000000", "#bcd0e0"), None)]),
  "grindhouse": dict(mode="full", kind="orig", opts=[
    ("gold", "Marquee gold", T("#e8b127", "#15100b", "#f2c64d"), None),
    ("blood", "Blood", T("#d6381f", "#ffffff", "#ff6a4d"), None),
    ("teal", "Drive-in teal", T("#2fb3a3", "#04201c", "#5fd6c6"), None),
    ("pink", "Hot pink", T("#ff4f9a", "#1a0610", "#ff80b6"), None)]),
  "afterhours": dict(mode="full", kind="hand", opts=[
    ("amber", "Amber", T("#E9B454", "#191B1A", "#E9B454"), None),
    ("mint", "Mint", T("#7FD6A8", "#0f2018", "#7FD6A8"), None),
    ("rose", "Rose", T("#F08AA0", "#26101a", "#F08AA0"), None),
    ("ice", "Ice", T("#8CC4FF", "#0e1c2a", "#8CC4FF"), None)]),
  "softfocus": dict(mode="full", kind="hand", opts=[
    ("lavender", "Lavender", T("#C4B5FD", "#191328", "#C4B5FD"), None),
    ("peach", "Peach", T("#FFC2A1", "#2a160c", "#FFC2A1"), None),
    ("mint", "Mint", T("#9FE3C8", "#0c2219", "#9FE3C8"), None),
    ("sky", "Sky", T("#9CC9FF", "#0c1c2e", "#9CC9FF"), None)]),
  "editorial": dict(mode="full", kind="hand", toned=True, opts=[
    ("cobalt", "Cobalt", T("#2947B8", "#ffffff", "#2947B8"), T("#4F69E0", "#ffffff", "#93A6F7")),
    ("oxblood", "Oxblood", T("#8E2430", "#ffffff", "#8E2430"), T("#B5404C", "#ffffff", "#F08A92")),
    ("forest", "Forest", T("#2D6A4A", "#ffffff", "#2D6A4A"), T("#3F9468", "#ffffff", "#7FD0A4")),
    ("ochre", "Ochre", T("#A8741A", "#ffffff", "#946510"), T("#B8851F", "#1a1205", "#E3B65A"))]),
  "gallery": dict(mode="text", kind="hand", toned=True, opts=[
    ("vermilion", "Vermilion", T(text="#C14032"), T(text="#F27060")),
    ("cobalt", "Cobalt", T(text="#2B4FD8"), T(text="#7C98FF")),
    ("forest", "Forest", T(text="#2F7A52"), T(text="#5CC08A")),
    ("ochre", "Ochre", T(text="#B27A12"), T(text="#E3B04A"))]),
  "videoclub": dict(mode="text", kind="hand", toned=True, opts=[
    ("brick", "Brick", T(text="#A53E32"), T(text="#E8806B")),
    ("mustard", "Mustard", T(text="#A87612"), T(text="#E3B04A")),
    ("teal", "Teal", T(text="#1F7A72"), T(text="#5CC7B8")),
    ("plum", "Plum", T(text="#7A3560"), T(text="#D08ABA"))]),
  "catalog": dict(mode="text", kind="orig", toned=True, opts=[
    ("rust", "Rust", T(text="#8a3b2e"), T(text="#d0735f")),
    ("cobalt", "Cobalt", T(text="#2947B8"), T(text="#8EA2F5")),
    ("forest", "Forest", T(text="#2D6A4A"), T(text="#6FC594")),
    ("plum", "Plum", T(text="#7A3560"), T(text="#D08ABA"))]),
}

def decls(cfg, t):
    fill, on, text = t
    if cfg["mode"] == "text":
        a = rgb(text)
        return (f"--accent-text: {text}; --accent-rgb: {a}; --accent-soft: rgba({a}, 0.14); --star: {text}; --mark-ink: {text};")
    a = rgb(fill)
    d = (f"--accent: {fill}; --primary: {fill}; --on-primary: {on}; --accent-text: {text}; --accent-rgb: {a}; "
         f"--accent-soft: rgba({a}, 0.16); --star: {text}; --mark-ink: {text};")
    if cfg["kind"] == "hand":
        d += f" --selected: rgba({a}, 0.2); --mark-fill: rgba({a}, 0.2); --glyph: {fill};"
    else:
        d += f" --mark-line: rgba({a}, 0.6); --mark-fill: rgba({a}, 0.14);"
    if cfg.get("extra") == "people":
        sh = lambda k: "#" + "".join(f"{round(int(fill[i:i + 2], 16) * k):02x}" for i in (1, 3, 5))
        d += f" --people: {text}; --label-2: {sh(0.79)}; --label-3: {sh(0.56)};"
    return d

css = ["/* GENERATED by scripts/gen-accents.py — edit the script, not this file.",
       "   Accent choices (Theme > Adjust) for looks built on one accent color. The first option of each look is the look itself. */"]
js = ["// GENERATED by scripts/gen-accents.py — do not edit.",
      "// look -> [[id, label, swatch color]]; the first entry is the look's own accent.",
      "export const LOOK_ACCENTS = {"]
for look, cfg in ACCENTS.items():
    js.append(f'  {look}: [' + ", ".join(f'["{i}", "{l}", "{(lt[0] if cfg["mode"] == "full" else lt[2])}"]' for i, l, lt, _ in cfg["opts"]) + "],")
    for i, l, lt, dk in cfg["opts"][1:]:
        css.append(f'html[data-look="{look}"][data-accent="{i}"] {{ {decls(cfg, lt)} }}')
        if cfg.get("toned"):
            css.append(f'html[data-look="{look}"][data-tone="dark"][data-accent="{i}"] {{ {decls(cfg, dk)} }}')
js.append("};")
root = Path(__file__).resolve().parent.parent
root.joinpath("src/accents.css").write_text("\n".join(css) + "\n")
root.joinpath("src/accents.js").write_text("\n".join(js) + "\n")
print("wrote src/accents.css, src/accents.js")
