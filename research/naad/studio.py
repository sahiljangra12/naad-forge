"""The Studio: a private editorial workspace that only this computer can reach.

It listens on 127.0.0.1, refuses other host names and cross-site requests, and
reads and writes only inside workspace/, which Git ignores.
"""
import copy
import datetime as dt
import json
import mimetypes
import re
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from . import analytics, scripts
from .paths import CONTENT, ROOT, WORKSPACE, load, save
from .pipeline import NEXT, STATES, Refused, advance, weights

UI, MAX_BODY = ROOT / "studio", 6_000_000
SLUG = re.compile(r"[a-z0-9-]{1,80}")


def pdir():
    return WORKSPACE / "projects"


def get_project(slug):
    if not SLUG.fullmatch(slug) or not (pdir() / f"{slug}.json").exists():
        raise Refused("That project was not found.")
    return load(pdir() / f"{slug}.json")


def view(p):
    t = scripts.timing(p)
    return {"project": p, "timing": t, "warnings": scripts.review(p), "checklist": scripts.checklist(p), "next": sorted(NEXT[p["state"]])}


def check_shape(p):
    if not isinstance(p.get("title"), str) or not p["title"].strip() or not isinstance(p.get("scenes"), list) or not p["scenes"] or len(p["scenes"]) > 200:
        raise Refused("A project needs a title and at least one scene.")
    ids = []
    for s in p["scenes"]:
        if not isinstance(s.get("title"), str) or not isinstance(s.get("lines"), list):
            raise Refused("Every scene needs a title and lines.")
        for ln in s["lines"]:
            if not all(isinstance(ln.get(k), str) for k in ("id", "text", "caption")) or not isinstance(ln.get("claims"), list):
                raise Refused("Every line needs text and a caption.")
            ids.append(ln["id"])
    if len(ids) != len(set(ids)):
        raise Refused("Two lines share an ID.")


class H(BaseHTTPRequestHandler):
    server_version, sys_version = "NaadStudio", ""

    def log_message(self, *a):
        pass

    def send(self, code, body, kind="application/json; charset=utf-8", name=None):
        b = body if isinstance(body, bytes) else (body if isinstance(body, str) else json.dumps(body, ensure_ascii=False)).encode()
        self.send_response(code)
        for k, v in {"Content-Type": kind, "Content-Length": str(len(b)), "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
                     "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}.items():
            self.send_header(k, v)
        if name:
            self.send_header("Content-Disposition", f'attachment; filename="{name}"')
        self.end_headers()
        self.wfile.write(b)

    def guard(self, write=False):
        port = self.server.server_address[1]
        ok = {f"127.0.0.1:{port}", f"localhost:{port}"}
        if self.headers.get("Host") not in ok:
            self.send(403, {"error": "This Studio only answers on this computer."})
            return False
        if write and (urllib.parse.urlsplit(self.headers.get("Origin") or "").netloc not in ok or self.headers.get("X-Studio") != "1"):
            self.send(403, {"error": "That request did not come from the Studio."})
            return False
        return True

    def route(self, f, *a):
        try:
            f(*a)
        except Refused as e:
            self.send(400, {"error": str(e)})
        except (ValueError, KeyError, TypeError, AttributeError) as e:
            self.send(400, {"error": f"That could not be read: {e}"})

    def do_GET(self):
        if self.guard():
            self.route(self.get, urllib.parse.urlsplit(self.path))

    def do_POST(self):
        if self.guard(write=True):
            self.route(self.post, urllib.parse.urlsplit(self.path))

    def get(self, u):
        parts, q = [x for x in u.path.split("/") if x], dict(urllib.parse.parse_qsl(u.query))
        if parts[:1] != ["api"]:
            f = (UI / (u.path.lstrip("/") or "index.html")).resolve()
            fonts = {"archivo.woff2": "@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2", "mono.woff2": "@fontsource-variable/spline-sans-mono/files/spline-sans-mono-latin-wght-normal.woff2"}
            if parts[:1] == ["fonts"] and parts[-1] in fonts:
                f = ROOT / "node_modules" / fonts[parts[-1]]
            elif u.path == "/symbol.svg":
                f = ROOT / "public/brand/symbol-on-dark.svg"
            elif not f.is_relative_to(UI) or not f.is_file():
                return self.send(404, "Not found", "text/plain")
            return self.send(200, f.read_bytes(), mimetypes.guess_type(f.name)[0] or "application/octet-stream")
        if parts == ["api", "state"]:
            ps = [load(p) for p in sorted(pdir().glob("*.json"))]
            cand = WORKSPACE / "research/candidates.json"
            cal = WORKSPACE / "calendar.json"
            return self.send(200, {"projects": [{k: p.get(k) for k in ("slug", "title", "series", "state", "format", "impact", "language")} | {"warnings": len(scripts.review(p)), "seconds": scripts.timing(p)["total"], "verified": sum(c["status"] == "verified" for c in p.get("claims", [])), "claims": len(p.get("claims", []))} for p in ps],
                                   "candidates": load(cand) if cand.exists() else None, "calendar": load(cal) if cal.exists() else [], "series": [{"slug": s["slug"], "name": s["name"]} for s in load(CONTENT / "series/series.json")], "formats": scripts.FORMATS, "weights": weights(), "states": STATES,
                                   "today": dt.datetime.now(scripts_zone()).date().isoformat()})
        if parts == ["api", "analytics"]:
            p = WORKSPACE / "analytics/posts.json"
            return self.send(200, analytics.summary(load(p) if p.exists() else []))
        if parts == ["api", "calendar.ics"]:
            p = WORKSPACE / "calendar.json"
            return self.send(200, scripts.ics(load(p) if p.exists() else []), "text/calendar; charset=utf-8", "naadforge-calendar.ics")
        if len(parts) >= 3 and parts[1] == "projects":
            p = get_project(parts[2])
            if len(parts) == 3:
                vs = sorted((WORKSPACE / f"versions/{parts[2]}").glob("*.json"), reverse=True)
                return self.send(200, view(p) | {"versions": [v.stem for v in vs[:50]]})
            if parts[3] == "export":
                k = q.get("kind", "json")
                made = {"json": lambda: (scripts.json_text(p), "application/json"), "srt": lambda: (scripts.captions(p, "srt"), "text/plain"), "vtt": lambda: (scripts.captions(p, "vtt"), "text/vtt"), "script": lambda: (scripts.script_md(p), "text/markdown"), "checklist": lambda: (scripts.checklist_md(p), "text/markdown")}
                if k not in made:
                    raise Refused("Unknown export.")
                body, mime = made[k]()
                ext = {"script": "script.md", "checklist": "checklist.md"}.get(k, k)
                return self.send(200, body, mime + "; charset=utf-8", f"{p['slug']}.{ext}")
        self.send(404, {"error": "Not found"})

    def post(self, u):
        n = int(self.headers.get("Content-Length") or 0)
        if n > MAX_BODY:
            raise Refused("That is too large to save.")
        raw, parts, q = self.rfile.read(n), [x for x in u.path.split("/") if x], dict(urllib.parse.parse_qsl(u.query))
        if parts == ["api", "import"]:
            if q.get("platform") not in ("instagram", "linkedin", "youtube", "website"):
                raise Refused("Choose which platform this export came from.")
            rows, p = analytics.parse(raw, q.get("name", ""), q["platform"]), WORKSPACE / "analytics/posts.json"
            key = lambda r: (r["platform"], r.get("title"), r.get("date"))
            allr = {key(r): r for r in [*(load(p) if p.exists() else []), *rows]}
            save(p, list(allr.values()))
            return self.send(200, analytics.summary(list(allr.values())) | {"read": len(rows)})
        b = json.loads(raw or b"{}")
        if parts == ["api", "projects"]:
            slug = re.sub(r"[^a-z0-9]+", "-", b["title"].lower()).strip("-")[:80]
            if not slug or (pdir() / f"{slug}.json").exists():
                raise Refused("Choose a different title. That one is empty or already used.")
            if b["series"] not in {s["slug"] for s in load(CONTENT / "series/series.json")} or b["format"] not in scripts.FORMATS or b["language"] not in scripts.WPM:
                raise Refused("Choose a series, a length and a language.")
            t = load(ROOT / f"production/templates/{b['series']}.json")
            for s in t["scenes"]:
                s["rights"] = "Not recorded"
            save(pdir() / f"{slug}.json", t | {"id": f"DR-{dt.datetime.now():%y%m%d%H%M%S}", "slug": slug, "title": b["title"].strip(), "format": b["format"], "language": b["language"], "sources": b.get("sources", []), "claims": [], "state": "Discovered", "history": [], "impact": "standard"})
            return self.send(200, {"slug": slug})
        if parts == ["api", "calendar"]:
            ps = [load(p) for p in sorted(pdir().glob("*.json"))]
            if b.get("weeks"):
                save(WORKSPACE / "calendar.json", scripts.plan(dt.date.fromisoformat(b["start"]), min(60, int(b["weeks"])), ps))
            else:
                cal = load(WORKSPACE / "calendar.json")
                it = next((c for c in cal if c["id"] == b["id"]), None)
                if it is None:
                    raise Refused("That slot no longer exists.")
                if b.get("project"):
                    p = get_project(b["project"])
                    ok = p["state"] in ("Approved", "Scheduled", "Published")
                    it.update(project=p["slug"], title=p["title"], eligible=ok, note="Approved and ready to publish by hand." if ok else f"Pencilled in. It cannot go out while it is '{p['state']}'.")
                else:
                    it.update(project=None, title="Open slot", eligible=False, note="Leave it empty rather than fill it.")
                scripts.postpone(cal, ps, dt.datetime.now(scripts_zone()).date())
                save(WORKSPACE / "calendar.json", cal)
            return self.send(200, load(WORKSPACE / "calendar.json"))
        if len(parts) >= 3 and parts[1] == "projects":
            old = get_project(parts[2])
            f = pdir() / f"{parts[2]}.json"
            if len(parts) == 3:
                check_shape(b)
                # state, history and review names change only through /advance
                new = copy.deepcopy(b) | {k: old.get(k) for k in ("state", "history", "slug", "id", "qualifiedReviewer", "approvedText")}
                body = lambda p: json.dumps([p["scenes"], p.get("claims"), p.get("sources")], sort_keys=True)
                if old["state"] in ("Approved", "Scheduled") and body(new) != body(old):
                    new = advance({**new, "state": old["state"]}, "Revision required", "Studio", "Edited after approval, so it needs review again.")
                save(WORKSPACE / f"versions/{parts[2]}/{dt.datetime.now(dt.timezone.utc):%Y%m%dT%H%M%S%f}.json", old)
                save(f, new)
                return self.send(200, view(new))
            if parts[3] == "advance":
                if b.get("reviewer"):
                    old["qualifiedReviewer"] = str(b["reviewer"])[:200]
                if not str(b.get("by", "")).strip():
                    raise Refused("Enter your name.")
                new = advance(old, b["to"], str(b["by"])[:200], str(b.get("note", ""))[:2000])
                save(f, new)
                return self.send(200, view(new))
            if parts[3] == "restore":
                v = WORKSPACE / f"versions/{parts[2]}/{b['version']}.json"
                if not re.fullmatch(r"[0-9T]+", b["version"]) or not v.exists():
                    raise Refused("That version was not found.")
                save(WORKSPACE / f"versions/{parts[2]}/{dt.datetime.now(dt.timezone.utc):%Y%m%dT%H%M%S%f}.json", old)
                new = load(v) | {k: old.get(k) for k in ("state", "history", "qualifiedReviewer")}
                if new["state"] in ("Approved", "Scheduled"):
                    new = advance(new, "Revision required", "Studio", "An older version was restored, so it needs review again.")
                save(f, new)
                return self.send(200, view(new))
        self.send(404, {"error": "Not found"})


def scripts_zone():
    from .schedule import NY
    return NY


def serve(port=4777):
    pdir().mkdir(parents=True, exist_ok=True)
    s = ThreadingHTTPServer(("127.0.0.1", port), H)
    print(f"Studio is running at http://127.0.0.1:{s.server_address[1]}/  Press Control-C to stop.")
    try:
        s.serve_forever()
    except KeyboardInterrupt:
        s.server_close()


