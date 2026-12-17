"""The Shelf app icon concepts. Writes SVGs (1024 master grid) for each concept x variant.
Grid: canvas 1024, live area 696 (164..860) = 68%. Corner radius on every block: R."""
import os, sys
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "svg")
os.makedirs(OUT, exist_ok=True)
R = 28

PAL = {
  # bg, ink (main mark), band (4K header band), accent (the pick), accent band
  "standard": dict(bg="#F1EADF", ink="#1C1B1F", band="#4A4740", acc="#E2492F", accband="#9E2A17", hole="#F1EADF"),
  "dark":     dict(bg="#0D0D0F", ink="#45423C", band="#2B2925", acc="#E8B25C", accband="#A97A33", hole="#0D0D0F"),
  "tinted":   dict(bg="#000000", ink="#6E6E6E", band="#454545", acc="#FFFFFF", accband="#B4B4B4", hole="#000000"),
}

def rect(x, y, w, h, fill, r=R, extra=""):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"{extra}/>'

def spine(x, y, w, h, body, band, rot=None):
    # spine with a header band (the 4K / label band at the top of a keepcase spine), clipped to the rounded body
    cid = f"c{x}{y}{w}{h}".replace(".", "")
    t = f' transform="rotate({rot[0]} {rot[1]} {rot[2]})"' if rot else ""
    return (f'<g{t}><clipPath id="{cid}">{rect(x,y,w,h,"#000")}</clipPath>'
            f'{rect(x,y,w,h,body)}<rect x="{x}" y="{y+52}" width="{w}" height="56" fill="{band}" clip-path="url(#{cid})"/></g>')

def pull(p):
    # Three spines on a shelf; the middle one (tonight's pick) is lifted out of the row.
    W, G = 172, 34
    x0 = 512 - (3*W + 2*G)/2
    base = 742
    s = []
    s.append(spine(x0, 278, W, base-278, p["ink"], p["band"]))
    s.append(spine(x0+W+G, 202, W, base-278, p["acc"], p["accband"]))       # lifted by 76
    s.append(spine(x0+2*(W+G), 318, W, base-318, p["ink"], p["band"]))
    s.append(rect(164, base+34, 696, 46, p["ink"], r=23))
    return "".join(s)

def case(p):
    # A portrait keepcase with its disc half out of the side: the tactile "taking it off the shelf" moment.
    s = []
    w, h = 352, 468
    x = 512 - (w + 196)/2; y = 512 - h/2 + 8
    r = 196; cx = x + w; cy = y + h/2
    s.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{p["acc"]}"/>')
    s.append(f'<circle cx="{cx}" cy="{cy}" r="46" fill="{p["hole"]}"/>')
    s.append(f'<clipPath id="case">{rect(x,y,w,h,"#000",r=36)}</clipPath>')
    s.append(rect(x, y, w, h, p["ink"], r=36))
    s.append(f'<rect x="{x}" y="{y}" width="{w}" height="80" fill="{p["band"]}" clip-path="url(#case)"/>')
    return "".join(s)

def cube(p):
    # One cube of a shelving unit, seen straight on: spines and one face-out cover. Frame = the shelf.
    s = []
    fw = 48
    x, y, w, h = 164, 164, 696, 696
    s.append(f'<path fill-rule="evenodd" fill="{p["ink"]}" d="M{x+56},{y} h{w-112} a56,56 0 0 1 56,56 v{h-112} a56,56 0 0 1 -56,56 h-{w-112} a56,56 0 0 1 -56,-56 v-{h-112} a56,56 0 0 1 56,-56 z '
             f'M{x+fw+R},{y+fw} h{w-2*fw-2*R} a{R},{R} 0 0 1 {R},{R} v{h-2*fw-2*R} a{R},{R} 0 0 1 -{R},{R} h-{w-2*fw-2*R} a{R},{R} 0 0 1 -{R},-{R} v-{h-2*fw-2*R} a{R},{R} 0 0 1 {R},-{R} z"/>')
    ix, iy, iw, ih = x+fw, y+fw, w-2*fw, h-2*fw   # 212..812, 600 inner
    pad = 52
    bot = iy+ih
    sw, g = 96, 22
    sx = ix+pad
    for i in range(3):
        top = iy+pad+[40, 0, 70][i]
        s.append(spine(sx+i*(sw+g), top, sw, bot-top, p["ink"], p["band"]))
    # face-out cover leaning on the right
    cw, ch = 232, 330
    cx = ix+iw-pad-cw
    s.append(rect(cx, bot-ch, cw, ch, p["acc"]))
    return "".join(s)

CONCEPTS = {"pull": pull, "case": case, "cube": cube}

def svg(concept, variant):
    p = PAL[variant]
    body = CONCEPTS[concept](p)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">'
            f'<rect width="1024" height="1024" fill="{p["bg"]}"/>{body}</svg>\n')

if __name__ == "__main__":
    for c in CONCEPTS:
        for v in PAL:
            open(os.path.join(OUT, f"{c}-{v}.svg"), "w").write(svg(c, v))
    print("ok")
