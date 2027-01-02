"""NaadForge symbol geometry (original artwork, generated from an equation).

The letter N is one and a half periods of a cosine wave, sheared until its
rising strokes stand upright:

    x(t) = t + K * A * cos(t)        y(t) = A * cos(t)        0 <= t <= 3*pi

K is the shear. Each strand has its own amplitude A, and all strands cross at
the same three points, where cos(t) = 0: the nodes of a vibrating string.
"""
import math

K = 1.0
MAIN = 1.0
HARMONICS = (0.72, 0.44, 0.16)
T1 = 3 * math.pi


def strand(amp, n=180):
    """Points of one strand in unit coordinates: x in radians, y in [-1, 1] down."""
    return [(t + K * amp * math.cos(t), amp * math.cos(t)) for t in (i * T1 / n for i in range(n + 1))]


def path(amp, size, pad):
    """SVG path of a strand fitted so the main strand fills size x size less pad."""
    main = strand(MAIN)
    lo, hi = min(p[0] for p in main), max(p[0] for p in main)
    inner = size - 2 * pad
    return "M" + "L".join(
        f"{pad + (x - lo) / (hi - lo) * inner:.2f} {pad + (y + 1) / 2 * inner:.2f}" for x, y in strand(amp)
    )


def symbol(size, ink, accent, x=0, y=0, simple=False, pad=None):
    """simple=True drops the harmonics; use it below about 40 px."""
    w = size * (0.15 if simple else 0.07)
    pad = w / 2 if pad is None else pad
    out = []
    if not simple:
        for amp, op in zip(HARMONICS, (1, 0.72, 0.45)):
            out.append(f'<path d="{path(amp, size, pad)}" fill="none" stroke="{accent}" stroke-opacity="{op}" '
                       f'stroke-width="{size * 0.0125:.2f}" stroke-linecap="round"/>')
    out.append(f'<path d="{path(MAIN, size, pad)}" fill="none" stroke="{ink}" stroke-width="{w:.2f}" '
               f'stroke-linecap="round" stroke-linejoin="round"/>')
    return f'<g transform="translate({x} {y})">{"".join(out)}</g>'
