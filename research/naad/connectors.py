"""Read-only connectors to public research indexes.

Everything returned is untrusted text. It is cleaned, length-limited and stored
as data. Nothing in it is ever executed, rendered as HTML or followed as an
instruction, and no connector sends anything except the configured query.
"""
import datetime as dt
import hashlib
import html
import json
import random
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

from .paths import CONTENT, ROOT, load, save
from .pipeline import dedupe, formats, norm_doi, now, score

AGENT = "NaadForge/1.0 (https://github.com/sahiljangra12/naad-forge)"
HOSTS = {"api.crossref.org", "www.ebi.ac.uk", "export.arxiv.org", "eutils.ncbi.nlm.nih.gov", "api.openalex.org", "data.giss.nasa.gov", "raw.githubusercontent.com"}
GAP = {"export.arxiv.org": 3.1, "eutils.ncbi.nlm.nih.gov": 0.4}
MAX_BYTES = 20_000_000
_last = {}


class SourceDown(RuntimeError):
    """A source stayed unavailable after bounded retries."""


def fetch(url, tries=4, timeout=30, opener=urllib.request.urlopen, sleep=time.sleep):
    """GET with an allowlist, spacing per host, exponential backoff and a size limit."""
    u = urllib.parse.urlsplit(url)
    if u.scheme != "https" or u.hostname not in HOSTS:
        raise SourceDown(f"Host not on the allowlist: {u.hostname}")
    err = None
    for i in range(tries):
        wait = _last.get(u.hostname, 0) + GAP.get(u.hostname, 0.2) - time.monotonic()
        if wait > 0:
            sleep(wait)
        _last[u.hostname] = time.monotonic()
        try:
            with opener(urllib.request.Request(url, headers={"User-Agent": AGENT}), timeout=timeout) as r:
                b = r.read(MAX_BYTES + 1)
            if len(b) > MAX_BYTES:
                raise SourceDown(f"{u.hostname} sent more than {MAX_BYTES} bytes")
            return b
        except urllib.error.HTTPError as e:
            err = f"HTTP {e.code}"
            if e.code not in (408, 429, 500, 502, 503, 504):
                break
            after = e.headers.get("Retry-After") if e.headers else None
            pause = min(60, int(after)) if after and after.isdigit() else 2 ** i + random.random()
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            err, pause = str(getattr(e, "reason", e)), 2 ** i + random.random()
        if i < tries - 1:
            sleep(pause)
    raise SourceDown(f"{u.hostname}: {err}")


def clean(s, n=4000):
    s = html.unescape(re.sub(r"<[^>]+>", " ", html.unescape(s or "")))
    return re.sub(r"\s+", " ", "".join(c for c in s if c.isprintable() or c.isspace())).strip()[:n]


def record(origin, title, **k):
    base = {"origin": origin, "title": clean(title, 400), "authors": [], "date": None, "doi": None, "url": None, "publisher": None, "abstract": None,
            "evidenceType": "Unverified claims", "openAccess": None, "license": None, "citations": None, "retracted": False, "retrievedAt": now()}
    base.update(k)
    base["doi"] = norm_doi(base["doi"])
    base["abstract"] = clean(base["abstract"]) or None
    base["id"] = hashlib.sha256((base["doi"] or base["url"] or base["title"]).encode()).hexdigest()[:16]
    return base


def _ymd(parts):
    p = [x for x in (parts or []) if x]
    return "-".join(f"{x:02d}" if i else str(x) for i, x in enumerate(p)) or None


def crossref(q, n, since):
    p = urllib.parse.urlencode({"query": q, "rows": n, "filter": f"from-pub-date:{since},type:journal-article"})
    for m in json.loads(fetch(f"https://api.crossref.org/works?{p}"))["message"]["items"]:
        if m.get("title"):
            yield record("crossref", m["title"][0], authors=[clean(f"{a.get('given', '')} {a.get('family', '')}", 80) for a in m.get("author", [])][:30],
                         date=_ymd((m.get("issued", {}).get("date-parts") or [[]])[0]), doi=m["DOI"], url=f"https://doi.org/{m['DOI']}",
                         publisher=clean((m.get("container-title") or [m.get("publisher")])[0], 200), abstract=m.get("abstract"), evidenceType="Peer-reviewed research",
                         license=(m.get("license") or [{}])[0].get("URL"), openAccess="creativecommons" in json.dumps(m.get("license", "")), citations=m.get("is-referenced-by-count"),
                         retracted=any(x.get("type") == "retraction" for x in m.get("updated-by", [])))


def europepmc(q, n, since):
    p = urllib.parse.urlencode({"query": f"({q}) AND FIRST_PDATE:[{since} TO 3000-01-01]", "format": "json", "resultType": "core", "pageSize": n})
    for m in json.loads(fetch(f"https://www.ebi.ac.uk/europepmc/webservices/rest/search?{p}")).get("resultList", {}).get("result", []):
        types = " ".join(m.get("pubTypeList", {}).get("pubType", [])).lower()
        kind = "Preprints" if m.get("source") == "PPR" else "Meta-analyses" if "meta-analysis" in types else "Systematic reviews" if "systematic review" in types else "Peer-reviewed research"
        yield record("europepmc", m.get("title"), authors=[clean(a, 80) for a in (m.get("authorString") or "").rstrip(".").split(", ")][:30], date=m.get("firstPublicationDate"),
                     doi=m.get("doi"), url=f"https://europepmc.org/article/{m.get('source')}/{m.get('id')}", publisher=clean(m.get("journalInfo", {}).get("journal", {}).get("title"), 200),
                     abstract=m.get("abstractText"), evidenceType=kind, openAccess=m.get("isOpenAccess") == "Y", license=m.get("license"), citations=m.get("citedByCount"), retracted="retract" in types)


def arxiv(q, n, since):
    p = urllib.parse.urlencode({"search_query": "all:" + " AND all:".join(re.findall(r"[A-Za-z]+", q)), "max_results": n, "sortBy": "submittedDate"})
    ns = {"a": "http://www.w3.org/2005/Atom", "x": "http://arxiv.org/schemas/atom"}
    raw = fetch(f"https://export.arxiv.org/api/query?{p}")
    if b"<!DOCTYPE" in raw[:2000] or b"<!ENTITY" in raw:
        raise SourceDown("export.arxiv.org: unexpected XML declarations")
    for e in ET.fromstring(raw).findall("a:entry", ns):
        d = e.findtext("a:published", "", ns)[:10]
        if d >= since:
            yield record("arxiv", e.findtext("a:title", "", ns), authors=[clean(a.findtext("a:name", "", ns), 80) for a in e.findall("a:author", ns)][:30], date=d,
                         doi=e.findtext("x:doi", None, ns), url=e.findtext("a:id", "", ns).replace("http://", "https://"), publisher="arXiv", abstract=e.findtext("a:summary", "", ns),
                         evidenceType="Preprints", openAccess=True)


def pubmed(q, n, since):
    p = urllib.parse.urlencode({"db": "pubmed", "term": q, "retmax": n, "retmode": "json", "datetype": "pdat", "mindate": since.replace("-", "/"), "maxdate": "3000"})
    ids = json.loads(fetch(f"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?{p}"))["esearchresult"].get("idlist", [])
    if not ids:
        return
    res = json.loads(fetch("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?" + urllib.parse.urlencode({"db": "pubmed", "id": ",".join(ids), "retmode": "json"})))["result"]
    for i in ids:
        m = res.get(i, {})
        t = " ".join(m.get("pubtype", [])).lower()
        yield record("pubmed", m.get("title"), authors=[clean(a.get("name"), 80) for a in m.get("authors", [])][:30], date=(m.get("sortpubdate") or "")[:10].replace("/", "-") or None,
                     doi=next((a["value"] for a in m.get("articleids", []) if a.get("idtype") == "doi"), None), url=f"https://pubmed.ncbi.nlm.nih.gov/{i}/", publisher=clean(m.get("fulljournalname"), 200),
                     evidenceType="Meta-analyses" if "meta-analysis" in t else "Systematic reviews" if "systematic review" in t else "Peer-reviewed research", retracted="retracted" in t)


def openalex(q, n, since):
    p = urllib.parse.urlencode({"search": q, "per-page": n, "filter": f"from_publication_date:{since}"})
    for m in json.loads(fetch(f"https://api.openalex.org/works?{p}")).get("results", []):
        inv = m.get("abstract_inverted_index") or {}
        words = sorted((pos, w) for w, ps in inv.items() for pos in ps)
        yield record("openalex", m.get("title"), authors=[clean(a["author"].get("display_name"), 80) for a in m.get("authorships", [])][:30], date=m.get("publication_date"),
                     doi=m.get("doi"), url=m.get("doi") or m.get("id"), publisher=clean(((m.get("primary_location") or {}).get("source") or {}).get("display_name"), 200), abstract=" ".join(w for _, w in words),
                     evidenceType="Preprints" if m.get("type") == "preprint" else "Peer-reviewed research" if m.get("type") in ("article", "review") else "Unverified claims",
                     openAccess=(m.get("open_access") or {}).get("is_oa"), citations=m.get("cited_by_count"), retracted=bool(m.get("is_retracted")))


CONNECTORS = {"crossref": crossref, "europepmc": europepmc, "arxiv": arxiv, "pubmed": pubmed, "openalex": openalex}


def discover(out, cfg=None, today=None, connectors=None, force=False):
    """Refresh each source on its own clock. A failed source keeps its last good snapshot."""
    cfg, connectors = cfg or load(CONTENT / "discovery.json"), connectors or CONNECTORS
    since = ((today or dt.date.today()) - dt.timedelta(days=cfg["lookbackDays"])).isoformat()
    status, items = {}, []
    for name, s in cfg["sources"].items():
        if not s["enabled"]:
            continue
        snap = out / "snapshots" / f"{name}.json"
        old = load(snap) if snap.exists() else None
        if old and not force:
            age = (dt.datetime.now(dt.timezone.utc) - dt.datetime.fromisoformat(old["fetchedAt"].replace("Z", "+00:00"))).total_seconds() / 3600
            if age < s["refreshHours"]:
                status[name] = {"ok": True, "cached": True, "items": len(old["items"]), "fetchedAt": old["fetchedAt"]}
                items += old["items"]
                continue
        try:
            got = [r for q in cfg["queries"] for r in connectors[name](q, cfg["perQuery"], since) if r["title"]]
            save(snap, {"source": name, "fetchedAt": now(), "since": since, "items": got})
            status[name] = {"ok": True, "cached": False, "items": len(got), "fetchedAt": now()}
            items += got
        except (SourceDown, KeyError, ValueError, ET.ParseError, TypeError) as e:
            status[name] = {"ok": False, "error": clean(str(e), 300), "usingLastGood": bool(old), "lastGood": old and old["fetchedAt"], "items": len(old["items"]) if old else 0}
            items += old["items"] if old else []
    kept, dropped = dedupe(items)
    save(out / "discovered.json", {"generatedAt": now(), "sources": status, "found": len(items), "duplicatesRemoved": len(dropped), "items": kept[: cfg["maxItems"]]})
    return status, kept, dropped


def candidates(out, limit=40):
    """Rank what was found. A place in this list is a suggestion to read something, nothing more."""
    d = load(out / "discovered.json")
    ranked = []
    for it in d["items"]:
        s = score(it)
        ranked.append({k: it.get(k) for k in ("id", "title", "authors", "date", "doi", "url", "publisher", "evidenceType", "openAccess", "retracted")}
                      | s | {"formats": formats(it), "state": "Screening" if s["meetsMinimumEvidence"] else "Discovered"})
    ranked.sort(key=lambda r: (-r["meetsMinimumEvidence"], -r["score"], r["id"]))
    res = {"generatedAt": now(), "note": "Editorial priority only. A high score does not mean a finding is true, and no item here has been reviewed.",
           "eligible": sum(r["meetsMinimumEvidence"] for r in ranked), "items": ranked[:limit]}
    save(out / "candidates.json", res)
    return res
