// Lighthouse, mobile profile, median of three runs. Usage: node scripts/lighthouse.mjs <base url> [out.json]
import { launch } from "chrome-launcher"; import lighthouse from "lighthouse"; import { writeFileSync } from "node:fs";
const base = process.argv[2] ?? "http://127.0.0.1:4321/naad-forge/", pages = ["", "shorts/the-average-wait/", "visuals/regression-line/", "stories/three-ways-to-count-a-tonne/", "archive/", "research/does-admitting-uncertainty-cost-trust/"], out = [];
const chrome = await launch({ chromePath: process.env.CHROME_PATH, chromeFlags: ["--headless=new", "--no-sandbox"] });
const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const p of pages) for (const form of ["mobile", "desktop"]) {
  const runs = [];
  for (let i = 0; i < 3; i++) { const cfg = form === "desktop" ? { extends: "lighthouse:default", settings: { formFactor: "desktop", screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }, throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1 } } } : undefined;
    const r = await lighthouse(base + p, { port: chrome.port, logLevel: "error", onlyCategories: ["performance", "accessibility", "best-practices", "seo"] }, cfg); runs.push(r.lhr); }
  const c = (k) => Math.round(med(runs.map((r) => r.categories[k].score * 100))), a = (k) => med(runs.map((r) => r.audits[k].numericValue));
  const row = { page: "/" + p, form, performance: c("performance"), accessibility: c("accessibility"), bestPractices: c("best-practices"), seo: c("seo"), lcpSeconds: +(a("largest-contentful-paint") / 1000).toFixed(2), cls: +a("cumulative-layout-shift").toFixed(3), tbtMs: Math.round(a("total-blocking-time")), failed: [...new Set(runs.flatMap((r) => Object.values(r.audits).filter((x) => x.score === 0 && ["binary"].includes(x.scoreDisplayMode)).map((x) => x.id)))] };
  out.push(row); console.log(JSON.stringify(row));
}
await chrome.kill(); if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify({ measuredAt: new Date().toISOString(), base, runsPerPage: 3, rows: out }, null, 1) + "\n");
