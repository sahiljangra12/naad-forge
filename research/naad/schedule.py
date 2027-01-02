"""Which scheduled jobs are due, in New York time, with missed runs caught up once."""
import datetime as dt
from zoneinfo import ZoneInfo

NY = ZoneInfo("America/New_York")
# name: (hour, minute, rule). Rules: "daily", weekday 0-6 (Monday is 0), or "month" for the first of the month.
JOBS = {"discover": (5, 30, "daily"), "dedupe": (6, 30, "daily"), "candidates": (7, 30, "daily"), "prepare": (8, 30, "daily"), "validate": (10, 0, "daily"),
        "links": (18, 0, "daily"), "plan": (7, 0, 0), "retractions": (12, 0, 2), "technical": (17, 0, 4), "report": (18, 0, 6), "integrity": (9, 0, "month")}


def last_due(job, at):
    """The most recent time this job should have started, at or before `at` (aware)."""
    h, m, rule = JOBS[job]
    local = at.astimezone(NY)
    for back in range(0, 32):
        d = local.date() - dt.timedelta(days=back)
        if rule == "daily" or (rule == "month" and d.day == 1) or rule == d.weekday():
            t = dt.datetime.combine(d, dt.time(h, m), NY)
            if t <= local:
                return t.astimezone(dt.timezone.utc)
    raise RuntimeError("unreachable")


def due(ledger, at=None):
    """Jobs whose latest slot has not run. Several missed slots collapse into one run."""
    at = at or dt.datetime.now(dt.timezone.utc)
    out = []
    for job in JOBS:
        slot = last_due(job, at)
        ran = ledger.get(job, {}).get("slot")
        if not ran or dt.datetime.fromisoformat(ran.replace("Z", "+00:00")) < slot:
            out.append((job, slot))
    return out
