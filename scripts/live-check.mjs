// Check the deployed site from outside. Usage: node scripts/live-check.mjs <base url> [--all]
const base = process.argv[2], all = process.argv.includes("--all"), bad = []; let n = 0;
const get = async (u, o = {}) => { for (let i = 0; ; i++) { try { const r = await fetch(u, { redirect: "follow", signal: AbortSignal.timeout(20000), ...o }); if (r.ok || i >= 5) return r; } catch (e) { if (i >= 5) return { ok: false, status: e.message, text: async () => "", headers: new Headers() }; } await new Promise((r) => setTimeout(r, 2000 * 2 ** i)); } };
const want = async (u, test, what) => { n++; const r = await get(u); const t = r.ok ? await r.text() : ""; if (!r.ok || !test(t, r)) bad.push(`${what ?? u}: ${r.status}`); return t; };
const home = await want(base, (t) => t.includes("The world is more interesting"), "homepage"); console.log("Canonical:", /rel="canonical" href="([^"]+)"/.exec(home)?.[1]);
const status = JSON.parse((await want(base + "status.json", (t) => JSON.parse(t).status === "live")) || "{}"); console.log("Status:", JSON.stringify(status));
const map = await want(base + "sitemap.xml", (t) => t.includes("<urlset")); const urls = [...map.matchAll(/<loc>([^<]+)</g)].map((m) => m[1]);
for (const u of urls) await want(u, (t) => /<h1[\s>]/.test(t));
await want(base + "feed.xml", (t) => t.includes("<rss"));
const missing = await fetch(base + "no-such-page/"); if (missing.status !== 404) bad.push(`missing page gave ${missing.status}`);
const items = JSON.parse((await want(base + "productions.json", () => true)) || '{"items":[]}').items;
for (const i of items.filter((x) => x.video)) { n++; const r = await get(i.video, { headers: { Range: "bytes=0-99" } }); if (r.status !== 206 || !/video\/mp4/.test(r.headers.get("content-type") ?? "")) bad.push(`${i.title}: film gave ${r.status} ${r.headers.get("content-type")}, seeking may not work`); await want(i.captions, (t) => t.startsWith("WEBVTT")); }
if (all) { const ext = new Set(); for (const u of urls) for (const m of (await (await get(u)).text()).matchAll(/href="(https:\/\/[^"]+)"/g)) if (!m[1].startsWith(new URL(base).origin)) ext.add(m[1].replaceAll("&amp;", "&")); const soft = []; for (const u of ext) { let s; try { s = (await fetch(u, { signal: AbortSignal.timeout(20000), headers: { "User-Agent": "Mozilla/5.0 (NaadForge link check)" } })).status; } catch (e) { s = e.message; } n++; if (s === 404 || s === 410) bad.push(`${u}: ${s}`); else if (s !== 200) soft.push(`${u}: ${s}`); } if (soft.length) console.log("Could not confirm, often because a site blocks robots:\n" + soft.join("\n")); }
console.log(bad.length ? "FAIL\n" + bad.join("\n") : `Live site passed ${n} checks.`); process.exit(bad.length ? 1 : 0);
