import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
export const ROOT = path.resolve(import.meta.dirname, "../..");
export const FORMATS = { vertical: [1080, 1920], landscape: [1920, 1080], square: [1080, 1080], portrait: [1080, 1350], uhd: [3840, 2160], reel: [1080, 1920] };
// Reels are laid out on a shorter frame, so captions fit above the area Instagram covers. The ground fades to black there, so no edge shows.
const LAYOUT = { reel: 1800 };
const b64 = (p) => readFileSync(path.join(ROOT, p)).toString("base64");
const face = (n, p, w, s = "") => `@font-face{font-family:${n};src:url(data:font/woff2;base64,${b64("node_modules/" + p)}) format("woff2");font-weight:${w};${s}}`;

export async function open(slug, format, { endCard = true } = {}) {
  const [W, H] = FORMATS[format] ?? (() => { throw new Error(`Unknown format ${format}`); })();
  const titles = path.join(ROOT, `production/timing/${slug}.titles.json`);
  const tp = existsSync(titles) ? titles : path.join(ROOT, `production/timing/${slug}.json`);
  if (!existsSync(tp)) throw new Error(`No timing for ${slug}. Run: npm run film:narrate -- ${slug}`);
  const film = JSON.parse(readFileSync(path.join(ROOT, `production/films/${slug}.json`), "utf8")), timing = JSON.parse(readFileSync(tp, "utf8"));
  const js = (await build({ entryPoints: [path.join(ROOT, "production/animation/main.ts")], bundle: true, write: false, format: "iife", loader: { ".json": "json" } })).outputFiles[0].text;
  const css = face("Archivo", "@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2", "100 900", "font-stretch:62% 125%;")
    + face("Spline", "@fontsource-variable/spline-sans-mono/files/spline-sans-mono-latin-wght-normal.woff2", "300 700")
    + face("Newsreader", "@fontsource-variable/newsreader/files/newsreader-latin-standard-normal.woff2", "200 800");
  const browser = await chromium.launch({ executablePath: process.env.NF_CHROMIUM || undefined }), page = await browser.newPage();
  page.on("pageerror", (e) => { console.error("page error:", e.message); });
  await page.setContent(`<style>${css}</style><canvas></canvas><script>${js.replaceAll("</script", "<\\/script")}</script>`);
  const earth = slug === "one-record-three-stories" ? "data:image/jpeg;base64," + b64("production/assets/nasa-pia18033-2200.jpg") : undefined;
  await page.evaluate((o) => window.setup(o), { slug, W, H, film, timing, earth, endCard, layoutH: LAYOUT[format] });
  return { W, H, film, timing, frame: async (t, type, q) => Buffer.from(await page.evaluate(([a, b, c]) => window.frame(a, b, c), [t, type, q]), "base64"), close: () => browser.close() };
}
