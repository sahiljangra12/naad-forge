"""Turn finished masters into what the site and social exports need.

Usage: python3 production/package.py [slug ...]     captions, posters, web encodes, manifest
       python3 production/package.py --social slug  vertical file with burned-in captions
"""
import hashlib, json, pathlib, re, subprocess, sys, textwrap

ROOT = pathlib.Path(__file__).resolve().parents[1]
PUB, MASTERS = ROOT / "public", ROOT / ".cache/masters"
MAN = ROOT / "content/productions/media.json"
POSTER = {"the-average-wait": 8.4, "confident-in-what": 34.0, "one-record-three-stories": 8.0, "three-ways-to-be-misled": 5.0}
SHORTS = ["the-average-wait", "confident-in-what", "one-record-three-stories"]
LIMIT = 45_000_000  # GitHub warns at 50 MB; the site never ships a larger file


def load(p):
    return json.loads((ROOT / p).read_text())


def ff(*a, out):
    """Encode to a temporary name; a stopped run never leaves a file that looks finished."""
    out = pathlib.Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_name(out.stem + ".part" + out.suffix)
    subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, a), str(tmp)], check=True)
    tmp.replace(out)


def probe(p):
    j = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height", "-of", "json", str(p)], capture_output=True, text=True, check=True).stdout)
    v = next(s for s in j["streams"] if s["codec_type"] == "video")
    return float(j["format"]["duration"]), v["width"], v["height"], any(s["codec_type"] == "audio" for s in j["streams"])


def clock(t, sep="."):
    ms = round(t * 1000)
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d}{sep}{ms % 1000:03d}"


def split(text, width):
    """Blocks of at most two rows, broken after punctuation where one falls near the middle."""
    n = len(textwrap.wrap(text, width))
    if n <= 2:  # the narrowest width that still fits gives two rows of similar length
        w = next(w for w in range(max(12, len(text) // 2), width + 1) if len(textwrap.wrap(text, w)) == n and max(map(len, text.split())) <= w) if n == 2 else width
        return ["\n".join(textwrap.wrap(text, w))]
    w, best = text.split(), None
    for i in range(1, len(w)):
        a, b = " ".join(w[:i]), " ".join(w[i:])
        cost = abs(len(a) - len(b)) - (45 if a[-1] in ".?!" else 28 if a[-1] in ",;:" else 0) + (200 if len(textwrap.wrap(a, width)) > 2 else 0)
        if best is None or cost < best[0]:
            best = (cost, a, b)
    return split(best[1], width) + split(best[2], width)


def cues(film, timing, width=42):
    """Two lines at most per caption; long lines split in proportion to their words."""
    cap = {ln["id"]: ln["caption"] for s in film["scenes"] for ln in s["lines"]}
    out = []
    for ln in timing["lines"]:
        blocks = split(cap[ln["id"]], width)
        total, t = sum(map(len, blocks)), ln["start"]
        for b in blocks:
            d = (ln["end"] - ln["start"]) * len(b) / total
            out.append((round(t, 3), round(t + d, 3), b))
            t += d
    return out


def write_captions(slug, cs):
    d = PUB / f"media/{slug}"
    d.mkdir(parents=True, exist_ok=True)
    (d / "captions.en.vtt").write_text("WEBVTT\n\n" + "\n".join(f"{i}\n{clock(a)} --> {clock(b)}\n{t}\n" for i, (a, b, t) in enumerate(cs, 1)))
    (d / "captions.en.srt").write_text("\n".join(f"{i}\n{clock(a, ',')} --> {clock(b, ',')}\n{t}\n" for i, (a, b, t) in enumerate(cs, 1)))


def write_transcript(slug, title, blocks):
    out = [title, "NaadForge, descriptive transcript", ""]
    for b in blocks:
        out += [f"[{clock(b['start'])[3:8]}] {b['title']}", f"(On screen: {b['visual']})", *b["lines"], ""]
    (PUB / f"media/{slug}/transcript.en.txt").write_text("\n".join(out))


def encode(slug, fmt, src):
    files = []
    sizes = {"vertical": [(1080, 23), (720, 25)], "landscape": [(1080, 23), (720, 25)]}[fmt]
    for short, crf in sizes:
        out = PUB / f"media/{slug}/{fmt}-{short}p.mp4"
        scale = f"scale={short}:-2" if fmt == "vertical" else f"scale=-2:{short}"
        ff("-i", src, "-vf", scale + ":flags=lanczos", "-c:v", "libx264", "-preset", "slow", "-crf", crf, "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", out=out)
        dur, w, h, _ = probe(out)
        if out.stat().st_size > LIMIT:
            raise SystemExit(f"{out.name} is over the {LIMIT} byte limit")
        files.append({"path": str(out.relative_to(PUB)), "format": fmt, "width": w, "height": h, "label": f"{short}p", "duration": round(dur, 2), "bytes": out.stat().st_size,
                      "sha256": hashlib.sha256(out.read_bytes()).hexdigest()})
    return files


def poster(slug, fmt, src, t):
    base = PUB / f"media/{slug}/poster-{fmt}"
    ff("-ss", t, "-i", src, "-frames:v", "1", "-vf", "scale=1080:-2" if fmt == "vertical" else "scale=1600:-2", "-c:v", "libwebp", "-quality", "82", out=base.with_suffix(".webp"))
    ff("-ss", t, "-i", src, "-frames:v", "1", "-vf", "scale=720:-2" if fmt == "vertical" else "scale=1200:-2", "-q:v", "3", out=base.with_suffix(".jpg"))
    return str(base.with_suffix(".webp").relative_to(PUB))


def short(slug):
    film, tm = load(f"production/films/{slug}.json"), load(f"production/timing/{slug}.json")
    write_captions(slug, cues(film, tm))
    at = {x["id"]: x for x in tm["lines"]}
    st = {s["id"]: s for s in tm["scenes"]}
    blocks = [{"start": st[s["id"]]["start"], "title": s["title"], "visual": s["visual"], "lines": [ln["caption"] for ln in s["lines"]]} for s in film["scenes"]]
    write_transcript(slug, film["title"], blocks)
    files, posters = [], {}
    for fmt in ("landscape", "vertical"):
        src = MASTERS / f"{slug}-{fmt}.mp4"
        files += encode(slug, fmt, src)
        posters[fmt] = poster(slug, fmt, src, POSTER[slug])
    return {"duration": tm["duration"], "files": files, "posters": posters, "poster": posters["landscape"], "captions": f"media/{slug}/captions.en.vtt", "srt": f"media/{slug}/captions.en.srt",
            "transcript": f"media/{slug}/transcript.en.txt", "chapters": [{"start": st[s["id"]]["start"], "title": s["title"]} for s in film["scenes"]],
            "lines": [{"start": at[ln["id"]]["start"], "end": at[ln["id"]]["end"], "text": ln["caption"], "claims": ln["claims"], "scene": s["title"]} for s in film["scenes"] for ln in s["lines"]],
            "scenes": [{"start": st[s["id"]]["start"], "title": s["title"], "visual": s["visual"]} for s in film["scenes"]]}


def anthology(slug, man):
    """Join the landscape films between an opening title and closing credits."""
    spec, tmp = load(f"production/films/{slug}.json"), ROOT / ".cache/anthology"
    tmp.mkdir(parents=True, exist_ok=True)
    enc = ["-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-r", "30", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"]
    title = MASTERS / f"{slug}-landscape.titles.mp4"
    if not title.exists():
        (MASTERS / f"{slug}-landscape.mp4").rename(title)
    segs, cur, chapters, lines, scenes = [], 0.0, [{"start": 0, "title": "Opening title"}], [], [{"start": 0, "title": "Opening title", "visual": "One string divides into three. The title appears between them."}]

    def cut(src, a, d, name):
        ff("-ss", a, "-i", src, "-t", d, "-vf", f"fade=t=in:st=0:d=0.2,fade=t=out:st={d - 0.3}:d=0.3", "-af", f"afade=t=in:st=0:d=0.15,afade=t=out:st={d - 0.5}:d=0.5", *enc, out=tmp / name)
        segs.append(name)
    cut(title, 0, spec["opening"], "0.mp4")
    cur = probe(tmp / "0.mp4")[0]
    for i, part in enumerate(spec["parts"], 1):
        d = round(load(f"production/timing/{part}.json")["body"] - 0.5, 2)
        cut(MASTERS / f"{part}-landscape.mp4", 0, d, f"{i}.mp4")
        m = man[part]
        chapters.append({"start": round(cur, 2), "title": load(f"production/films/{part}.json")["title"]})
        lines += [{**ln, "start": round(ln["start"] + cur, 3), "end": round(ln["end"] + cur, 3)} for ln in m["lines"]]
        scenes += [{**s, "start": round(s["start"] + cur, 3)} for s in m["scenes"]]
        cur += probe(tmp / f"{i}.mp4")[0]
    cut(title, spec["opening"], spec["credits"], "9.mp4")
    chapters.append({"start": round(cur, 2), "title": "Credits and sources"})
    scenes.append({"start": round(cur, 2), "title": "Credits and sources", "visual": "A list of credits and sources, then the NaadForge symbol."})
    (tmp / "list.txt").write_text("".join(f"file '{s}'\n" for s in segs))
    master = MASTERS / f"{slug}-landscape.mp4"
    ff("-f", "concat", "-safe", "0", "-i", tmp / "list.txt", "-c", "copy", "-movflags", "+faststart", out=master)
    cs = []
    for part, ch in zip(spec["parts"], chapters[1:]):
        cs += [(round(a + ch["start"], 3), round(b + ch["start"], 3), t) for a, b, t in cues(load(f"production/films/{part}.json"), load(f"production/timing/{part}.json"))]
    write_captions(slug, cs)
    write_transcript(slug, spec["title"], [{**s, "lines": [ln["text"] for ln in lines if ln["scene"] == s["title"] and s["start"] - 1 <= ln["start"]]} for s in scenes])
    files = encode(slug, "landscape", master)
    po = poster(slug, "landscape", master, POSTER[slug])
    return {"duration": round(probe(master)[0], 2), "files": files, "posters": {"landscape": po}, "poster": po, "captions": f"media/{slug}/captions.en.vtt",
            "srt": f"media/{slug}/captions.en.srt", "transcript": f"media/{slug}/transcript.en.txt", "chapters": chapters, "lines": lines, "scenes": scenes}


def social(slug):
    """Vertical film with captions drawn in, inside the area phone feeds leave clear."""
    film, tm = load(f"production/films/{slug}.json"), load(f"production/timing/{slug}.json")
    fonts = ROOT / ".cache/fonts"
    fonts.mkdir(parents=True, exist_ok=True)
    if not (fonts / "Archivo.ttf").exists():
        from fontTools.ttLib import TTFont
        from fontTools.varLib.instancer import instantiateVariableFont
        f = instantiateVariableFont(TTFont(ROOT / "node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2"), {"wdth": 104, "wght": 600})
        f.flavor = None
        for r in f["name"].names:
            if r.nameID in (1, 4, 16):
                r.string = "NaadForge Caption"
        f.save(fonts / "Archivo.ttf")
    cs = cues(film, tm, 34)  # captions must not overlap, or the second is pushed down out of the clear area
    h = lambda t: f"{int(t // 3600)}:{int(t // 60 % 60):02d}:{t % 60:05.2f}"
    ass = ("[Script Info]\nPlayResX: 1080\nPlayResY: 1920\nWrapStyle: 2\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV\n"
           "Style: C,NaadForge Caption,48,&H00EAF1F4,&H00080808,&H00080808,0,1,5,0,8,90,130,1418\n\n[Events]\nFormat: Layer, Start, End, Style, Text\n"
           + "".join(f"Dialogue: 0,{h(a)},{h(min(b + 0.12, nxt - 0.01))},C,{t.replace(chr(10), chr(92) + 'N')}\n" for (a, b, t), nxt in zip(cs, [*(c[0] for c in cs[1:]), 9e3])))
    p = ROOT / f".cache/{slug}.ass"
    p.write_text(ass)
    out = ROOT / f"workspace/social/{slug}/{slug}-reel.mp4"
    ff("-i", MASTERS / f"{slug}-reel.mp4", "-vf", f"ass={p}:fontsdir={fonts}", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", out=out)
    print("wrote", out.relative_to(ROOT))


if __name__ == "__main__":
    a = sys.argv[1:]
    if a and a[0] == "--captions":  # rewrite caption files only
        for s in SHORTS:
            write_captions(s, cues(load(f"production/films/{s}.json"), load(f"production/timing/{s}.json")))
        m = json.loads(MAN.read_text())["three-ways-to-be-misled"]
        starts = [c["start"] for c in m["chapters"][1:4]]
        write_captions("three-ways-to-be-misled", [(round(x + t0, 3), round(y + t0, 3), t) for s, t0 in zip(SHORTS, starts) for x, y, t in cues(load(f"production/films/{s}.json"), load(f"production/timing/{s}.json"))])
        raise SystemExit
    if a and a[0] == "--social":
        for s in a[1:] or SHORTS:
            social(s)
        raise SystemExit
    man = json.loads(MAN.read_text()) if MAN.exists() else {}
    for s in a or [*SHORTS, "three-ways-to-be-misled"]:
        man[s] = anthology(s, man) if s == "three-ways-to-be-misled" else short(s)
        MAN.write_text(json.dumps(man, ensure_ascii=False, indent=1) + "\n")
        print(s, [(f["label"], f["format"], round(f["bytes"] / 1e6, 1)) for f in man[s]["files"]])
