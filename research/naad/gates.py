"""Publication gate. A production that fails any check cannot be built or deployed."""
import json
import re

from . import build_data
from .calc import CALC, run
from .paths import CONTENT, ROOT, load
from .pipeline import STATES, is_duplicate, norm_doi

NEED_P = ("id", "type", "slug", "title", "dek", "series", "topics", "state", "publishedAt", "verifiedAt", "versions", "corrections", "withdrawn", "review", "authorization", "sources", "accessibility")
NEED_C = ("id", "production", "claim", "source", "sourceLocation", "evidence", "calculation", "status", "limitations", "reviewedAt", "reviewMethod", "reviewer", "kind", "impact")
FILM = ("short", "original")
NUM = re.compile(r"(?<![\w-])[+-]?\d[\d,]*(?:\.\d+)?")


def numbers(s):
    return {n.replace(",", "").lstrip("+") for n in NUM.findall(s)}


def check_claim(c, sources):
    e = [f"{c.get('id', '?')}: missing field '{k}'" for k in NEED_C if k not in c]
    if e:
        return e
    cid = c["id"]
    if not c["source"]:
        e.append(f"{cid}: no source")
    e += [f"{cid}: source '{s}' is not in the register" for s in c["source"] if s not in sources]
    e += [f"{cid}: source '{s}' is retracted" for s in c["source"] if "retract" in sources.get(s, {}).get("status", "").lower()]
    if c["status"] != "verified":
        e.append(f"{cid}: status is '{c['status']}', not verified")
    if c["impact"] == "high" and not c["reviewer"]:
        e.append(f"{cid}: high-impact claim without a named human reviewer")
    if c["kind"] == "computed":
        if c["calculation"] not in CALC:
            return e + [f"{cid}: no calculation '{c['calculation']}'"]
        got = run(c["calculation"])
        for k, want in c["expect"].items():
            if k not in got:
                e.append(f"{cid}: calculation gives no '{k}'")
            elif isinstance(want, list):
                if abs(got[k] - want[0]) > want[1]:
                    e.append(f"{cid}: '{k}' recomputes to {got[k]}, the claim says {want[0]}")
            elif got[k] != want:
                e.append(f"{cid}: '{k}' recomputes to {got[k]}, the claim says {want}")
    return e


def check_film(p, film, timing, media, claims):
    e, pid = [], p["id"]
    mine = {c["id"]: c for c in claims}
    for s in film["scenes"]:
        for ln in s["lines"]:
            e += [f"{pid}: line {ln['id']} cites unknown claim {c}" for c in ln["claims"] if c not in mine]
            backed = set().union(*(numbers(mine[c]["claim"] + " " + mine[c]["evidence"]) for c in ln["claims"] if c in mine), set())
            loose = numbers(ln["caption"]) - backed
            if loose:
                e.append(f"{pid}: line {ln['id']} states {', '.join(sorted(loose))} without a claim that contains it")
            if not ln["caption"].strip():
                e.append(f"{pid}: line {ln['id']} has no caption")
    want = [ln["id"] for s in film["scenes"] for ln in s["lines"]]
    if [t["id"] for t in timing["lines"]] != want:
        e.append(f"{pid}: caption timing does not match the script")
    if any(a["end"] > b["start"] for a, b in zip(timing["lines"], timing["lines"][1:])):
        e.append(f"{pid}: captions overlap")
    return e + check_media(p, media)


def check_media(p, media):
    e, m = [], media.get(p["slug"])
    if not m:
        return [f"{p['id']}: no media in the manifest"]
    for f in m["files"]:
        path = ROOT / "public" / f["path"]
        if not path.exists():
            e.append(f"{p['id']}: missing media file {f['path']}")
        elif path.stat().st_size != f["bytes"]:
            e.append(f"{p['id']}: {f['path']} is not the size the manifest records")
    for kind in ("captions", "poster", "transcript"):
        if not m.get(kind) or not (ROOT / "public" / m[kind]).exists():
            e.append(f"{p['id']}: missing {kind}")
    return e


def check_production(p, sources, series, topics, claims):
    e = [f"{p.get('id', '?')}: missing field '{k}'" for k in NEED_P if k not in p]
    if e:
        return e
    pid = p["id"]
    if p["state"] not in STATES:
        e.append(f"{pid}: unknown state '{p['state']}'")
    if p["state"] not in ("Published", "Corrected", "Withdrawn"):
        e.append(f"{pid}: state '{p['state']}' must not be in the public content folder")
    if not (p["authorization"] or {}).get("by"):
        e.append(f"{pid}: no named person authorized release")
    if not re.fullmatch(r"[a-z0-9-]+", p["slug"]):
        e.append(f"{pid}: slug is not URL-safe")
    if p["series"] not in series:
        e.append(f"{pid}: unknown series '{p['series']}'")
    e += [f"{pid}: unknown topic '{t}'" for t in p["topics"] if t not in topics]
    e += [f"{pid}: source '{s}' is not in the register" for s in p["sources"] if s not in sources]
    if not p["sources"] and not p.get("simulated"):
        e.append(f"{pid}: no sources")
    used = {s for c in claims for s in c["source"]}
    if used - set(p["sources"]):
        e.append(f"{pid}: claims use sources the page does not list: {', '.join(sorted(used - set(p['sources'])))}")
    if p["type"] in ("short", "story") and not claims:
        e.append(f"{pid}: no claims in the ledger")
    return e


def check_all(root=CONTENT, films=True):
    prod, claims = load(root / "productions/productions.json"), load(root / "evidence/claims.json")
    sources = {s["id"]: s for s in load(root / "evidence/sources.json")}
    series, topics = {s["slug"] for s in load(root / "series/series.json")}, {t["slug"] for t in load(root / "topics.json")}
    media = load(root / "productions/media.json") if (root / "productions/media.json").exists() else {}
    e = []
    for key in ("id", "slug"):
        seen = [p[key] for p in prod]
        e += [f"Duplicate production {key}: {x}" for x in sorted({x for x in seen if seen.count(x) > 1})]
    e += [f"Possible duplicate episodes: {a['id']} and {b['id']}" for i, a in enumerate(prod) for b in prod[i + 1:] if is_duplicate(a, b)]
    ids = [c.get("id") for c in claims]
    e += [f"Duplicate claim id: {x}" for x in sorted({x for x in ids if ids.count(x) > 1})]
    e += [f"{s['id']}: invalid DOI '{s['doi']}'" for s in sources.values() if s.get("doi") and not norm_doi(s["doi"])]
    e += [f"{s['id']}: source URL must be https" for s in sources.values() if not s["url"].startswith("https://")]
    for c in claims:
        e += check_claim(c, sources)
        if c.get("production") not in {p["id"] for p in prod}:
            e.append(f"{c.get('id')}: belongs to no published production")
    for p in prod:
        mine = [c for c in claims if c.get("production") == p["id"]]
        e += check_production(p, sources, series, topics, mine)
        if films and p["type"] == "short":
            f, t = ROOT / f"production/films/{p['slug']}.json", ROOT / f"production/timing/{p['slug']}.json"
            e += check_film(p, load(f), load(t), media, mine) if f.exists() and t.exists() else [f"{p['id']}: script or timing is missing"]
        elif films and p["type"] == "original":
            e += check_media(p, media)
    for a in load(root / "assets.json"):
        if a.get("rights") != "cleared" or not a.get("license"):
            e.append(f"{a['id']}: rights are not cleared")
    for name, fresh in {"faithful": build_data.faithful(), "ucb": build_data.ucb(), "gistemp": build_data.gistemp(), "ci-simulation": build_data.ci_simulation(), "co2": build_data.co2()}.items():
        if json.loads(json.dumps(fresh)) != load(ROOT / f"data/derived/{name}.json"):
            e.append(f"data/derived/{name}.json does not match the raw data. Run: npm run data")
    return e, {"productions": len(prod), "claims": len(claims), "sources": len(sources)}
