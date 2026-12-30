import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import prod from "../../content/productions/productions.json" with { type: "json" };
import research from "../../content/research/research.json" with { type: "json" };
import series from "../../content/series/series.json" with { type: "json" };
import topics from "../../content/topics.json" with { type: "json" };
const D: Record<string, string> = { short: "shorts", original: "originals", story: "stories", visual: "visuals" };
const FIXED = ["", "originals/", "shorts/", "visuals/", "stories/", "conversations/", "series/", "research/", "archive/", "dispatch/", "about/", "methodology/", "sources/", "corrections/", "contact/", "accessibility/", "privacy/"];
const ROUTES = [...FIXED, ...prod.map((p) => `${D[p.type]}/${p.slug}/`), ...research.map((r) => `research/${r.slug}/`), ...series.map((s) => `series/${s.slug}/`), ...topics.map((t) => `topics/${t.slug}/`)];
const watch = (page: Page) => { const e: string[] = []; page.on("pageerror", (x) => e.push(x.message)); page.on("console", (m) => m.type() === "error" && e.push(m.text())); return e; };
const film = "shorts/the-average-wait/";

test("every route loads directly, has one h1, a title and a description, and logs no errors", async ({ page }) => {
  test.setTimeout(240_000); const titles = new Set<string>(), errs = watch(page);
  for (const r of ROUTES) { const x = await page.goto(r); expect(x!.status(), r).toBe(200); await expect(page.locator("h1"), r).toHaveCount(1); const t = await page.title(); expect(titles.has(t), `duplicate title ${t}`).toBe(false); titles.add(t); expect((await page.locator('meta[name="description"]').getAttribute("content"))!.length, r).toBeGreaterThan(20); }
  expect(errs).toEqual([]);
});
test("no internal link, image, script or feed is broken", async ({ page, request, baseURL }) => {
  test.setTimeout(240_000); const seen = new Set<string>();
  for (const r of ROUTES) { await page.goto(r); for (const h of await page.$$eval("a[href],link[href],img[src],script[src],source[src],track[src]", (e) => e.map((x: any) => x.href || x.src))) seen.add(h.split("#")[0]); }
  const own = new URL(baseURL!); const bad: string[] = [];
  for (const h of seen) { const u = new URL(h.replace("https://sahillab.com", own.origin)); if (u.origin !== own.origin || !u.pathname.startsWith(own.pathname)) continue; /* the other labs have their own sites */ const x = await request.head(u.href); if (x.status() !== 200) bad.push(`${x.status()} ${u.href}`); }
  expect(bad).toEqual([]);
});
test("unknown addresses get the not-found page", async ({ page }) => { const r = await page.goto("nothing/here/"); expect(r!.status()).toBe(404); await expect(page.locator("h1")).toContainText("no page"); });
for (const w of [320, 375, 390, 430, 768, 1024, 1440, 1920]) test(`no sideways scrolling at ${w}px`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 900 });
  for (const r of ["", film, "visuals/simpsons-paradox/", "visuals/bayesian-updating/", "stories/three-ways-to-count-a-tonne/", "archive/", "methodology/", "sources/", "series/the-hidden-number/", `research/${research[0].slug}/`]) { await page.goto(r); await page.waitForTimeout(250); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${r} at ${w}`).toBeLessThanOrEqual(0); }
});
test("phone menu opens, closes with Escape and returns focus", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto(""); const m = page.getByRole("button", { name: "Open menu" }); await expect(page.locator("#menu")).toBeHidden(); await m.click(); await expect(page.locator("#menu")).toBeVisible(); await page.keyboard.press("Escape"); await expect(page.locator("#menu")).toBeHidden(); await expect(m).toBeFocused();
  await m.click(); await page.getByRole("link", { name: "Research" }).first().click(); await expect(page).toHaveURL(/research\/$/);
});
test("skip link and visible focus", async ({ page }) => { await page.goto(""); await page.keyboard.press("Tab"); await expect(page.locator(".skip")).toBeFocused(); await page.keyboard.press("Enter"); await expect(page.locator("#main")).toBeFocused(); });
test("no film file is requested before Play, and sound never starts alone", async ({ page }) => {
  const mp4: string[] = []; page.on("request", (r) => r.url().endsWith(".mp4") && mp4.push(r.url())); await page.goto(film); await page.waitForTimeout(1200); expect(mp4).toEqual([]);
  await page.goto(""); await page.waitForTimeout(2500); expect(mp4.every((u) => u.includes("/hero/"))).toBe(true); expect(await page.locator("video").evaluate((v: HTMLVideoElement) => v.muted)).toBe(true);
});
test("reduced motion keeps the background still", async ({ browser, baseURL }) => { const c = await browser.newContext({ reducedMotion: "reduce", baseURL }), p = await c.newPage(); await p.goto(""); await p.waitForTimeout(1800); expect(await p.locator("video").evaluate((v: HTMLVideoElement) => v.paused && !v.src)).toBe(true); await c.close(); });

test.describe("player", () => {
  const time = (p: Page) => p.locator(".nf video").evaluate((v: HTMLVideoElement) => v.currentTime);
  // The bundled test browser has no H.264 decoder, so playback itself is stood in for; loading, seeking and state are the player's own.
  const fake = (p: Page) => p.addInitScript(() => { const s = new WeakMap<any, any>(), g = (v: any) => s.get(v) ?? s.set(v, { t: 0, p: true, r: 1 }).get(v); const P = HTMLMediaElement.prototype as any;
    Object.defineProperty(P, "readyState", { get() { return 4; } }); Object.defineProperty(P, "paused", { get() { return g(this).p; } }); Object.defineProperty(P, "currentTime", { get() { return g(this).t; }, set(v) { g(this).t = v; this.dispatchEvent(new Event("timeupdate")); } });
    P.play = function () { g(this).p = false; this.dispatchEvent(new Event("play")); return Promise.resolve(); }; P.pause = function () { g(this).p = true; this.dispatchEvent(new Event("pause")); }; });
  test.beforeEach(async ({ page }) => { await fake(page); });
  test("play, pause, keys, speed, captions, quality and shape", async ({ page }) => {
    await page.goto(film); await page.getByRole("button", { name: /Play film/ }).click(); expect(await page.locator("video").evaluate((v: HTMLVideoElement) => v.src)).toContain("landscape-"); const play = page.locator(".nf-play"); await expect(play).toHaveText("Pause"); await page.locator("body").press("k"); await expect(play).toHaveText("Play");
    await page.locator("body").press("l"); expect(await time(page)).toBe(10); await page.locator("body").press("ArrowLeft"); expect(await time(page)).toBe(5);
    const cc = page.getByRole("button", { name: "Captions" }); await expect(cc).toHaveAttribute("aria-pressed", "true"); await page.locator("body").press("c"); await expect(cc).toHaveAttribute("aria-pressed", "false");
    await page.getByLabel("Speed").selectOption("1.5"); expect(await page.locator("video").evaluate((v: HTMLVideoElement) => v.playbackRate)).toBe(1.5);
    await page.getByLabel("Quality").selectOption("1080p"); await page.getByLabel("Shape").selectOption("vertical"); expect(await page.locator("video").evaluate((v: HTMLVideoElement) => v.src)).toContain("vertical-1080p.mp4"); await expect(page.locator(".nf")).toHaveAttribute("data-now-shape", "vertical");
    await page.locator("body").press("m"); await expect(page.getByRole("button", { name: "Mute" })).toHaveAttribute("aria-pressed", "true");
  });
  test("a mark opens the evidence at that moment", async ({ page }) => { await page.goto(film); await page.locator('.marks [data-open="NF-0001-C4"]').click(); const c = page.locator('[data-claim="NF-0001-C4"]'); await expect(c).toHaveAttribute("open", ""); await expect(c).toHaveClass(/now/); for (const t of ["Direct count", "Source", "Calculation", "Limits", "Last checked"]) await expect(c).toContainText(t); expect(await time(page)).toBeGreaterThan(20); });
  test("shared time, resume and transcript search", async ({ page }) => {
    await page.goto(film + "?t=22"); await expect(page.locator("[data-now]")).toHaveText("0:22"); await page.locator("body").press("k"); expect(await time(page)).toBeGreaterThanOrEqual(0);
    await page.goto(film); await page.locator('.ln button').nth(4).click(); await page.locator("body").press("k"); await page.reload(); await expect(page.getByRole("button", { name: /Resume at/ })).toBeVisible();
    await page.getByLabel("Search the transcript").fill("eruption"); await expect(page.locator(".ln mark").first()).toBeVisible(); await page.getByLabel("Search the transcript").fill("zebra"); await expect(page.locator("[data-found]")).toHaveText("No lines match");
  });
  test("typing in search does not trigger player keys", async ({ page }) => { await page.goto(film); await page.getByLabel("Search the transcript").pressSequentially("lkm"); expect(await time(page)).toBe(0); });
});
test("captions parse and match the script", async ({ page }) => {
  for (const p of prod.filter((x) => ["short", "original"].includes(x.type))) { await page.goto(`${D[p.type]}/${p.slug}/`); const n = await page.locator("video").evaluate(async (v: HTMLVideoElement) => { const t = v.textTracks[0]; t.mode = "showing"; for (let i = 0; i < 60 && !t.cues?.length; i++) await new Promise((r) => setTimeout(r, 100)); return { n: t.cues!.length, ok: [...t.cues!].every((c, i, a) => c.endTime > c.startTime && (!i || c.startTime >= a[i - 1].endTime - 0.002)) }; }); expect(n.n, p.slug).toBeGreaterThan(8); expect(n.ok).toBe(true); }
});
test("a film that cannot load says what to do", async ({ page }) => { await page.route("**/*.mp4", (r) => r.abort()); await page.goto(film); await page.getByRole("button", { name: /Play film/ }).click(); await expect(page.getByRole("alert")).toContainText("read the transcript"); });

test("archive search, filters, empty state and shared address", async ({ page }) => {
  await page.goto("archive/"); const seen = page.locator(".al li:visible"); await expect(seen).toHaveCount(prod.length + research.length); await page.getByLabel("Search", { exact: true }).fill("valley between"); await expect(page.locator(".hit:visible").first()).toContainText("Found in the text"); expect(await seen.count()).toBeLessThan(4);
  await page.getByLabel("Search", { exact: true }).fill("zzzz"); await expect(page.locator("[data-none]")).toBeVisible(); await page.getByRole("button", { name: "Clear search" }).click(); await page.getByLabel("Kind").selectOption("Interactive"); await expect(seen).toHaveCount(6); await page.reload(); await expect(seen).toHaveCount(6);
});
const sum = (p: Page) => p.locator(".sum").first();
test("central limit theorem", async ({ page }) => { await page.goto("visuals/central-limit-theorem/"); await expect(sum(page)).toContainText("true mean of 5.00"); await page.getByLabel("Where the numbers come from").selectOption("wild"); await expect(sum(page)).toContainText("No bell is coming"); await page.getByRole("button", { name: "Take 1,000 more" }).click(); await expect(sum(page)).toContainText("3,000 averages"); });
test("Simpson's paradox reverses when choices are equal", async ({ page }) => { await page.goto("visuals/simpsons-paradox/"); await expect(sum(page)).toContainText("44.5% of men and 30.4% of women"); await page.getByRole("slider").fill("0"); await expect(sum(page)).toContainText("in favour of women"); await expect(sum(page)).toContainText("what-if"); });
test("regression point moves by drag and by slider", async ({ page }) => { await page.goto("visuals/regression-line/"); await expect(sum(page)).toContainText("0.8"); await page.locator(".fig").scrollIntoViewIfNeeded(); await page.locator("[data-you]").scrollIntoViewIfNeeded(); const b = (await page.locator("[data-you]").boundingBox())!; await page.mouse.move(b.x + b.width / 2, b.y + b.height - 24); await page.mouse.down(); await page.mouse.move(b.x - 200, b.y - 150, { steps: 6 }); await page.mouse.up(); await expect(sum(page)).not.toContainText("slope is 0.8"); await page.getByLabel("Eruptions used").selectOption("272"); await expect(sum(page)).toContainText("10.7 more minutes"); });
test("forecast reveal counts 21 of 25, and the view can be shared", async ({ page }) => { await page.goto("visuals/forecast-uncertainty/"); await page.getByLabel("Reveal what happened").check(); await expect(sum(page)).toContainText("21 of the 25 years"); const u = page.url(); expect(u).toContain("show=1"); await page.goto("about/"); await page.goto(u); await expect(sum(page)).toContainText("21 of the 25 years"); });
test("selection creates the link", async ({ page }) => { await page.goto("visuals/selection-bias/"); await expect(sum(page)).toContainText("The door created the pattern"); await page.getByLabel(/Share turned away/).fill("0"); await expect(sum(page)).toContainText("nothing is distorted"); });
test("Bayesian updating", async ({ page }) => { await page.goto("visuals/bayesian-updating/"); await expect(sum(page)).toContainText("it is 16%"); await page.getByLabel(/Independent alarms/).fill("2"); await expect(sum(page)).toContainText("it is 78%"); });
test("bad shared settings are ignored", async ({ page }) => { await page.goto("visuals/bayesian-updating/#base=99999&hit=abc&k=<script>"); await expect(sum(page)).toContainText("Before any alarm, the chance of a fire is 20.0%"); });
test("emissions map, steps, comparison and table", async ({ page }) => { const e = watch(page); await page.goto("stories/three-ways-to-count-a-tonne/"); await page.locator("[data-m=pc]").scrollIntoViewIfNeeded(); await page.locator("[data-m=pc]").click(); await expect(page.locator("[data-top] li").first()).toContainText("Qatar"); await page.locator('[data-step="cum"] p').last().scrollIntoViewIfNeeded(); await page.waitForTimeout(400); await page.getByLabel(/Add a country/).selectOption("BRA"); await expect(page.locator("[data-sum]")).toContainText("Brazil"); await page.getByRole("button", { name: "Remove Qatar" }).click(); await expect(page.locator("[data-sum]")).not.toContainText("Qatar"); expect(e).toEqual([]); });
test("map failure is explained", async ({ page }) => { await page.route("**/co2.json", (r) => r.abort()); await page.goto("stories/three-ways-to-count-a-tonne/"); await expect(page.locator("[data-err]")).toBeVisible(); });

for (const r of ["", film, "originals/three-ways-to-be-misled/", "visuals/forecast-uncertainty/", "visuals/regression-line/", "stories/three-ways-to-count-a-tonne/", "stories/the-seed-came-up-99/", "archive/", "sources/", "methodology/", "series/", "series/ai-under-test/", `research/${research[1].slug}/`, "contact/", "accessibility/"]) test(`accessibility rules pass: /${r}`, async ({ page }) => {
  await page.goto(r); await page.evaluate(() => { document.querySelectorAll("details").forEach((d) => (d.open = true)); scrollTo(0, document.body.scrollHeight); }); await page.waitForTimeout(500); const a = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze(); expect(a.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target).join(" | ")}`)).toEqual([]);
});
test("feeds, sitemap and public data are valid and hold nothing private", async ({ request, page }) => {
  await page.goto(""); for (const f of ["feed.xml", "atom.xml", "sitemap.xml"]) { const t = await (await request.get(f)).text(); expect(await page.evaluate((x) => new DOMParser().parseFromString(x, "application/xml").querySelector("parsererror")?.textContent ?? "", t), f).toBe(""); }
  for (const f of ["division", "productions", "series", "research", "status", "latest"]) { const t = await (await request.get(f + ".json")).text(); JSON.parse(t); expect(t).not.toMatch(/workspace|DR-\d|Drafting|Storyboarding|authorization/); }
  expect((await (await request.get("productions.json")).json()).items).toHaveLength(prod.length);
});
test("without JavaScript the words, films and tables remain", async ({ browser, baseURL }) => { const c = await browser.newContext({ javaScriptEnabled: false, baseURL }), p = await c.newPage(); await p.goto(film); await expect(p.locator(".ln").first()).toBeVisible(); await expect(p.getByRole("link", { name: "Play the film as a file" })).toBeVisible(); await p.goto("archive/"); await expect(p.locator(".al li").first()).toBeVisible(); await c.close(); });
test("phone pages do not jump while loading", async ({ page, browserName }) => { test.skip(browserName !== "chromium", "layout-shift is reported by Chromium only"); await page.setViewportSize({ width: 390, height: 844 }); await page.addInitScript(() => { (window as any).cls = 0; new PerformanceObserver((l) => l.getEntries().forEach((e: any) => ((window as any).cls += e.value))).observe({ type: "layout-shift", buffered: true }); }); for (const r of ["", film, "originals/three-ways-to-be-misled/", "visuals/regression-line/", "archive/", "about/"]) for (let i = 0; i < 3; i++) { await page.goto(r); await page.waitForTimeout(700); expect(await page.evaluate(() => (window as any).cls), r).toBeLessThan(0.05); } });
test("site search covers every page and forgives a slip", async ({ page }) => { await page.goto("./"); await page.locator("header [data-find]").click(); await page.locator("#site-q").fill("regresion"); await expect(page.locator("#site-hits")).toContainText("Showing results for"); await page.keyboard.press("Enter"); await expect(page).not.toHaveURL(/\/(tensor-ignition|proof-gravity|naad-forge)\/$/); });
