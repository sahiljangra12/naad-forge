"""Build every static brand asset. Run: python3 brand/build.py"""
import io, pathlib, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
import cairosvg

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "brand/src"))
from symbol import symbol  # noqa: E402

OUT = ROOT / "public/brand"
OUT.mkdir(parents=True, exist_ok=True)
BLACK, IVORY, ORANGE, SILVER = "#080808", "#F4F1EA", "#FF5A1F", "#A3A3A3"
EMBER_DARK = "#C23A08"  # the accent on light grounds: 4.5:1 or better on ivory
FONT = ROOT / "node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2"
_cache = {}


def font(wdth, wght):
    if (wdth, wght) not in _cache:
        _cache[wdth, wght] = instantiateVariableFont(TTFont(FONT), {"wdth": wdth, "wght": wght})
    return _cache[wdth, wght]


def text(s, size, fill, x, y, wdth=118, wght=620, track=0.0, anchor="start"):
    """Outlined text, so a logo never depends on an installed font."""
    f = font(wdth, wght)
    cmap, gs, k = f.getBestCmap(), f.getGlyphSet(), size / f["head"].unitsPerEm
    pen_x, parts = 0.0, []
    for ch in s:
        g = cmap[ord(ch)]
        p = SVGPathPen(gs)
        gs[g].draw(p)
        parts.append(f'<path transform="translate({pen_x:.1f} 0)" d="{p.getCommands()}"/>')
        pen_x += gs[g].width + track / k
    w = pen_x * k - track
    x -= {"start": 0, "middle": w / 2, "end": w}[anchor]
    return f'<g fill="{fill}" transform="translate({x:.2f} {y:.2f}) scale({k:.5f} {-k:.5f})">{"".join(parts)}</g>', w


def svg(w, h, body, bg=None, title="NaadForge"):
    r = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-label="{title}">'
            f"<title>{title}</title>{r}{body}</svg>")


def save(name, s, png=None):
    (OUT / f"{name}.svg").write_text(s)
    if png:
        cairosvg.svg2png(bytestring=s.encode(), write_to=str(OUT / f"{name}.png"), output_width=png)


def lockup(ink, accent, simple=False, tag=None):
    word, w = text("NaadForge", 104, ink, 176, 113)
    body = symbol(120, ink, accent, 14, 16, simple) + word
    h = 152
    if tag:
        t, _ = text(tag, 25, tag_ink(ink), 180, 158, wdth=100, wght=420, track=0.2)
        body, h = body + t, 184
    return round(176 + w + 16), h, body


def tag_ink(ink):
    return "#5B5852" if ink == BLACK else SILVER


for name, ink, acc in (("on-dark", IVORY, ORANGE), ("on-light", BLACK, EMBER_DARK)):
    w, h, b = lockup(ink, acc)
    save(f"logo-horizontal-{name}", svg(w, h, b), 1200)
    w, h, b = lockup(ink, acc, tag="Engineering the art of storytelling.")
    save(f"logo-primary-{name}", svg(w, h, b, title="NaadForge. Engineering the art of storytelling."), 1400)
    save(f"symbol-{name}", svg(148, 128, symbol(120, ink, acc, 14, 4)), 1024)
    word, ww = text("NaadForge", 104, ink, 4, 90)
    save(f"wordmark-{name}", svg(round(ww + 8), 118, word), 1000)
for name, ink in (("black", "#000000"), ("white", "#FFFFFF")):
    w, h, b = lockup(ink, ink)
    save(f"logo-mono-{name}", svg(w, h, b), 1200)

fav = svg(64, 64, symbol(38, IVORY, ORANGE, 13, 13, simple=True), BLACK)
(ROOT / "public/favicon.svg").write_text(fav)
cairosvg.svg2png(bytestring=fav.encode(), write_to=str(ROOT / "public/favicon-32.png"), output_width=32)
social = svg(512, 512, symbol(264, IVORY, ORANGE, 124, 124), BLACK)
save("social-icon", social, 1024)
cairosvg.svg2png(bytestring=social.encode(), write_to=str(ROOT / "public/apple-touch-icon.png"), output_width=180)
w, h, b = lockup("#FFFFFF", "#FFFFFF", simple=True)
save("watermark", svg(w, h, f'<g opacity="0.72">{b}</g>'), 640)

l1, _ = text("The world is more interesting", 54, IVORY, 72, 402, wdth=112, wght=560)
l2, _ = text("when you understand it.", 54, IVORY, 72, 468, wdth=112, wght=560)
n, nw = text("NaadForge", 40, IVORY, 72, 566)
a, _ = text("A Sahil Lab Company", 24, SILVER, 72 + nw + 28, 566, wdth=100, wght=400)
save("og-default", svg(1200, 630, symbol(236, IVORY, ORANGE, 86, 72) + l1 + l2 + n + a, BLACK), 1200)
print("brand assets:", len(list(OUT.iterdir())))
