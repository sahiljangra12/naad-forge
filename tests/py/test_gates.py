"""Negative tests: each one breaks a good record in one way and expects the gate to stop it."""
import copy, json, shutil
import pytest
from naad import build_data, gates
from naad.paths import CONTENT, ROOT, load

SRC = {s["id"]: s for s in load(CONTENT / "evidence/sources.json")}
CL = load(CONTENT / "evidence/claims.json")
PR = load(CONTENT / "productions/productions.json")
MEDIA = load(CONTENT / "productions/media.json")
film = lambda s: (load(ROOT / f"production/films/{s}.json"), load(ROOT / f"production/timing/{s}.json"))
SLUG = "the-average-wait"


@pytest.fixture
def claim():
    return copy.deepcopy(next(c for c in CL if c["id"] == "NF-0001-C4"))


@pytest.fixture
def prod():
    return copy.deepcopy(PR[0])


def fails(errors, text):
    assert any(text in e for e in errors), errors


def test_everything_published_passes():
    assert gates.check_all()[0] == []


def test_missing_source(claim):
    claim["source"] = []
    fails(gates.check_claim(claim, SRC), "no source")


def test_unknown_source(claim):
    claim["source"] = ["nobody-2099"]
    fails(gates.check_claim(claim, SRC), "not in the register")


def test_retracted_source(claim):
    s = copy.deepcopy(SRC)
    s["r-faithful"]["status"] = "Retracted"
    fails(gates.check_claim(claim, s), "retracted")


def test_wrong_number(claim):
    claim["expect"]["count"] = 29
    fails(gates.check_claim(claim, SRC), "recomputes to 19")


def test_unverified(claim):
    claim["status"] = "unverified"
    fails(gates.check_claim(claim, SRC), "not verified")


def test_high_impact_needs_human(claim):
    claim["impact"] = "high"
    fails(gates.check_claim(claim, SRC), "without a named human reviewer")


def test_missing_calculation(claim):
    claim["calculation"] = "made.up"
    fails(gates.check_claim(claim, SRC), "no calculation")


def test_spoken_number_without_claim():
    f, t = film(SLUG)
    f["scenes"][2]["lines"][2]["caption"] = "Only 29 of the 272 waits fell between 69 and 73 minutes."
    fails(gates.check_film(PR[0], f, t, MEDIA, [c for c in CL if c["production"] == "NF-0001"]), "states 29")


def test_missing_caption():
    f, t = film(SLUG)
    f["scenes"][0]["lines"][0]["caption"] = " "
    fails(gates.check_film(PR[0], f, t, MEDIA, CL), "no caption")


def test_caption_timing_mismatch():
    f, t = film(SLUG)
    t["lines"].pop()
    fails(gates.check_film(PR[0], f, t, MEDIA, CL), "timing does not match")


def test_overlapping_captions():
    f, t = film(SLUG)
    t["lines"][0]["end"] = 99
    fails(gates.check_film(PR[0], f, t, MEDIA, CL), "captions overlap")


def test_missing_media(prod):
    m = copy.deepcopy(MEDIA)
    m[SLUG]["files"][0]["path"] = "media/gone.mp4"
    fails(gates.check_media(prod, m), "missing media")
    fails(gates.check_media(prod, {}), "no media")


def test_truncated_media(prod):
    m = copy.deepcopy(MEDIA)
    m[SLUG]["files"][0]["bytes"] += 1
    fails(gates.check_media(prod, m), "not the size")


@pytest.mark.parametrize("state", ["Drafting", "Awaiting review", "Approved"])
def test_draft_in_public_folder(prod, state):
    prod["state"] = state
    fails(gates.check_production(prod, SRC, {prod["series"]}, set(prod["topics"]), CL[:1]), "must not be in the public content folder")


def test_no_authorization(prod):
    prod["authorization"] = {}
    fails(gates.check_production(prod, SRC, {prod["series"]}, set(prod["topics"]), CL[:1]), "no named person")


def _copy(tmp):
    shutil.copytree(CONTENT, tmp / "content")
    return tmp / "content"


def _edit(root, rel, f):
    p = root / rel
    d = json.loads(p.read_text())
    f(d)
    p.write_text(json.dumps(d))


def test_duplicate_episode(tmp_path):
    r = _copy(tmp_path)
    _edit(r, "productions/productions.json", lambda d: d.append({**d[0], "id": "NF-9999", "slug": "again"}))
    fails(gates.check_all(r)[0], "Possible duplicate episodes")


def test_invalid_doi(tmp_path):
    r = _copy(tmp_path)
    _edit(r, "evidence/sources.json", lambda d: d[0].update(doi="not-a-doi"))
    fails(gates.check_all(r)[0], "invalid DOI")


def test_unresolved_rights(tmp_path):
    r = _copy(tmp_path)
    _edit(r, "assets.json", lambda d: d[2].update(rights="unknown"))
    fails(gates.check_all(r)[0], "rights are not cleared")


def test_stale_derived_data(monkeypatch):
    monkeypatch.setattr(build_data, "gistemp", lambda: {"years": [], "anomaly": []})
    fails(gates.check_all()[0], "does not match the raw data")
