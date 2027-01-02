"""Editorial workflow: states, transitions, duplicate detection and scoring.

States are moved only by `advance`, which refuses skips, checks what each step
needs and writes an audit entry. Approval needs a named person.
"""
import datetime as dt
import re
import unicodedata

from .paths import CONTENT, load

STATES = ["Discovered", "Screening", "Researching", "Evidence incomplete", "Verified", "Drafting", "Storyboarding", "Rendering",
          "Awaiting review", "Revision required", "Approved", "Scheduled", "Published", "Corrected", "Withdrawn"]
NEXT = {
    "Discovered": {"Screening", "Withdrawn"}, "Screening": {"Researching", "Withdrawn"},
    "Researching": {"Evidence incomplete", "Verified", "Withdrawn"}, "Evidence incomplete": {"Researching", "Withdrawn"},
    "Verified": {"Drafting", "Withdrawn"}, "Drafting": {"Storyboarding", "Revision required", "Withdrawn"},
    "Storyboarding": {"Rendering", "Revision required", "Withdrawn"}, "Rendering": {"Awaiting review", "Withdrawn"},
    "Awaiting review": {"Approved", "Revision required", "Withdrawn"}, "Revision required": {"Drafting", "Storyboarding", "Rendering", "Researching", "Withdrawn"},
    "Approved": {"Scheduled", "Published", "Revision required", "Withdrawn"}, "Scheduled": {"Published", "Approved", "Revision required", "Withdrawn"},
    "Published": {"Corrected", "Withdrawn"}, "Corrected": {"Corrected", "Withdrawn"}, "Withdrawn": set(),
}
CRITERIA = ("credibility", "education", "relevance", "originality", "visual", "evidence", "timeliness")
MACHINE = {"", "ai", "auto", "automation", "bot", "claude", "chatgpt", "gemini", "system", "naad", "github-actions"}


class Refused(ValueError):
    """A transition or score that the rules do not allow."""


def now():
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def advance(item, to, by, note="", at=None):
    cur = item.get("state", "Discovered")
    if to not in STATES:
        raise Refused(f"'{to}' is not a workflow state.")
    if to not in NEXT[cur]:
        raise Refused(f"'{cur}' cannot move to '{to}'. Allowed: {', '.join(sorted(NEXT[cur])) or 'none'}.")
    if to == "Verified" and not (item.get("sources") and all(c.get("status") == "verified" for c in item.get("claims", [])) and item.get("claims")):
        raise Refused("Verified needs at least one source and every claim verified.")
    if to == "Approved":
        if by.strip().lower() in MACHINE:
            raise Refused("Approval needs a named person. Automation cannot approve.")
        if item.get("impact") == "high" and not item.get("qualifiedReviewer"):
            raise Refused("High-impact or disputed claims need a qualified reviewer on record before approval.")
    if to in ("Corrected", "Withdrawn") and not note:
        raise Refused(f"'{to}' needs a note that explains it.")
    entry = {"from": cur, "to": to, "by": by, "at": at or now(), "note": note}
    return {**item, "state": to, "history": [*item.get("history", []), entry]}


def norm_doi(s):
    s = re.sub(r"^(https?://(dx\.)?doi\.org/|doi:)", "", (s or "").strip().lower())
    return s if re.fullmatch(r"10\.\d{4,9}/\S+", s) else None


def norm_title(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return " ".join(re.findall(r"[a-z0-9]+", re.sub(r"<[^>]+>", " ", s)))


def is_duplicate(a, b):
    """Same DOI, or nearly the same title words. A preprint and its paper count as one."""
    da, db = norm_doi(a.get("doi")), norm_doi(b.get("doi"))
    if da and da == db:
        return True
    ta, tb = set(norm_title(a.get("title")).split()), set(norm_title(b.get("title")).split())
    return min(len(ta), len(tb)) >= 4 and len(ta & tb) / len(ta | tb) >= 0.85


def dedupe(items):
    kept, dropped = [], []
    for it in items:
        twin = next((k for k in kept if is_duplicate(it, k)), None)
        if twin is None:
            kept.append(it)
        else:
            dropped.append(it)
            twin.setdefault("alsoFoundIn", []).append(it.get("origin"))
    return kept, dropped


def weights():
    w = load(CONTENT / "editorial-weights.json")["weights"]
    if set(w) != set(CRITERIA) or abs(sum(w.values()) - 100) > 1e-9 or min(w.values()) < 0:
        raise Refused("Editorial weights must cover the seven criteria, be zero or more, and add to 100.")
    return w


TERMS = {"visual": ("visuali", "graph", "chart", "map", "distribution", "simulation", "trajectory", "pattern"),
         "education": ("misinterpret", "misconception", "understanding", "guide", "literacy", "explain", "bias", "uncertainty", "paradox"),
         "relevance": ("public", "climate", "health", "education", "energy", "trust", "policy", "population", "society", "artificial intelligence", "language model")}


def score(item, w=None, today=None):
    """Editorial priority from 0 to 100, with a reason for every part.

    It ranks what to look at next. It says nothing about whether a study is right.
    """
    w = w or weights()
    text = f"{item.get('title', '')} {item.get('abstract', '')}".lower()
    today = today or dt.date.today()
    kind = item.get("evidenceType", "Unverified claims")
    parts, why = {}, {}
    cred = {"Systematic reviews": 1, "Meta-analyses": 1, "Peer-reviewed research": .8, "Government statistics": .85, "Institutional reports": .6, "Preprints": .4}.get(kind, .1)
    if item.get("retracted"):
        cred = 0
    parts["credibility"], why["credibility"] = cred, "Retracted" if item.get("retracted") else kind
    for c in ("education", "relevance", "visual"):
        hit = [t for t in TERMS[c] if t in text]
        parts[c], why[c] = min(1, .25 + .25 * len(hit)), ("mentions " + ", ".join(hit[:3])) if hit else "no listed terms found"
    cites = item.get("citations")
    parts["originality"] = .5 if cites is None else (1 if cites < 5 else .7 if cites < 50 else .4)
    why["originality"] = "citation count unknown" if cites is None else f"{cites} citations: less covered scores higher"
    ev = [bool(norm_doi(item.get("doi"))), bool(item.get("abstract")), bool(item.get("openAccess"))]
    parts["evidence"], why["evidence"] = sum(ev) / 3, f"DOI {'yes' if ev[0] else 'no'}, abstract {'yes' if ev[1] else 'no'}, open access {'yes' if ev[2] else 'no'}"
    try:
        age = (today - dt.date.fromisoformat((item.get("date") or "")[:10])).days
        parts["timeliness"], why["timeliness"] = max(0, 1 - max(age, 0) / 365), f"{age} days old"
    except ValueError:
        parts["timeliness"], why["timeliness"] = 0, "no exact date"
    total = round(sum(parts[c] * w[c] for c in CRITERIA), 1)
    ok = parts["evidence"] >= 2 / 3 and cred >= .4 and not item.get("retracted")
    return {"score": total, "parts": {c: round(parts[c] * w[c], 1) for c in CRITERIA}, "why": why, "meetsMinimumEvidence": ok}


def formats(item):
    t = f"{item.get('title', '')} {item.get('abstract', '')}".lower()
    out = ["Research Decoded story"]
    if any(k in t for k in ("simulation", "distribution", "bias", "paradox")):
        out.append("Interactive demonstration")
    if any(k in t for k in TERMS["visual"]):
        out.append("60-second film")
    return out
