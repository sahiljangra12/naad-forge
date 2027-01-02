"""Original score and sound for each film, synthesised from its own data.

No samples, no loops, no third-party recordings: every sound here is computed.
Each film has its own instrument and pattern. The one shared element is the
closing ident, the first three partials of one string, answering the three
nodes of the symbol.

Usage: python3 production/audio/score.py <slug> [...]
"""
import json, pathlib, sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve

ROOT = pathlib.Path(__file__).resolve().parents[2]
SR = 48_000
PENTA = [0, 2, 4, 7, 9]


def load(p):
    return json.loads((ROOT / p).read_text())


def hz(semi, root=110.0):
    return root * 2 ** (semi / 12)


def penta(i, root=146.83):
    return hz(PENTA[int(i) % 5] + 12 * (int(i) // 5), root)


def filt(x, kind, fc, order=2):
    return sosfilt(butter(order, fc, kind, fs=SR, output="sos"), x)


class Mix:
    def __init__(self, dur):
        self.b = np.zeros((int(dur * SR) + 4 * SR, 2))

    def add(self, x, t, gain=1.0, pan=0.0):
        i = int(t * SR)
        if i < 0 or i >= len(self.b):
            return
        n = min(len(x), len(self.b) - i)
        a = (pan + 1) * np.pi / 4
        self.b[i:i + n, 0] += x[:n] * gain * np.cos(a)
        self.b[i:i + n, 1] += x[:n] * gain * np.sin(a)

    def room(self, wet, length=2.4, tone=4200, seed=1):
        r = np.random.default_rng(seed)
        n = int(length * SR)
        env = np.exp(-np.linspace(0, 6.5, n))
        for c in (0, 1):
            ir = filt(r.standard_normal(n) * env, "low", tone)
            ir /= np.sqrt((ir ** 2).sum())
            self.b[:, c] += wet * fftconvolve(self.b[:, c], ir)[: len(self.b)]


def env(n, a, r):
    e = np.ones(n)
    a, r = int(a * SR), int(r * SR)
    e[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    e[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return e


def pad(freqs, dur, a=1.5, r=2.0, seed=0, bright=900):
    """Slow, soft layered tone with gentle beating."""
    t = np.arange(int(dur * SR)) / SR
    rg = np.random.default_rng(seed)
    x = sum(np.sin(2 * np.pi * f * d * t + rg.uniform(0, 6)) / k for f in freqs for d in (0.9985, 1.0015) for k in (1, 2.6))
    return filt(x / len(freqs), "low", bright) * env(len(t), a, r)


def bar(f, dur=1.6):
    """Struck wooden bar: partials near 1, 3.93 and 9.2 like a tuned marimba bar."""
    t = np.arange(int(dur * SR)) / SR
    return (np.sin(2 * np.pi * f * t) * np.exp(-t * 4.2) + 0.28 * np.sin(2 * np.pi * 3.93 * f * t) * np.exp(-t * 11)
            + 0.08 * np.sin(2 * np.pi * 9.2 * f * t) * np.exp(-t * 26)) * np.minimum(1, t / 0.002)


def pluck(f, dur=2.2, seed=0, damp=0.4985):
    """Karplus-Strong string."""
    n, p = int(dur * SR), max(2, int(SR / f))
    buf = filt(np.random.default_rng(seed).uniform(-1, 1, p), "low", 5200)
    out = np.empty(n)
    done = 0
    while done < n:
        m = min(p, n - done)
        out[done:done + m] = buf[:m]
        buf = damp * (buf + np.roll(buf, 1))
        done += m
    return out / (np.abs(out).max() + 1e-9) * np.minimum(1, np.arange(n)[::-1] / 2000)


def ident(m, t, gain=0.27):
    for i, k in enumerate((1, 2, 3)):
        m.add(pluck(110 * k, 3.4, seed=300 + i, damp=0.4995), t + 0.22 * i, gain * (0.95 - 0.12 * i), (-0.25, 0.25, 0)[i])
    m.add(pad([110, 220, 330], 3.6, 0.5, 2.4, 9, 1400), t, gain * 0.22)


def average_wait(tm, m):
    d = load("data/derived/faithful.json")
    sc = {s["id"]: s for s in tm["scenes"]}
    ln = {x["id"]: x for x in tm["lines"]}
    s2, rg = sc["grains"]["start"], np.random.default_rng(71)
    n = int((s2 + 3) * SR)
    noise, t = rg.standard_normal(n), np.arange(n) / SR
    swell = np.interp(t, [0, 0.3, 2.8, s2 - 0.4, s2 + 2.6], [0, 0.35, 1, 0.8, 0])
    m.add(filt(noise, "low", 95, 4) * swell, 0, 1.5)
    rush = filt(filt(rg.standard_normal(n), "high", 700), "low", 4600) * swell ** 1.6 * (0.8 + 0.2 * np.sin(2 * np.pi * 0.7 * t))
    m.add(rush, 0, 0.075, -0.3)
    m.add(np.roll(rush, 1900), 0, 0.075, 0.3)
    N = len(d["waiting"])
    for i, w in enumerate(d["waiting"]):  # the same landing times the animation uses
        at = s2 - 0.5 + (i / N) * (ln["b2"]["end"] - s2 - 1.2) + 1.0
        m.add(bar(penta((w - 40) / 4.2, 293.66), 0.9), at, 0.05 + 0.03 * rg.random(), (w - 70) / 36)
    lo, hi = 146.83, 220.0
    c1, c2, c3 = ln["c1"], ln["c2"], ln["c3"]
    m.add(pad([lo, lo * 2], c2["start"] - c1["start"], 0.9, 1.4, 2), c1["start"], 0.10, -0.4)
    m.add(pad([hi, hi * 1.5], c2["start"] - c1["start"] - 1.6, 0.9, 1.4, 3), c1["start"] + 1.9, 0.10, 0.4)
    m.add(bar(hz(0, 73.42), 2.4), c2["start"] + 0.3, 0.32)
    m.add(pad([73.42], c3["end"] - c2["start"] + 1, 1.2, 1.5, 4, 300), c2["start"] + 0.4, 0.13)
    t0, end, k = sc["rhythm"]["start"] + 0.2, sc["takeaway"]["start"], 0
    while t0 < end:  # the record's own order of short and long eruptions
        long = d["eruptions"][k] >= 3
        m.add(bar(hi * 2 if long else lo * 2, 1.4), t0, 0.15, 0.35 if long else -0.35)
        m.add(bar(hi if long else lo, 1.4), t0, 0.12, 0.35 if long else -0.35)
        t0 += 0.62 if long else 0.40
        k += 1
    m.add(pad([lo, hi, lo * 2], tm["body"] - end + 1.2, 1.6, 2, 5), end, 0.13)


def confident(tm, m):
    d = load("data/derived/ci-simulation.json")
    sc = {s["id"]: s for s in tm["scenes"]}
    ln = {x["id"]: x for x in tm["lines"]}
    for i in range(6):
        m.add(pluck(hz([0, 3, 7, 10, 12, 15][i], 164.81), 2.4, i), ln["a1"]["start"] + 1.6 + i * 0.52, 0.20, -0.5 + i * 0.2)
    for i in range(3):
        m.add(pluck(hz([0, 1, 6][i], 82.41), 2.0, 20 + i), ln["a2"]["start"] + 2.4 + i * 0.28, 0.20)
    m.add(pad([82.41, 123.47], ln["b1"]["start"] + 2.4, 1.4, 1.6, 11, 380), 0, 0.12)
    b1, b2 = ln["b1"], ln["b2"]
    truth_end = sc["long-run"]["start"]
    m.add(pad([82.41, 164.81], truth_end - b1["start"] - 1.2, 2.2, 1.5, 6, 520), b1["start"] + 1.7, 0.15)
    ring = b2["start"] + 1.4 + 0.3 + 0.55
    m.add(pluck(329.63, 3.0, 40, 0.4995), ring, 0.30)
    a, b = sc["hundred"]["start"] + 0.5, ln["c2"]["start"] + 2.6
    for i, (mean, lo, hi) in enumerate(d["intervals"]):
        if i == 0:
            continue
        at = a + (b - a) * (i / 99) ** 0.62 + 0.12
        if lo <= d["mu"] <= hi:
            m.add(pluck(penta(8 + (mean - d["mu"]) * 1.7, 164.81), 1.1, 50 + i, 0.497), at, 0.085, np.clip((mean - d["mu"]) / 6, -0.7, 0.7))
        else:
            m.add(filt(np.random.default_rng(3).standard_normal(9000) * np.exp(-np.arange(9000) / 1300), "low", 240), at, 1.5)
    s = sc["long-run"]["start"]
    rg = np.random.default_rng(7)
    for i in range(170):
        m.add(pluck(penta(rg.integers(8, 19), 164.81), 0.5, 200 + i, 0.49), s + 2.7 * (i / 170) ** 0.8 + rg.uniform(0, 0.03), 0.038, rg.uniform(-0.8, 0.8))
    m.add(pad([82.41, 123.47, 246.94], sc["takeaway"]["start"] - s, 1.8, 1.8, 8, 800), s + 0.6, 0.12)
    t = sc["takeaway"]["start"]
    m.add(pluck(329.63, 3.2, 41, 0.4995), t + 0.6, 0.22)
    m.add(pluck(329.63, 3.2, 42, 0.4995), ln["e2"]["start"] + 0.6, 0.20)
    m.add(pad([82.41, 123.47], tm["body"] - t + 0.8, 2.0, 1.8, 10, 420), t, 0.13)
    m.add(pluck(247.0, 3.0, 43, 0.499), ln["e2"]["start"] + 3.4, 0.18, 0.2)


def three_stories(tm, m):
    g = load("data/derived/gistemp.json")
    sc = {s["id"]: s for s in tm["scenes"]}
    ln = {x["id"]: x for x in tm["lines"]}
    an, yr = np.array(g["anomaly"]), g["years"]

    def sing(vals, t0, dur, lo, hi, gain, root=220.0, octs=2.0):
        """One gliding voice whose pitch is the data: a sonified line."""
        n = int(dur * SR)
        p = np.interp(np.linspace(0, len(vals) - 1, n), np.arange(len(vals)), (np.array(vals) - lo) / (hi - lo))
        f = root * 2 ** (p * octs)
        ph = 2 * np.pi * np.cumsum(f) / SR
        x = np.sin(ph + 0.9 * np.sin(ph)) + 0.35 * np.sin(2 * ph)
        m.add(filt(x, "low", 2600) * env(n, 0.5, 0.8), t0, gain)

    m.add(pad([55, 110, 164.81], sc["stretch"]["start"] + 1, 1.2, 1.6, 1, 500), 0, 0.17)
    a, b = 1.0, ln["a1"]["end"] + 0.4
    sing(an, a, b - a, -0.7, 1.5, 0.055)
    s = sc["stretch"]
    sing(an, s["start"] + 2.6, s["end"] - s["start"] - 2.4, -10, 10, 0.05)  # same data, tall axis: one flat note
    m.add(pad([55], s["end"] - s["start"], 0.8, 1.0, 2, 200), s["start"], 0.18)
    seven = [v for v, y in zip(an, yr) if 2016 <= y <= 2022]
    c = ln["c1"]
    for i, v in enumerate(seven):
        m.add(bar(220 * 2 ** ((v - 0.76) / 0.32 * 1.6), 1.8), c["start"] + 1.3 + i * 0.42, 0.20, -0.6 + i * 0.2)
    m.add(pad([98, 146.83], sc["crop"]["end"] - sc["crop"]["start"], 1.0, 1.0, 3, 500), sc["crop"]["start"], 0.12)
    m.add(bar(110, 3), ln["d1"]["start"], 0.32)
    w = sc["whole"]["start"]
    m.add(pad([110, 164.81, 220, 277.18], ln["e2"]["start"] - w + 0.6, 1.8, 1.6, 4, 1000), w - 0.4, 0.17)
    sing(an, w + 0.6, 4.6, -0.7, 1.5, 0.035)
    e2 = ln["e2"]
    for ratio in (1, 1.06, 0.94):
        m.add(pad([164.81 * ratio], e2["end"] - e2["start"], 1.6, 1.0, 5, 500), e2["start"] + 0.6, 0.06, (ratio - 1) * 8)
    f1 = ln["f1"]
    d = f1["end"] - f1["start"]
    for p, f in ((0.36, 220), (0.56, 277.18), (0.76, 329.63)):
        m.add(bar(f, 2.2), f1["start"] + d * p, 0.24)
    m.add(pad([110, 220, 277.18], tm["body"] - f1["start"] + 0.6, 1.2, 1.6, 6, 900), f1["start"] - 0.3, 0.13)


SCORES = {"the-average-wait": average_wait, "confident-in-what": confident, "one-record-three-stories": three_stories}


def main(slug):
    tm = load(f"production/timing/{slug}.json")
    m = Mix(tm["duration"])
    SCORES[slug](tm, m)
    ident(m, tm["body"] + 0.15)
    m.room(0.42, seed=len(slug))
    x = m.b[: int(tm["duration"] * SR)]
    voice, _ = sf.read(ROOT / f".cache/audio/{slug}/voice.wav")
    voice = np.pad(voice, (0, max(0, len(x) - len(voice))))[: len(x)]
    # the music makes room for speech: about 7 dB down while a line is spoken
    talk = np.zeros(len(x))
    for ln in tm["lines"]:
        talk[int((ln["start"] - 0.25) * SR): int((ln["end"] + 0.2) * SR)] = 1
    k = int(0.35 * SR)
    talk = np.convolve(talk, np.hanning(k) / np.hanning(k).sum(), "same") if k < 2 else fftconvolve(talk, np.hanning(k) / np.hanning(k).sum(), "same")
    x *= (1 - 0.55 * np.clip(talk, 0, 1))[:, None]
    x = x / np.abs(x).max() * 0.52
    voice = filt(voice, "high", 75)
    voice *= 0.60 / np.abs(voice).max()
    out = x + voice[:, None]
    f = int(0.7 * SR)
    out[-f:] *= np.cos(np.linspace(0, np.pi / 2, f))[:, None]
    out = np.tanh(out * 1.05) / 1.05
    sf.write(ROOT / f".cache/audio/{slug}/mix.wav", out, SR, subtype="PCM_24")
    print(slug, "peak", round(float(np.abs(out).max()), 3))


if __name__ == "__main__":
    for s in sys.argv[1:]:
        main(s)
