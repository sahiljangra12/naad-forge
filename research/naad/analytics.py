"""Naad Pulse: private audience numbers, imported by hand from each platform's own export."""
import csv
import io
import json
import math
import re

from .pipeline import Refused

METRICS = {"impressions": "Times the post was shown, repeats included.", "reach": "Different accounts that saw it. Always at or below impressions.", "views": "Plays, counted by each platform's own rule.", "watch_seconds": "Total time watched, in seconds.",
           "completion_rate": "Share of plays that reached the end. Denominator: views.", "saves": "Times saved.", "shares": "Times shared or reposted.", "comments": "Comments, including replies.", "likes": "Likes or reactions.",
           "followers_gained": "New followers the platform credits to the post.", "returning_viewers": "Viewers who had watched before.", "referrals": "Visits to the website from the post."}
ALIAS = {"impressions": ("impressions",), "reach": ("reach", "accounts reached", "members reached", "unique viewers"), "views": ("views", "plays", "video views"), "watch_seconds": ("watch time seconds", "watch seconds"), "watch_hours": ("watch time hours", "watch time (hours)"),
         "completion_rate": ("completion rate", "average percentage viewed", "average percentage viewed (%)"), "saves": ("saves", "saved"), "shares": ("shares", "reposts"), "comments": ("comments", "replies"), "likes": ("likes", "reactions"),
         "followers_gained": ("follows", "followers gained", "subscribers", "subscribers gained", "new followers"), "returning_viewers": ("returning viewers",), "referrals": ("link clicks", "clicks", "sessions", "referrals"),
         "title": ("title", "post title", "video title", "description", "caption", "content"), "date": ("date", "publish time", "video publish time", "created date", "posted", "published"), "topic": ("topic", "subject"), "format": ("format", "post type", "type", "content type")}
MAX_BYTES, MAX_ROWS, FEW = 5_000_000, 20_000, 8


def number(v):
    if v is None or (isinstance(v, str) and v.strip() in ("", "-", "--", "N/A", "n/a")):
        return None
    pct = isinstance(v, str) and v.strip().endswith("%")
    try:
        x = float(str(v).replace(",", "").replace("%", "").strip())
    except ValueError:
        return None
    return None if not math.isfinite(x) or x < 0 else x / 100 if pct else x


def parse(data: bytes, name: str, platform: str):
    """Read a CSV or JSON export. Text cells are kept as text; nothing is evaluated."""
    if len(data) > MAX_BYTES:
        raise Refused("That file is over 5 MB. Export a shorter date range.")
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError as e:
        raise Refused("That file is not UTF-8 text. Export it again as CSV or JSON.") from e
    if name.lower().endswith(".json"):
        try:
            rows = json.loads(text)
        except ValueError as e:
            raise Refused("That JSON file could not be read.") from e
        rows = rows.get("items", rows.get("data")) if isinstance(rows, dict) else rows
        if not isinstance(rows, list) or not all(isinstance(r, dict) for r in rows):
            raise Refused("The JSON needs a list of posts.")
    elif name.lower().endswith(".csv"):
        rows = list(csv.DictReader(io.StringIO(text)))
    else:
        raise Refused("Only .csv and .json files can be imported.")
    if not rows:
        raise Refused("That file has no rows.")
    if len(rows) > MAX_ROWS:
        raise Refused("That file has more than 20,000 rows.")
    cols = {re.sub(r"\s+", " ", str(k).strip().lower()): k for r in rows[:1] for k in r}
    found = {m: next((cols[a] for a in al if a in cols), None) for m, al in ALIAS.items()}
    if not any(found[m] for m in METRICS if m in found):
        raise Refused("No known metric columns were found. Expected names such as Reach, Views, Saves or Shares.")
    out = []
    for r in rows:
        o = {m: number(r.get(c)) for m, c in found.items() if c and m in METRICS}
        if found["watch_hours"] and "watch_seconds" not in o:
            h = number(r.get(found["watch_hours"]))
            o["watch_seconds"] = h * 3600 if h is not None else None
        if o.get("completion_rate") and o["completion_rate"] > 1:
            o["completion_rate"] /= 100
        o |= {m: str(r.get(found[m]) or "")[:300] for m in ("title", "date", "topic", "format") if found[m]}
        out.append(o | {"platform": platform})
    return out


def rate(rows, top, bottom="reach"):
    ok = [r for r in rows if r.get(top) is not None and r.get(bottom)]
    return (sum(r[top] for r in ok) / sum(r[bottom] for r in ok), len(ok)) if ok else (None, 0)


def summary(rows):
    if not rows:
        return {"empty": True, "message": "No numbers yet. Import an export from Instagram, LinkedIn, YouTube or your website."}
    totals = {m: (sum(r[m] for r in rows if r.get(m) is not None), sum(r.get(m) is not None for r in rows)) for m in METRICS if m != "completion_rate"}
    out = {"empty": False, "posts": len(rows), "totals": {m: {"value": v, "posts": n, "definition": METRICS[m]} for m, (v, n) in totals.items() if n}, "groups": {}}
    for by in ("topic", "format", "platform"):
        g = {}
        for r in rows:
            if r.get(by):
                g.setdefault(r[by], []).append(r)
        out["groups"][by] = sorted(({"name": k, "posts": len(v), "save_rate": rate(v, "saves")[0], "share_rate": rate(v, "shares")[0], "enough": len(v) >= FEW} for k, v in g.items()), key=lambda x: -(x["save_rate"] or 0))
    out["suggestions"] = suggest(out)
    return out


def suggest(s):
    tips = []
    for by in ("topic", "format"):
        g = [x for x in s["groups"][by] if x["enough"] and x["save_rate"] is not None]
        if len(g) >= 2 and g[-1]["save_rate"] and g[0]["save_rate"] / g[-1]["save_rate"] >= 1.5:
            tips.append(f"Posts with {by} '{g[0]['name']}' were saved by {g[0]['save_rate']:.1%} of accounts reached, against {g[-1]['save_rate']:.1%} for '{g[-1]['name']}'. Consider another. This is a pattern in past posts, not proof of cause.")
    return tips or [f"Not enough posts to compare yet. Each group needs at least {FEW}."]
