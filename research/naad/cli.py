"""NaadForge command line. Run `npm run naad -- <command>` or `PYTHONPATH=research python3 -m naad <command>`."""
import argparse
import datetime as dt
import json
import pathlib
import re
import sys

from . import analytics, build_data, connectors, gates, schedule, scripts
from .paths import CONTENT, ROOT, WORKSPACE, load, save
from .pipeline import Refused, advance, now

OUT = WORKSPACE / "research"


def projects():
    return [load(p) for p in sorted((WORKSPACE / "projects").glob("*.json"))]


def project(slug):
    if not re.fullmatch(r"[a-z0-9-]+", slug):
        raise Refused("Project names use lower-case letters, digits and hyphens.")
    p = WORKSPACE / f"projects/{slug}.json"
    if p.exists():
        return load(p), p
    try:
        return scripts.published(slug), None
    except (StopIteration, FileNotFoundError):
        raise Refused(f"No project called '{slug}'.") from None


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="")
    print("wrote", path.relative_to(ROOT) if path.is_relative_to(ROOT) else path)


def cmd_data(a):
    print("built", ", ".join(build_data.build()))


def cmd_discover(a):
    st, kept, dropped = connectors.discover(pathlib.Path(a.out) if a.out else OUT, force=a.force)
    for n, s in st.items():
        print(f"{n}: " + (f"{s['items']} items{' (cached)' if s.get('cached') else ''}" if s["ok"] else f"unavailable, {s['error']}. " + ("Using the last good copy." if s["usingLastGood"] else "No earlier copy.")))
    print(f"{len(kept)} kept, {len(dropped)} duplicates removed")
    return 0 if any(s["ok"] for s in st.values()) else 1


def cmd_candidates(a):
    r = connectors.candidates(pathlib.Path(a.out) if a.out else OUT)
    print(r["note"])
    for i in r["items"][:12]:
        print(f"{i['score']:5.1f}  {i['evidenceType']}: {i['title'][:90]}")


def cmd_check(a):
    e, s = gates.check_all(films=not a.no_films)
    print(f"Checked {s['productions']} productions, {s['claims']} claims, {s['sources']} sources.")
    for x in e:
        print("FAIL", x)
    print("Release checks passed." if not e else f"{len(e)} problem{'s' if len(e) != 1 else ''}. Nothing can be published until these are fixed.")
    return 1 if e else 0


def cmd_sources(a):
    """Check live DOIs, retractions and dataset changes. Reports; never edits content."""
    import hashlib
    bad, notes = [], []
    for s in load(CONTENT / "evidence/sources.json"):
        if s["doi"]:
            ok = False
            try:
                m = json.loads(connectors.fetch(f"https://api.crossref.org/works/{s['doi']}"))["message"]
                ok = True
                notes += [f"{s['id']}: Crossref records a {u.get('type')}" for u in m.get("updated-by", [])]
            except (connectors.SourceDown, ValueError):
                try:
                    r = json.loads(connectors.fetch(f"https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=DOI:%22{s['doi']}%22&format=json&resultType=core"))["resultList"]["result"]
                    ok = bool(r)
                    notes += [f"{s['id']}: Europe PMC marks it as retracted" for x in r if "retract" in json.dumps(x.get("pubTypeList", "")).lower()]
                except (connectors.SourceDown, ValueError, KeyError):
                    notes.append(f"{s['id']}: could not be checked, both indexes were unavailable")
                    continue
            if not ok:
                bad.append(f"{s['id']}: DOI {s['doi']} was not found")
    try:
        live = connectors.fetch("https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv")
        old = (build_data.RAW / "gistemp-v4-global.csv").read_bytes()
        if hashlib.sha256(live).digest() != hashlib.sha256(old).digest():
            col = lambda b: {r.split(",")[0]: r.split(",")[13] for r in b.decode().splitlines()[2:] if len(r.split(",")) > 13}
            o, n = col(old), col(live)
            ch = {y: (o[y], n[y]) for y in o if y in n and o[y] != n[y] and "*" not in o[y]}
            notes.append(f"gistemp-v4: NASA has updated the table. {len(ch)} annual values differ from ours" + (f", for example {list(ch.items())[:3]}" if ch else ""))
    except connectors.SourceDown as e:
        notes.append(f"gistemp-v4: {e}")
    for x in notes:
        print("NOTE", x)
    for x in bad:
        print("FAIL", x)
    save(pathlib.Path(a.out or OUT) / "source-check.json", {"checkedAt": now(), "problems": bad, "notes": notes})
    print("All identifiers were found." if not bad else "")
    return 1 if bad else 0


def cmd_new(a):
    p = WORKSPACE / f"projects/{a.slug}.json"
    if p.exists():
        raise Refused(f"'{a.slug}' already exists.")
    t = load(ROOT / f"production/templates/{a.series}.json")
    for s in t["scenes"]:
        s["rights"] = "Not recorded"
    save(p, t | {"id": f"DR-{dt.datetime.now():%y%m%d%H%M%S}", "slug": a.slug, "title": a.title or a.slug.replace("-", " ").capitalize(), "format": a.format, "language": a.language, "sources": [], "claims": [], "state": "Discovered", "history": [], "impact": "standard"})
    print("wrote", p.relative_to(ROOT))


def cmd_script(a):
    p, _ = project(a.slug)
    write(WORKSPACE / f"exports/{a.slug}/script.md", scripts.script_md(p))
    t = scripts.timing(p)
    print(f"About {t['total']} s at {t['wpm']} words a minute, target {t['target']} s")
    for w in scripts.review(p):
        print("WARN", w)


def cmd_storyboard(a):
    p, _ = project(a.slug)
    t = scripts.timing(p)
    write(WORKSPACE / f"exports/{a.slug}/storyboard.json", scripts.json_text({"title": p["title"], "total": t["total"], "scenes": p["scenes"], "lines": t["lines"]}))
    write(WORKSPACE / f"exports/{a.slug}/checklist.md", scripts.checklist_md(p))


def cmd_captions(a):
    p, _ = project(a.slug)
    for k in ("srt", "vtt"):
        write(WORKSPACE / f"exports/{a.slug}/captions.{k}", scripts.captions(p, k))


def cmd_social(a):
    p, private = project(a.slug)
    media, url = None, None
    if private is None:
        media = load(CONTENT / "productions/media.json").get(a.slug)
        url = f"https://sahillab.com/naad-forge/shorts/{a.slug}/"
    for n, t in scripts.social(p, media, url).items():
        write(WORKSPACE / f"social/{a.slug}/{n}", t)
    print("Drafts only. Nothing has been posted.")


def cmd_calendar(a):
    c = scripts.plan(dt.date.fromisoformat(a.start) if a.start else dt.date.today(), a.weeks, projects())
    save(WORKSPACE / "calendar.json", c)
    write(WORKSPACE / "exports/editorial-calendar.ics", scripts.ics(c))
    print(f"{len(c)} slots, {sum(x['eligible'] for x in c)} with approved work")


def cmd_advance(a):
    p, path = project(a.slug)
    if path is None:
        raise Refused("Published work changes through the corrections process, not here.")
    if a.reviewer:
        p["qualifiedReviewer"] = a.reviewer
    save(path, advance(p, a.to, a.by, a.note))
    print(f"{a.slug} is now '{a.to}'")


def cmd_dispatch(a):
    """Weekly letter, as a draft for an editor."""
    prod, res = load(CONTENT / "productions/productions.json"), load(CONTENT / "research/research.json")
    r, base, d = res[0], "https://sahillab.com/naad-forge/", a.date or dt.date.today().isoformat()
    kinds = {"original": "originals", "short": "shorts", "story": "stories", "visual": "visuals"}
    md = f"""# Naad Dispatch, {d}

*Draft. Not approved, not sent.*

## Research discovery of the week

**{r['title']}** {r['summary']} [Read our summary]({base}research/{r['slug']}/)

## One important chart

NASA's temperature record, drawn three ways without changing a number. [Watch the film]({base}shorts/one-record-three-stories/)

## One idea, explained

A 95 percent confidence interval describes how often a method succeeds, not how likely one result is to be right. [Watch the film]({base}shorts/confident-in-what/)

## One limitation

{r['limits'][0]}

## New from NaadForge

""" + "\n".join(f"- [{p['title']}]({base}{kinds[p['type']]}/{p['slug']}/). {p['dek']}" for p in prod[:6]) + f"""

## From Sahil Lab

When our simulation gave 99 hits instead of 95, we kept it. [Here is why]({base}stories/the-seed-came-up-99/)

## Recommended reading

""" + "\n".join(f"- {s['title']} ({s['publisher']}, {s['year']}). {s['url']}" for s in load(CONTENT / "evidence/sources.json") if s["id"] in ("greenland-2016", "vanderbles-2020", "hunter-2026")) + "\n"
    write(WORKSPACE / f"dispatch/{d}.md", md)
    import html
    inline = lambda s: re.sub(r"\[([^\]]+)\]\((https://[^)]+)\)", r'<a href="\2">\1</a>', re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)", r"<em>\1</em>", html.escape(s))))
    out, ul = [], False
    for ln in md.splitlines():
        if ln.startswith("- "):
            out.append(("" if ul else "<ul>") + f"<li>{inline(ln[2:])}</li>")
            ul = True
            continue
        if ul:
            out.append("</ul>")
            ul = False
        if ln.startswith("#"):
            n = len(ln) - len(ln.lstrip("#"))
            out.append(f"<h{n}>{inline(ln[n + 1:])}</h{n}>")
        elif ln:
            out.append(f"<p>{inline(ln)}</p>")
    out += ["</ul>"] if ul else []
    write(WORKSPACE / f"dispatch/{d}.html", '<!doctype html><html lang="en"><meta charset="utf-8"><title>Naad Dispatch draft</title><style>body{font:17px/1.6 Georgia,serif;max-width:38rem;margin:3rem auto;padding:0 1.25rem;color:#12110f}h1,h2{font-family:Arial,sans-serif;line-height:1.15}h2{margin-top:2.2em;font-size:1.15rem;border-top:1px solid #cbc4b5;padding-top:1em}a{color:#b93605}@page{margin:22mm}@media print{body{margin:0;max-width:none}}</style>' + "".join(out) + "</html>\n")


def cmd_scheduled(a):
    """Run whatever is due. Each job runs once per slot; a failed job is retried at the next check."""
    out = pathlib.Path(a.state)
    out.mkdir(parents=True, exist_ok=True)
    lp = out / "ledger.json"
    ledger = load(lp) if lp.exists() else {}
    ns = lambda **k: argparse.Namespace(**({"out": str(out), "force": False, "no_films": False} | k))

    def counts():
        ps = [p["state"] for p in projects()]
        print(f"{len(ps)} private projects on this machine; drafts are prepared locally with the Studio, never in public runs")
    jobs = {"discover": lambda: cmd_discover(ns()), "dedupe": lambda: cmd_discover(ns()), "candidates": lambda: cmd_candidates(ns()), "prepare": counts, "validate": lambda: cmd_check(ns()), "links": lambda: cmd_sources(ns()),
            "plan": lambda: cmd_candidates(ns()), "retractions": lambda: cmd_sources(ns()), "technical": lambda: cmd_check(ns()), "report": lambda: cmd_report(ns()), "integrity": lambda: (cmd_check(ns()) or 0) + (cmd_sources(ns()) or 0)}
    due = [(j, schedule.last_due(j, dt.datetime.now(dt.timezone.utc))) for j in a.only] if a.only else schedule.due(ledger)
    failed = []
    for job, slot in due:
        started = now()
        print(f"\n== {job} (slot {slot.astimezone(schedule.NY):%a %Y-%m-%d %H:%M} New York)")
        try:
            code = jobs[job]() or 0
        except Exception as e:  # noqa: BLE001 - one broken job must not stop the rest
            code = 1
            print("FAIL", type(e).__name__, e)
        rec = {"startedAt": started, "finishedAt": now(), "ok": code == 0, "trigger": a.trigger}
        if code == 0:
            rec["slot"] = slot.isoformat().replace("+00:00", "Z")
        else:
            failed.append(job)
            if job in ledger and ledger[job].get("slot"):
                rec["slot"] = ledger[job]["slot"]
        ledger[job] = rec
        save(lp, ledger)
    print("\nNothing was due." if not due else f"\n{len(due) - len(failed)} of {len(due)} jobs succeeded.")
    return 1 if failed else 0


def cmd_report(a):
    out = pathlib.Path(a.out) if a.out else OUT
    ledger = load(out / "ledger.json") if (out / "ledger.json").exists() else {}
    prod = load(CONTENT / "productions/productions.json")
    save(out / "report.json", {"generatedAt": now(), "published": len(prod), "claims": len(load(CONTENT / "evidence/claims.json")), "corrections": len(load(CONTENT / "corrections/log.json")),
                               "audience": "No audience data is held in this repository.", "jobs": {k: {"ok": v["ok"], "last": v["finishedAt"]} for k, v in ledger.items()}})
    print(f"Weekly report: {len(prod)} published pieces. No audience numbers are available here.")


def cmd_import(a):
    rows = analytics.parse(pathlib.Path(a.file).read_bytes(), pathlib.Path(a.file).name, a.platform)
    p = WORKSPACE / "analytics/posts.json"
    old = load(p) if p.exists() else []
    key = lambda r: (r["platform"], r.get("title"), r.get("date"))
    merged = {key(r): r for r in [*old, *rows]}
    save(p, list(merged.values()))
    print(f"{len(rows)} rows read, {len(merged)} posts stored on this computer")


def cmd_recover(a):
    """Remove half-written files and rebuild derived data after an interrupted run."""
    junk = [p for d in ("public/media", ".cache", "workspace", "data", "content") if (ROOT / d).exists() for p in (ROOT / d).rglob("*") if p.is_file() and (".part." in p.name or p.name.endswith(".tmp"))]
    for p in junk:
        p.unlink()
    build_data.build()
    print(f"Removed {len(junk)} partial files and rebuilt the data. Finished files were left alone.")
    return cmd_check(argparse.Namespace(no_films=False))


def cmd_studio(a):
    from .studio import serve
    serve(a.port)


def main(argv=None):
    ap = argparse.ArgumentParser(prog="naad", description=__doc__)
    sp = ap.add_subparsers(dest="cmd", required=True)

    def add(name, f, *args):
        s = sp.add_parser(name, help=(f.__doc__ or "").strip().split("\n")[0])
        for flags, kw in args:
            s.add_argument(*flags, **kw)
        s.set_defaults(f=f)
    slug, out = (("slug",), {}), (("--out",), {})
    add("data", cmd_data); add("discover", cmd_discover, out, (("--force",), {"action": "store_true"})); add("candidates", cmd_candidates, out)
    add("check", cmd_check, (("--no-films",), {"action": "store_true"})); add("sources", cmd_sources, out)
    add("new", cmd_new, slug, (("--series",), {"default": "60-seconds-of-science"}), (("--title",), {}), (("--format",), {"default": "60 seconds", "choices": list(scripts.FORMATS)}), (("--language",), {"default": "en", "choices": list(scripts.WPM)}))
    for n, f in (("script", cmd_script), ("storyboard", cmd_storyboard), ("captions", cmd_captions), ("social", cmd_social)):
        add(n, f, slug)
    add("calendar", cmd_calendar, (("--start",), {}), (("--weeks",), {"type": int, "default": 12}))
    add("advance", cmd_advance, slug, (("to",), {}), (("--by",), {"required": True}), (("--note",), {"default": ""}), (("--reviewer",), {}))
    add("dispatch", cmd_dispatch, (("--date",), {})); add("import", cmd_import, (("file",), {}), (("--platform",), {"required": True, "choices": ["instagram", "linkedin", "youtube", "website"]}))
    add("scheduled", cmd_scheduled, (("--state",), {"required": True}), (("--only",), {"nargs": "*", "choices": list(schedule.JOBS)}), (("--trigger",), {"default": "local"}))
    add("report", cmd_report, out); add("recover", cmd_recover); add("studio", cmd_studio, (("--port",), {"type": int, "default": 4777}))
    a = ap.parse_args(argv)
    try:
        return a.f(a) or 0
    except Refused as e:
        print("Refused:", e, file=sys.stderr)
        return 2
