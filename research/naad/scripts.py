"""Script tools: timing, captions, storyboards, translations and exports."""
import datetime as dt
import json
import re
import textwrap

from .paths import ROOT, load
from .pipeline import Refused

FORMATS = {"15 seconds": 15, "30 seconds": 30, "60 seconds": 60, "90 seconds": 90, "3 minutes": 180, "5 minutes": 300, "10 minutes": 600, "20 minutes": 1200, "Long discussion": 3600}
WPM = {"en": 150, "hi": 130, "hinglish": 140}
PARTS = ["Opening question or observation", "Why the topic matters", "Necessary background", "Supporting evidence", "Visual demonstration", "Scientific interpretation", "Limitations", "Main takeaway", "Sources", "Closing invitation"]
FLAGS = {"unsupported superlative": r"\b(best|worst|biggest|greatest|most important|never before|unbelievable|shocking|mind-?blowing)\b", "false urgency": r"\b(right now|before it'?s too late|act now|urgent|don'?t miss)\b",
         "absolute claim": r"\b(proves?|proven|guaranteed?|always|everyone knows|scientists agree|undeniabl[ey])\b", "fear hook": r"\b(terrifying|deadly secret|what they don'?t want)\b"}


def lines(p):
    return [(s, ln) for s in p["scenes"] for ln in s["lines"]]


def timing(p, wpm=None):
    """Scene times from word counts, with a breath between lines and scenes."""
    wpm = wpm or WPM.get(p.get("language", "en"), 150)
    t, out = 0.8, []
    for s in p["scenes"]:
        a = t
        for ln in s["lines"]:
            d = max(0.8, len(ln["text"].split()) / wpm * 60)
            out.append({"id": ln["id"], "scene": s["id"], "start": round(t, 2), "end": round(t + d, 2)})
            t += d + 0.35
        t += 0.5
        t = max(t, a + float(s.get("minSeconds") or 0))
        s["start"], s["end"] = round(a, 2), round(t, 2)
    total = round(t + 3.6, 1)
    target = FORMATS.get(p.get("format"), 60)
    return {"lines": out, "total": total, "target": target, "fits": total <= target * 1.1, "wpm": wpm}


def review(p):
    """Editorial warnings. They need a person's judgement; none of them changes the text."""
    known, out = {c["id"]: c for c in p.get("claims", [])}, []
    for _, ln in lines(p):
        for name, rx in FLAGS.items():
            m = re.search(rx, ln["text"], re.I)
            if m:
                out.append(f"{ln['id']}: possible {name} ('{m.group(0)}')")
        if re.search(r"\d|\b(percent|hundred|thousand|million|billion)\b", ln["text"], re.I) and not ln.get("claims"):
            out.append(f"{ln['id']}: a number with no claim attached")
        for c in ln.get("claims", []):
            if c not in known:
                out.append(f"{ln['id']}: unknown claim {c}")
            elif known[c]["status"] != "verified":
                out.append(f"{ln['id']}: rests on unverified claim {c}")
    if not any(s.get("onScreenLimit") for s in p["scenes"]):
        out.append("No scene states a limitation on screen")
    t = timing(p)
    if not t["fits"]:
        out.append(f"Runs about {t['total']} s against a target of {t['target']} s")
    if p.get("language", "en") != "en" and not p.get("translationReviewedBy"):
        out.append("Translated claims have not been reviewed by a named person")
    return out


def stamp(t, sep):
    ms = round(t * 1000)
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d}{sep}{ms % 1000:03d}"


def captions(p, kind="srt"):
    text, sep = {ln["id"]: ln["caption"] for _, ln in lines(p)}, "," if kind == "srt" else "."
    if not all(t.strip() for t in text.values()):
        raise Refused("Every line needs a caption before captions can be exported.")
    body = "\n".join(f"{i}\n{stamp(x['start'], sep)} --> {stamp(x['end'], sep)}\n{textwrap.fill(text[x['id']], 42)}\n" for i, x in enumerate(timing(p)["lines"], 1))
    return body if kind == "srt" else "WEBVTT\n\n" + body


def checklist(p):
    c = p.get("claims", [])
    rows = [("Every claim verified", bool(c) and all(x["status"] == "verified" for x in c)), ("Sources listed", bool(p.get("sources"))), ("Every line captioned", all(ln["caption"].strip() for _, ln in lines(p))),
            ("Every scene described", all(s["visual"].strip() for s in p["scenes"])), ("A limitation is on screen", any(s.get("onScreenLimit") for s in p["scenes"])), ("Length fits the format", timing(p)["fits"]),
            ("Asset rights cleared", all("clear" in (s.get("rights") or "").lower() for s in p["scenes"])), ("Qualified review recorded, if high-impact", p.get("impact") != "high" or bool(p.get("qualifiedReviewer"))),
            ("Approved by a named person", p.get("state") in ("Approved", "Scheduled", "Published"))]
    return rows


def checklist_md(p):
    return f"# {p['title']}: production checklist\n\nState: {p['state']}\n\n" + "\n".join(f"- [{'x' if ok else ' '}] {n}" for n, ok in checklist(p)) + "\n\n## Warnings\n\n" + ("\n".join("- " + w for w in review(p)) or "None") + "\n"


def script_md(p):
    timing(p)
    out = [f"# {p['title']}", "", f"{p['format']}. Series: {p['series']}. State: {p['state']}. Language: {p.get('language', 'en')}.", ""]
    for s in p["scenes"]:
        out += [f"## {s['title']} ({s['start']:.0f} to {s['end']:.0f} s)", "", f"*On screen:* {s['visual']}", "", *[f"{ln['text']}" + (f" `{' '.join(ln['claims'])}`" if ln["claims"] else "") + "\n" for ln in s["lines"]]]
    out += ["## Claims", "", *[f"- `{c['id']}` ({c['status']}) {c['claim']} Evidence: {c['evidence']} Source: {c['source']}" for c in p.get("claims", [])], ""]
    return "\n".join(out)


def social(p, media=None, public_url=None):
    """Drafts for each platform, made only from verified lines. Nothing here is posted."""
    bad = [c["id"] for c in p.get("claims", []) if c["status"] != "verified"]
    if bad or not p.get("claims"):
        raise Refused(f"Social packages need verified claims. Not ready: {', '.join(bad) or 'no claims recorded'}.")
    ls = [ln["caption"] for _, ln in lines(p)]
    src = "\n".join(f"- {s}" for s in p["sources"])
    lim = next((s["onScreenLimit"] for s in p["scenes"] if s.get("onScreenLimit")), "")
    limit = f"One limit to keep in mind: {lim}" if lim else ""
    where = f"Sources and data: {public_url}" if public_url else "Sources are listed on the film's page."
    slides = [s["lines"] and " ".join(ln["caption"] for ln in s["lines"]) for s in p["scenes"]]
    return {
        "instagram-caption.txt": "\n\n".join(x for x in (ls[0], " ".join(ls[1:4]), limit, where) if x) + "\n",
        "instagram-carousel.md": "\n\n".join(f"## Slide {i}\n\n{t}" for i, t in enumerate([p["title"], *slides, f"{limit}\n\n{where}"], 1)) + "\n",
        "linkedin-post.txt": "\n\n".join(x for x in (ls[0], *slides[1:], limit, where) if x) + "\n",
        "youtube-description.txt": f"{p.get('dek') or ls[0]}\n\n" + (("Chapters\n" + "\n".join(f"{int(c['start']) // 60}:{int(c['start']) % 60:02d} {c['title']}" for c in media["chapters"]) + "\n\n") if media else "") + f"Sources\n{src}\n\n{limit}\n",
        "newsletter.md": f"## {p['title']}\n\n{' '.join(ls)}\n\n{limit}\n\n{where}\n",
        "documentary-outline.md": f"# {p['title']}: longer version\n\n" + "\n".join(f"{i}. {s['title']}. {s['visual']}" for i, s in enumerate(p["scenes"], 1)) + "\n",
        "headlines.txt": "\n".join(dict.fromkeys([p["title"], ls[0].rstrip("."), f"{p['title']}: what the numbers say", ls[-1].rstrip(".")])) + "\n",
        "sources.md": f"# Sources for {p['title']}\n\n{src}\n\n" + "\n".join(f"- `{c['id']}` {c['claim']} ({c['evidence']})" for c in p["claims"]) + "\n",
        "transcript.txt": "\n".join(ls) + "\n",
    }


def published(slug):
    """A released film in the same shape as a private project."""
    prod = next(p for p in load(ROOT / "content/productions/productions.json") if p["slug"] == slug)
    src = {s["id"]: s for s in load(ROOT / "content/evidence/sources.json")}
    cl = [c for c in load(ROOT / "content/evidence/claims.json") if c["production"] == prod["id"]]
    f = load(ROOT / f"production/films/{slug}.json")
    return {**prod, "scenes": f["scenes"], "format": "60 seconds", "language": "en", "claims": [{**c, "source": ", ".join(src[s]["title"] for s in c["source"])} for c in cl],
            "sources": [f"{', '.join(src[s]['authors'])} ({src[s]['year']}). {src[s]['title']}. {src[s]['url']}" for s in prod["sources"]]}


def ics(items, zone="America/New_York"):
    """Calendar file with a proper New York time zone, so entries stay put across clock changes."""
    e = lambda s: s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")
    out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//NaadForge//Editorial calendar//EN", "CALSCALE:GREGORIAN", "BEGIN:VTIMEZONE", f"TZID:{zone}",
           "BEGIN:DAYLIGHT", "TZOFFSETFROM:-0500", "TZOFFSETTO:-0400", "TZNAME:EDT", "DTSTART:20070311T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU", "END:DAYLIGHT",
           "BEGIN:STANDARD", "TZOFFSETFROM:-0400", "TZOFFSETTO:-0500", "TZNAME:EST", "DTSTART:20071104T020000", "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU", "END:STANDARD", "END:VTIMEZONE"]
    for i in items:
        d = dt.datetime.fromisoformat(f"{i['date']}T{i['time']}")
        out += ["BEGIN:VEVENT", f"UID:{i['id']}@naad-forge", f"DTSTAMP:{dt.datetime.now(dt.timezone.utc):%Y%m%dT%H%M%SZ}", f"DTSTART;TZID={zone}:{d:%Y%m%dT%H%M%S}", f"DTEND;TZID={zone}:{d + dt.timedelta(minutes=30):%Y%m%dT%H%M%S}",
                f"SUMMARY:{e(i['title'])}", f"DESCRIPTION:{e(i['note'])}", "STATUS:TENTATIVE", "END:VEVENT"]
    folded = []
    for ln in out + ["END:VCALENDAR"]:
        b = ln.encode()
        while len(b) > 73:
            k = 73
            while (b[k] & 0xC0) == 0x80:
                k -= 1
            folded.append(b[:k].decode())
            b = b" " + b[k:]
        folded.append(b.decode())
    return "\r\n".join(folded) + "\r\n"


SLOTS = {0: ("Research-based scientific reel", "Instagram", "the-world-in-data"), 1: ("Research breakdown or visual data story", "LinkedIn", "research-decoded"), 2: ("Datawise educational short", "Instagram", "datawise-originals"),
         3: ("Behind the scenes at Sahil Lab", "Instagram", "inside-sahil-lab"), 4: ("AI experiment, technology investigation or product demo", "YouTube", "ai-under-test"), 5: ("Long-form documentary", "YouTube", "can-we-predict-it"), 6: ("Weekly research summary and newsletter draft", "Website", "research-decoded")}


def plan(start, weeks, projects=(), first_saturday=None):
    """The weekly plan. A slot holds a title only if a project is approved; otherwise it stays open."""
    ready = [p for p in projects if p["state"] in ("Approved", "Scheduled")]
    monday, out = start - dt.timedelta(days=start.weekday()), []
    first_saturday = first_saturday or monday + dt.timedelta(days=5)
    for i in range(weeks * 7):
        d = monday + dt.timedelta(days=i)
        if d < start:
            continue
        name, platform, series = SLOTS[d.weekday()]
        if d.weekday() == 5 and ((d - first_saturday).days // 7) % 2:
            continue
        fit = next((p for p in ready if p["series"] == series), None)
        if fit:
            ready.remove(fit)
        out.append({"id": f"{d}-{series}", "date": d.isoformat(), "time": "11:07", "title": fit["title"] if fit else f"Open slot: {name}", "platform": platform, "series": series, "project": fit and fit["slug"], "eligible": bool(fit),
                    "note": "Approved and ready to publish by hand." if fit else "Nothing approved for this slot. Leave it empty rather than fill it."})
    return out


def postpone(calendar, projects, today):
    """Move any dated project that is not approved to the next free day of the same kind. Dates never override checks."""
    state, moved = {p["slug"]: p["state"] for p in projects}, []
    taken = {c["date"] for c in calendar if c.get("project")}
    for c in calendar:
        if c.get("project") and state.get(c["project"]) not in ("Approved", "Scheduled", "Published") and c["date"] <= today.isoformat():
            d = dt.date.fromisoformat(c["date"])
            while d <= today or d.isoformat() in taken:
                d += dt.timedelta(days=7)
            moved.append((c["project"], c["date"], d.isoformat()))
            taken.add(d.isoformat())
            c.update(date=d.isoformat(), eligible=False, note=f"Postponed from {c['date']}: not approved.")
    return moved


def json_text(p):
    return json.dumps(p, ensure_ascii=False, indent=2) + "\n"
