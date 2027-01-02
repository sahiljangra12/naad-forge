"""Draft thumbnails for private projects, each built around one plotted idea.

Usage: python3 production/thumbnails.py      writes workspace/thumbnails/<slug>-{tall,wide}.png
"""
import json, math, pathlib, random, sys
import cairosvg
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "brand"), str(ROOT / "brand/src")]
import build as B  # noqa: E402
from symbol import symbol  # noqa: E402

I, O, A, S = "#F4F1EA", "#FF5A1F", "#FF9D42", "#6f6a60"
dot = lambda x, y, r, c, o=1: f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{c}" opacity="{o}"/>'
line = lambda p, c, w, d="": '<path d="M' + "L".join(f"{x:.1f} {y:.1f}" for x, y in p) + f'" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"{f" stroke-dasharray={chr(34)}{d}{chr(34)}" if d else ""}/>'


def art(k):
    """Artwork in a 1000 x 1000 box."""
    r = random.Random(k)
    if k == "two-lines-one-secret":
        w = lambda s, p: [(x, 420 + s - 0.32 * x + 60 * math.sin(x / 90 + p)) for x in range(40, 961, 10)]
        return line(w(150, 0), I, 16) + line(w(290, .25), O, 16) + dot(500, 905, 46, A, .35) + line([(500, 860), (300, 700)], S, 5, "2 16") + line([(500, 860), (690, 640)], S, 5, "2 16")
    if k == "the-hospital-problem":
        out = ""
        for x0, n, c in ((250, 15, O), (750, 45, I)):
            for i in range(26):
                share = sum(r.random() < .5 for _ in range(n)) / n
                out += line([(x0 - 170, 120 + i * 30), (x0 - 170 + 340 * share, 120 + i * 30)], c, 12)
            out += line([(x0, 90), (x0, 900)], A, 4, "4 12")
        return out
    if k == "when-the-alarm-goes-off":
        return "".join(dot(50 + (i % 32) * 29, 60 + (i // 32) * 29, 11 if i in (333,) else 8, *(((O, 1) if i in range(330, 340) else (I, 1) if r.random() < .05 else (S, .5)))) for i in range(1000))
    if k == "the-shortcut-machine":
        maze = "".join(f'<rect x="{120 + 60 * j}" y="{120 + 60 * j}" width="{760 - 120 * j}" height="{760 - 120 * j}" fill="none" stroke="{I}" stroke-width="10" opacity="{1 - .12 * j}"/>' for j in range(6))
        return maze + line([(40, 960), (500, 500)], O, 22) + dot(500, 500, 34, O)
    if k == "the-line-that-stops":
        p = [(60 + i * 18, 640 - i * 6 + r.uniform(-42, 42)) for i in range(26)]
        x, y = p[-1]
        fan = f'<path d="M{x} {y}L960 60L960 780Z" fill="{O}" opacity=".28"/>'
        return fan + line(p, I, 12) + line([(x, y), (960, 400)], O, 10) + line([(x, 60), (x, 900)], A, 5, "4 14")
    if k == "the-missing-days":
        gone = set(r.sample(range(153), 37))
        return "".join(f'<rect x="{50 + (i % 17) * 53}" y="{120 + (i // 17) * 82}" width="36" height="60" rx="8" ' + (f'fill="none" stroke="{O}" stroke-width="5"/>' if i in gone else f'fill="{I}" opacity="{.35 + .6 * r.random():.2f}"/>') for i in range(153))
    if k == "the-door-made-it":
        out = ""
        for _ in range(520):
            a, b = r.gauss(0, 1), r.gauss(0, 1)
            if abs(a) < 2.7 and abs(b) < 2.7:
                out += dot(500 + a * 170, 500 - b * 170, 12 if a + b > 1.2 else 8, O if a + b > 1.2 else S, 1 if a + b > 1.2 else .55)
        return out + line([(500 - .2 * 170 - 230, 500 - 1.4 * 170 - 230), (500 + 1.4 * 170 + 230, 500 + .2 * 170 + 230)], I, 12)
    if k == "significant-and-tiny":
        g = lambda m: [(x, 860 - 620 * math.exp(-((x - m) / 190) ** 2)) for x in range(40, 961, 8)]
        return line(g(496), I, 14) + line(g(512), O, 8) + line([(496, 180), (496, 235)], I, 5) + line([(512, 180), (512, 235)], O, 5)
    cups = {1, 2, 4, 7}
    return "".join(f'<g transform="translate({190 + (i % 4) * 207} {330 + (i // 4) * 340})"><path d="M-74 -50H74C74 40 36 74 0 74S-74 40 -74 -50Z" fill="{I if i in cups else "none"}" stroke="{I}" stroke-width="9"/><path d="M74 -28c44 -8 44 58 -12 56" fill="none" stroke="{I}" stroke-width="9"/>{line([(-20 + 9 * math.sin(t / 3), -74 - t * 5) for t in range(16)], O if i in cups else S, 7)}</g>' for i in range(8))


def wrap(t, size, width):
    lines, cur = [], ""
    for w in t.split():
        n = f"{cur} {w}".strip()
        if B.text(n, size, I, 0, 0)[1] > width and cur:
            lines.append(cur)
            cur = w
        else:
            cur = n
    return [*lines, cur]


def make(p):
    out = ROOT / "workspace/thumbnails"
    out.mkdir(parents=True, exist_ok=True)
    for name, W, H, size, tx, ty, ax, ay, k in (("tall", 1080, 1920, 104, 92, 400, 80, 640, .86), ("wide", 1280, 720, 88, 64, 210, 640, 60, .6)):
        rows = wrap(p["title"], size, 830 if name == "tall" else 540)
        t = "".join(B.text(r, size, I, tx, ty + i * size * 1.06)[0] for i, r in enumerate(rows))
        body = f'<g transform="translate({ax} {ay}) scale({k})">{art(p["slug"])}</g>{t}' + symbol(64, I, O, tx, ty - size - 100)
        cairosvg.svg2png(bytestring=B.svg(W, H, body, B.BLACK, p["title"]).encode(), write_to=str(out / f"{p['slug']}-{name}.png"))


if __name__ == "__main__":
    for f in sorted((ROOT / "workspace/projects").glob("*.json")):
        make(json.loads(f.read_text()))
        print("wrote", f.stem)
