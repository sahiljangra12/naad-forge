"""Narrate a film with the open Kokoro-82M voice model (Apache 2.0) on this machine.

Each line is synthesised on its own, so caption times come from the audio
itself. Writes .cache/audio/<slug>/voice.wav and production/timing/<slug>.json.

Usage: python3 production/audio/narrate.py <slug> [...]
"""
import json, pathlib, sys

import numpy as np
import soundfile as sf

ROOT = pathlib.Path(__file__).resolve().parents[2]
MODELS = ROOT / ".cache/models"
SR = 48_000
LEAD, LINE_GAP, SCENE_GAP, TAIL, END_CARD = 1.1, 0.42, 0.85, 0.9, 3.6


def trim(x, th=0.006):
    idx = np.flatnonzero(np.abs(x) > th)
    return x[max(0, idx[0] - 500): idx[-1] + 1600] if len(idx) else x


def main(slug, kokoro):
    film = json.loads((ROOT / f"production/films/{slug}.json").read_text())
    t, scenes, lines, chunks = LEAD, [], [], []
    for s in film["scenes"]:
        start = 0.0 if not scenes else t - SCENE_GAP / 2
        for ln in s["lines"]:
            a, sr = kokoro.create(ln["text"], voice=film["voice"], speed=film["speed"], lang="en-us")
            a = trim(np.asarray(a, dtype=np.float64))
            a = np.interp(np.arange(0, len(a), sr / SR), np.arange(len(a)), a)
            d = len(a) / SR
            lines.append({"id": ln["id"], "scene": s["id"], "start": round(t, 3), "end": round(t + d, 3)})
            chunks.append((t, a))
            t += d + LINE_GAP
        t += SCENE_GAP - LINE_GAP
        scenes.append({"id": s["id"], "start": round(start, 3)})
    body = t - SCENE_GAP + TAIL
    total = round(body + END_CARD, 3)
    for i, s in enumerate(scenes):
        s["end"] = scenes[i + 1]["start"] if i + 1 < len(scenes) else round(body, 3)
    voice = np.zeros(int(total * SR) + SR)
    for st, a in chunks:
        i = int(st * SR)
        voice[i:i + len(a)] += a
    voice = voice[: int(total * SR)]
    out = ROOT / f".cache/audio/{slug}"
    out.mkdir(parents=True, exist_ok=True)
    sf.write(out / "voice.wav", voice / max(1e-9, np.abs(voice).max()) * 0.8, SR)
    (ROOT / "production/timing").mkdir(exist_ok=True)
    (ROOT / f"production/timing/{slug}.json").write_text(json.dumps(
        {"slug": slug, "duration": total, "body": round(body, 3), "scenes": scenes, "lines": lines}, indent=1) + "\n")
    print(slug, total, "s", [(s["id"], round(s["end"] - s["start"], 1)) for s in scenes])


if __name__ == "__main__":
    from kokoro_onnx import Kokoro
    k = Kokoro(str(MODELS / "kokoro.onnx"), str(MODELS / "voices.bin"))
    for slug in sys.argv[1:]:
        main(slug, k)
