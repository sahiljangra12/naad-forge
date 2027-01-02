"""Turn raw files into the small JSON files the site and films read.

Deterministic: the same raw files always give the same output.
"""
import csv, json, math
from .paths import ROOT

import numpy as np
from scipy import stats

RAW, OUT = ROOT / "data/raw", ROOT / "data/derived"
SEED_FILM, SEED_LONG = 2026, 2027  # fixed before the results were looked at


def rows(name, skip=0):
    with open(RAW / name, newline="", encoding="utf-8") as f:
        for _ in range(skip):
            next(f)
        yield from csv.DictReader(f)


def faithful():
    r = list(rows("faithful.csv"))
    return {"eruptions": [float(x["eruptions"]) for x in r], "waiting": [int(x["waiting"]) for x in r]}


def ucb():
    out = {}
    for x in rows("ucb-admissions.csv"):
        out.setdefault(x["Dept"], {}).setdefault(x["Gender"], {})[x["Admit"]] = int(x["Freq"])
    return [{"dept": d, **{g.lower(): {"admitted": v[g]["Admitted"], "applied": sum(v[g].values())} for g in ("Male", "Female")}}
            for d, v in sorted(out.items())]


def gistemp():
    """Complete calendar years only (the J-D column)."""
    years, anomaly = [], []
    for x in rows("gistemp-v4-global.csv", skip=1):
        if "*" not in x["J-D"]:
            years.append(int(x["Year"]))
            anomaly.append(float(x["J-D"]))
    return {"years": years, "anomaly": anomaly, "baseline": "1951-1980", "unit": "°C"}


def _interval(sample, level=0.95):
    n, m, s = len(sample), float(np.mean(sample)), float(np.std(sample, ddof=1))
    half = float(stats.t.ppf(0.5 + level / 2, n - 1)) * s / math.sqrt(n)
    return m, m - half, m + half


def ci_simulation(mu=50.0, sigma=12.0, n=50, studies=100, long_run=10_000):
    rng = np.random.default_rng(SEED_FILM)
    samples = [rng.normal(mu, sigma, n) for _ in range(studies)]
    iv = [_interval(x) for x in samples]
    rng2 = np.random.default_rng(SEED_LONG)
    misses = [i for i in range(long_run) for _, lo, hi in [_interval(rng2.normal(mu, sigma, n))] if not lo <= mu <= hi]
    return {"mu": mu, "sigma": sigma, "n": n, "studies": studies, "seed": SEED_FILM,
            "intervals": [[round(v, 4) for v in t] for t in iv],
            "hits": sum(lo <= mu <= hi for _, lo, hi in iv),
            "first_sample": [round(float(v), 3) for v in samples[0]],
            "long_run": {"studies": long_run, "seed": SEED_LONG, "hits": long_run - len(misses), "misses": misses}}


def co2():
    keys = ("co2", "co2_per_capita", "cumulative_co2")
    world, by = {}, {}
    for x in rows("owid-co2-subset.csv"):
        y = int(x["year"])
        vals = [float(x[k]) if x[k] else None for k in keys]
        if x["country"] == "World":
            world[y] = vals
        else:
            by.setdefault(x["iso_code"], {"name": x["country"], "pop": {}, "v": {}})
            by[x["iso_code"]]["v"][y] = vals
            by[x["iso_code"]]["pop"][y] = float(x["population"]) if x["population"] else None
    last = max(world)
    years = list(range(1950, last + 1))
    r = lambda v, d: None if v is None else round(v, d)
    out = {"latest": last, "years": years, "measures": list(keys),
           "world": [[r(world[y][0], 1), r(world[y][1], 3), r(world[y][2], 0)] for y in years], "countries": []}
    for iso, c in sorted(by.items()):
        if last not in c["v"]:
            continue
        s = [c["v"].get(y, [None] * 3) for y in years]
        out["countries"].append({"iso": iso, "name": c["name"], "pop": c["pop"].get(last) and round(c["pop"][last]),
                                 "co2": [r(v[0], 2) for v in s], "pc": [r(v[1], 2) for v in s], "cum": [r(v[2], 1) for v in s]})
    return out


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    made = {"faithful": faithful(), "ucb": ucb(), "gistemp": gistemp(), "ci-simulation": ci_simulation(), "co2": co2()}
    for name, obj in made.items():
        (OUT / f"{name}.json").write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return made


if __name__ == "__main__":
    m = build()
    print({k: len(json.dumps(v)) for k, v in m.items()}, m["ci-simulation"]["hits"], m["ci-simulation"]["long_run"]["hits"])
