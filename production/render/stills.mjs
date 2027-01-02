// Draw single frames: node production/render/stills.mjs <slug> <format> <outdir> t1 t2 ...
import { mkdirSync, writeFileSync } from "node:fs";
import { open } from "./harness.mjs";
const [slug, format, dir, ...ts] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const r = await open(slug, format);
for (const t of ts) writeFileSync(`${dir}/${slug}-${format}-${t}.jpg`, await r.frame(+t));
await r.close();
