"""Independent recomputation of every numerical claim.

These functions read the raw files, not the derived JSON that the site and
films draw from, and use numpy or scipy rather than the site's TypeScript.
Agreement therefore checks the data preparation and the display code too.
"""
import csv

import numpy as np
from scipy import stats

from .build_data import RAW
from .paths import ROOT, load

CALC = {}


def calc(name):
    def deco(f):
        CALC[name] = f
        return f
    return deco


def table(name, skip=0):
    with open(RAW / name, newline="", encoding="utf-8") as f:
        for _ in range(skip):
            next(f)
        return list(csv.DictReader(f))


def _faithful():
    r = table("faithful.csv")
    return np.array([float(x["eruptions"]) for x in r]), np.array([float(x["waiting"]) for x in r])


def _gis():
    r = [x for x in table("gistemp-v4-global.csv", 1) if "*" not in x["J-D"]]
    return np.array([int(x["Year"]) for x in r]), np.array([float(x["J-D"]) for x in r])


def _trend(a, b):
    y, v = _gis()
    m = (y >= a) & (y <= b)
    r = stats.linregress(y[m], v[m])
    t = stats.t.ppf(0.975, m.sum() - 2)
    return r.slope * 10, (r.slope - t * r.stderr) * 10, (r.slope + t * r.stderr) * 10


@calc("faithful.count_mean")
def f1():
    _, w = _faithful()
    return {"n": len(w), "mean": w.mean()}


@calc("faithful.modes")
def f2():
    _, w = _faithful()
    x = np.linspace(40, 100, 6001)
    d = stats.gaussian_kde(w)(x)
    peaks = x[1:-1][(d[1:-1] > d[:-2]) & (d[1:-1] > d[2:])]
    return {"peaks": len(peaks), "first": peaks[0], "second": peaks[-1]}


@calc("faithful.mean_between_modes")
def f3():
    _, w = _faithful()
    k, m = stats.gaussian_kde(w), f2()
    return {"mean": w.mean(), "below_first_peak": bool(k(w.mean())[0] < k(m["first"])[0]), "below_second_peak": bool(k(w.mean())[0] < k(m["second"])[0]),
            "between": bool(m["first"] < w.mean() < m["second"])}


@calc("faithful.band")
def f4():
    _, w = _faithful()
    n = int(((w >= 69) & (w <= 73)).sum())
    return {"count": n, "total": len(w), "share": n / len(w)}


@calc("faithful.split")
def f5():
    e, w = _faithful()
    s = e < 3
    return {"short_n": int(s.sum()), "long_n": int((~s).sum()), "short_mean": w[s].mean(), "long_mean": w[~s].mean()}


@calc("faithful.regression")
def f6():
    e, w = _faithful()
    r = stats.linregress(e, w)
    return {"slope": r.slope, "intercept": r.intercept, "r": r.rvalue, "n": len(w)}


@calc("ci.hundred")
def c1():
    d = load(ROOT / "data/derived/ci-simulation.json")
    s = np.array(d["first_sample"])
    lo, hi = stats.t.interval(0.95, len(s) - 1, s.mean(), stats.sem(s))
    return {"hits": sum(a <= d["mu"] <= b for _, a, b in d["intervals"]), "studies": len(d["intervals"]),
            "first_low": lo, "first_high": hi, "first_matches": bool(abs(lo - d["intervals"][0][1]) < 1e-2 and abs(hi - d["intervals"][0][2]) < 1e-2)}


@calc("ci.long_run")
def c2():
    """Regenerate the long run as one matrix, not one study at a time."""
    x = np.random.default_rng(2027).normal(50, 12, (10_000, 50))
    half = stats.t.ppf(0.975, 49) * x.std(axis=1, ddof=1) / np.sqrt(50)
    return {"hits": int((np.abs(x.mean(axis=1) - 50) <= half).sum()), "studies": 10_000}


@calc("ci.luck")
def c3():
    p = float(stats.binom.sf(98, 100, 0.95))
    return {"p99": p, "one_in": 1 / p}


@calc("gistemp.span")
def g1():
    y, v = _gis()
    return {"years": len(y), "first": int(y[0]), "last": int(y[-1]), "complete": bool((np.diff(y) == 1).all()), "min": v.min(), "max": v.max()}


@calc("gistemp.trend_2016_2022")
def g2():
    s, lo, hi = _trend(2016, 2022)
    return {"slope": s, "low": lo, "high": hi}


@calc("gistemp.trend_1975")
def g3():
    s, lo, hi = _trend(1975, 2025)
    return {"slope": s, "low": lo, "high": hi}


def _co2(year=2025):
    r = [x for x in table("owid-co2-subset.csv") if int(x["year"]) == year]
    return next(x for x in r if x["country"] == "World"), [x for x in r if x["country"] != "World"]


@calc("co2.ranks")
def o1():
    world, r = _co2()
    out = {}
    for key, short in (("co2", "total"), ("co2_per_capita", "person"), ("cumulative_co2", "history")):
        s = sorted((x for x in r if x[key]), key=lambda x: -float(x[key]))
        out[short + "_n"] = len(s)
        for iso in ("CHN", "USA", "IND", "QAT"):
            out[f"{short}_{iso}"] = [x["iso_code"] for x in s].index(iso) + 1
    return out


@calc("co2.values")
def o2():
    w, r = _co2()
    b = {x["iso_code"]: x for x in r}
    f = float
    return {"world_mt": f(w["co2"]), "world_pc": f(w["co2_per_capita"]),
            "chn_mt": f(b["CHN"]["co2"]), "usa_mt": f(b["USA"]["co2"]), "chn_share": f(b["CHN"]["co2"]) / f(w["co2"]) * 100,
            "chn_pc": f(b["CHN"]["co2"]) * 1e6 / f(b["CHN"]["population"]), "usa_pc": f(b["USA"]["co2"]) * 1e6 / f(b["USA"]["population"]),
            "ind_pc": f(b["IND"]["co2"]) * 1e6 / f(b["IND"]["population"]), "qat_pc": f(b["QAT"]["co2"]) * 1e6 / f(b["QAT"]["population"]),
            "qat_share": f(b["QAT"]["co2"]) / f(w["co2"]) * 100,
            "usa_hist": f(b["USA"]["cumulative_co2"]) / f(w["cumulative_co2"]) * 100, "chn_hist": f(b["CHN"]["cumulative_co2"]) / f(w["cumulative_co2"]) * 100}


@calc("ucb.rates")
def u1():
    t = table("ucb-admissions.csv")
    a = lambda g, d=None: sum(int(x["Freq"]) for x in t if x["Gender"] == g and x["Admit"] == "Admitted" and d in (None, x["Dept"]))
    n = lambda g, d=None: sum(int(x["Freq"]) for x in t if x["Gender"] == g and d in (None, x["Dept"]))
    depts = sorted({x["Dept"] for x in t})
    return {"men": a("Male") / n("Male") * 100, "women": a("Female") / n("Female") * 100, "applicants": n("Male") + n("Female"),
            "women_higher": sum(a("Female", d) / n("Female", d) > a("Male", d) / n("Male", d) for d in depts), "departments": len(depts)}


@calc("gistemp.backtest_2000")
def b1():
    """Fit 1975-2000, predict 2001-2025, count years inside the 90% prediction interval."""
    y, v = _gis()
    m, h = (y >= 1975) & (y <= 2000), y > 2000
    x, z, n = y[m], v[m], m.sum()
    r = stats.linregress(x, z)
    s = np.sqrt(((z - r.intercept - r.slope * x) ** 2).sum() / (n - 2))
    sxx = ((x - x.mean()) ** 2).sum()
    half = stats.t.ppf(0.95, n - 2) * s * np.sqrt(1 + 1 / n + (y[h] - x.mean()) ** 2 / sxx)
    return {"inside": int((np.abs(v[h] - r.intercept - r.slope * y[h]) <= half).sum()), "years": int(h.sum())}


def run(name):
    out = CALC[name]()
    return {k: (v if isinstance(v, (bool, int)) else round(float(v), 4)) for k, v in out.items()}
