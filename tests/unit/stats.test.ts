import { describe, expect, it } from "vitest";
import * as S from "../../src/lib/stats";
import { parseTime } from "../../src/player/player";
import { match, snippet } from "../../src/search/archive";
import { tracePath } from "../../src/lib/trace";
import { ols as filmOls } from "../../production/animation/films/one-record-three-stories";
import faithful from "../../data/derived/faithful.json";
import gis from "../../data/derived/gistemp.json";
import claims from "../../content/evidence/claims.json";
const want = (id: string) => claims.find((c) => c.id === id)!.expect as Record<string, any>;
describe("site calculations agree with the claim ledger, which Python recomputes from raw data", () => {
  it("regression", () => { const f = S.ols(faithful.eruptions, faithful.waiting); expect(f.slope).toBeCloseTo(want("NF-0103-C1").slope[0], 2); expect(f.r).toBeCloseTo(0.9, 2); });
  it("forecast back-test", () => { const f = S.lineForecast(gis.years, gis.anomaly, 1975, 2000); const n = gis.years.filter((y, i) => { if (y <= 2000) return false; const p = f.predict(y); return gis.anomaly[i] >= p.lo && gis.anomaly[i] <= p.hi; }).length; expect(n).toBe(want("NF-0104-C1").inside); });
  it("film trends", () => { const a = filmOls(2016, 2022); expect(a.m * 10).toBeCloseTo(want("NF-0003-C3").slope[0], 3); expect((a.m - 2.5706 * a.se) * 10).toBeCloseTo(-0.459, 3); expect((a.m + 2.5706 * a.se) * 10).toBeCloseTo(0.223, 3); expect(filmOls(1975, 2025).m * 10).toBeCloseTo(0.207, 3); });
});
describe("statistics library", () => {
  it("t quantiles match published tables", () => { expect(S.tq(0.975, 5)).toBeCloseTo(2.5706, 3); expect(S.tq(0.95, 24)).toBeCloseTo(1.7109, 3); expect(S.tq(0.975, 49)).toBeCloseTo(2.0096, 3); });
  it("Bayes", () => { expect(S.posterior(0.01, 0.95, 0.05)).toBeCloseTo(0.161, 3); expect(S.posterior(0.01, 0.95, 0.05, 2)).toBeCloseTo(0.785, 3); expect(S.posterior(0.01, 0.95, 0)).toBe(1); });
  it("refuses impossible lines", () => { expect(() => S.ols([1, 1, 1], [1, 2, 3])).toThrow(); expect(() => S.ols([1, 2], [1, 2])).toThrow(); });
  it("sample averages behave as the theorem says", () => { const r = S.rng(3), m = Array.from({ length: 20000 }, () => S.mean(Array.from({ length: 16 }, () => r() * 10))); expect(S.mean(m)).toBeCloseTo(5, 1); expect(S.sd(m)).toBeCloseTo(10 / Math.sqrt(12) / 4, 1); });
  it("random draws repeat for a seed", () => { const a = S.rng(9), b = S.rng(9); expect([a(), a()]).toEqual([b(), b()]); });
});
describe("small helpers", () => {
  it("shared timestamps", () => { expect(parseTime("90", 100)).toBe(90); expect(parseTime("1m30s", 100)).toBe(90); for (const x of [null, "", "-5", "abc", "200"]) expect(parseTime(x, 100)).toBeNull(); });
  it("search", () => { expect(match("old faithful geyser", "geyser old")).toBe(true); expect(match("old faithful", "whale")).toBe(false); expect(snippet("a ".repeat(60) + "geyser" + " b".repeat(60), "geyser")).toContain("geyser"); });
  it("the evidence line is flat in silence", () => { expect(tracePath([], 10).split("L").every((p) => p.endsWith(" 32.0"))).toBe(true); });
});
