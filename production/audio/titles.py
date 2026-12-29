"""Sound for the documentary titles, the credits and the logo reveal."""
import numpy as np
import soundfile as sf
from score import Mix, ROOT, SR, ident, pad, pluck

m = Mix(24)
for i, (f, t) in enumerate(((110, 1.2), (164.81, 1.75), (220, 2.0), (277.18, 2.9))):
    m.add(pluck(f, 4.5, 500 + i, 0.4996), t, 0.3, (-0.4, 0.4, 0, 0.1)[i])
m.add(pad([55, 110, 164.81], 6.8, 2.4, 2.0, 1, 700), 0, 0.22)
m.add(pad([110, 164.81, 220, 277.18], 12, 1.5, 2.5, 2, 1000), 7, 0.24)
for i in range(18):
    m.add(pluck((220, 277.18, 329.63, 440, 329.63, 277.18)[i % 6], 2.4, 520 + i, 0.4985), 7.6 + i * 0.6, 0.09, (-0.5, 0.5)[i % 2])
ident(m, 18.35)
m.room(0.42, seed=4)
r = Mix(5)
ident(r, 0.75)
r.room(0.42, seed=5)
for name, x, d in (("three-ways-to-be-misled", m, 24), ("logo-reveal", r, 5)):
    b = x.b[: d * SR]
    b = b / np.abs(b).max() * 0.6
    n = int(0.7 * SR)
    b[-n:] *= np.cos(np.linspace(0, np.pi / 2, n))[:, None]
    (ROOT / f".cache/audio/{name}").mkdir(parents=True, exist_ok=True)
    sf.write(ROOT / f".cache/audio/{name}/mix.wav", b, SR, subtype="PCM_24")
