import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
CONTENT = ROOT / "content"
WORKSPACE = ROOT / "workspace"  # private and git-ignored: drafts, analytics, queues


def load(p):
    return json.loads(pathlib.Path(p).read_text(encoding="utf-8"))


def save(p, obj):
    """Write to a temporary file first, so an interrupted run never leaves half a file."""
    p = pathlib.Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(p.suffix + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(p)
