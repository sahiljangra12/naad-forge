import http.client, json, threading
import pytest
from http.server import ThreadingHTTPServer
from naad import studio


@pytest.fixture
def web(tmp_path, monkeypatch):
    monkeypatch.setattr(studio, "WORKSPACE", tmp_path)
    (tmp_path / "projects").mkdir()
    s = ThreadingHTTPServer(("127.0.0.1", 0), studio.H)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    port = s.server_address[1]
    def call(m, p, body=None, **h):
        c = http.client.HTTPConnection("127.0.0.1", port)
        head = {"Host": f"127.0.0.1:{port}", "Origin": f"http://127.0.0.1:{port}", "X-Studio": "1", **h}
        c.request(m, p, body if isinstance(body, bytes) else json.dumps(body) if body is not None else None, {k: v for k, v in head.items() if v is not None})
        r = c.getresponse(); d = r.read()
        return r.status, json.loads(d) if "json" in r.headers["Content-Type"] else d
    yield call
    s.shutdown()


def make(web):
    return web("POST", "/api/projects", {"title": "Test piece", "series": "60-seconds-of-science", "format": "60 seconds", "language": "en"})


def test_create_save_version_restore(web):
    assert make(web) == (200, {"slug": "test-piece"})
    p = web("GET", "/api/projects/test-piece")[1]["project"]
    p["title"] = "Renamed"
    assert web("POST", "/api/projects/test-piece", p)[1]["project"]["title"] == "Renamed"
    v = web("GET", "/api/projects/test-piece")[1]["versions"]
    assert web("POST", "/api/projects/test-piece/restore", {"version": v[0]})[1]["project"]["title"] == "Test piece"


def test_state_cannot_be_forged_by_saving(web):
    make(web)
    p = web("GET", "/api/projects/test-piece")[1]["project"]
    p.update(state="Approved", history=[{"by": "me"}], qualifiedReviewer="Nobody")
    q = web("POST", "/api/projects/test-piece", p)[1]["project"]
    assert q["state"] == "Discovered" and q["history"] == [] and q["qualifiedReviewer"] is None


def test_editing_after_approval_reopens_review(web, tmp_path):
    make(web)
    f = tmp_path / "projects/test-piece.json"
    p = json.loads(f.read_text()); p["state"] = "Approved"; f.write_text(json.dumps(p))
    p["scenes"][0]["lines"][0]["text"] = "Changed"
    assert web("POST", "/api/projects/test-piece", p)[1]["project"]["state"] == "Revision required"


def test_only_this_computer_and_only_the_studio(web):
    assert web("GET", "/api/state", Host="evil.example")[0] == 403
    assert web("POST", "/api/projects", {"title": "x"}, Origin="https://evil.example")[0] == 403
    assert web("POST", "/api/projects", {"title": "x"}, **{"X-Studio": None})[0] == 403


@pytest.mark.parametrize("p", ["/../package.json", "/%2e%2e/package.json", "/api/projects/..%2f..%2fpackage"])
def test_no_path_escape(web, p):
    assert web("GET", p)[0] in (400, 404)


def test_bad_project_is_refused(web):
    make(web)
    assert web("POST", "/api/projects/test-piece", {"title": "", "scenes": []})[0] == 400


def test_import(web):
    assert web("GET", "/api/analytics")[1]["empty"]
    assert web("POST", "/api/import?platform=instagram&name=a.csv", b"Title,Reach,Saves\nA,10,1\n")[1]["read"] == 1
    assert web("POST", "/api/import?platform=instagram&name=a.csv", b"Title,Reach,Saves\nA,12,1\n")[1]["posts"] == 1
