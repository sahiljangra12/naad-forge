/** Small, tested statistics library behind the interactive pieces. */
export const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
export const sd = (a: number[]) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const normal = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export const pdf = (x: number, m = 0, s = 1) => Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
export function ols(x: number[], y: number[]) {
  if (x.length !== y.length || x.length < 3) throw new Error("A line needs at least three pairs");
  const n = x.length, mx = mean(x), my = mean(y), sxx = x.reduce((s, v) => s + (v - mx) ** 2, 0), syy = y.reduce((s, v) => s + (v - my) ** 2, 0), sxy = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0);
  if (sxx === 0) throw new Error("All x values are the same");
  const slope = sxy / sxx, icpt = my - slope * mx, rss = y.reduce((s, v, i) => s + (v - icpt - slope * x[i]) ** 2, 0);
  return { n, slope, icpt, r: syy ? sxy / Math.sqrt(sxx * syy) : 0, s: Math.sqrt(rss / (n - 2)), mx, sxx, at: (v: number) => icpt + slope * v };
}
export const corr = (x: number[], y: number[]) => (x.length > 2 ? ols(x, y).r : NaN);
/** Regularised incomplete beta by continued fraction (Lentz). */
function betai(a: number, b: number, x: number): number {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const lg = (z: number): number => { const c = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]; if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lg(1 - z); z -= 1; let s = 0.99999999999980993; c.forEach((v, i) => (s += v / (z + i + 1))); const t = z + 7.5; return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(s); };
  const bt = Math.exp(lg(a + b) - lg(a) - lg(b) + a * Math.log(x) + b * Math.log(1 - x));
  const cf = (a: number, b: number, x: number) => { let c = 1, d = 1 - ((a + b) * x) / (a + 1); d = 1 / (Math.abs(d) < 1e-30 ? 1e-30 : d); let h = d; for (let m = 1; m <= 200; m++) { const m2 = 2 * m; let aa = (m * (b - m) * x) / ((a - 1 + m2) * (a + m2)); d = 1 / (1 + aa * d || 1e-30); c = 1 + aa / c || 1e-30; h *= d * c; aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + 1 + m2)); d = 1 / (1 + aa * d || 1e-30); c = 1 + aa / c || 1e-30; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-12) break; } return h; };
  return x < (a + 1) / (a + b + 2) ? (bt * cf(a, b, x)) / a : 1 - (bt * cf(b, a, 1 - x)) / b;
}
export const tcdf = (t: number, df: number) => { const p = 0.5 * betai(df / 2, 0.5, df / (df + t * t)); return t > 0 ? 1 - p : p; };
/** Upper quantile of Student's t, by bisection. */
export function tq(p: number, df: number) { let lo = -200, hi = 200; for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; tcdf(m, df) < p ? (lo = m) : (hi = m); } return (lo + hi) / 2; }
/** Chance the cause is present after k independent alarms. */
export function posterior(prior: number, hit: number, falseAlarm: number, k = 1) { const a = prior * hit ** k, b = (1 - prior) * falseAlarm ** k; return a + b === 0 ? prior : a / (a + b); }
/** Prediction from a straight line fitted to years up to `cut`, with a two-sided interval. */
export function lineForecast(years: number[], v: number[], from: number, cut: number, level = 0.9) {
  const idx = years.map((y, i) => i).filter((i) => years[i] >= from && years[i] <= cut), f = ols(idx.map((i) => years[i]), idx.map((i) => v[i])), t = tq(0.5 + level / 2, f.n - 2);
  return { ...f, predict: (y: number) => { const m = f.at(y), h = t * f.s * Math.sqrt(1 + 1 / f.n + (y - f.mx) ** 2 / f.sxx); return { m, lo: m - h, hi: m + h }; } };
}
/** Prediction that nothing changes: the last value, with a range that widens as a random walk does. */
export function flatForecast(years: number[], v: number[], from: number, cut: number, level = 0.9) {
  const idx = years.map((y, i) => i).filter((i) => years[i] >= from && years[i] <= cut), last = v[idx.at(-1)!], diffs = idx.slice(1).map((i) => v[i] - v[i - 1]), s = Math.sqrt(mean(diffs.map((d) => d * d))), t = tq(0.5 + level / 2, diffs.length);
  return { n: idx.length, predict: (y: number) => ({ m: last, lo: last - t * s * Math.sqrt(y - cut), hi: last + t * s * Math.sqrt(y - cut) }) };
}
