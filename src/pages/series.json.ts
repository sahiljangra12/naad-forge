import { abs, live, series, research, source, claims, REPO } from "../lib/content";
import { item, ORDER, json } from "../lib/public";
import pkg from "../../package.json";
import log from "../../content/corrections/log.json";
void [abs, live, series, research, source, claims, REPO, item, ORDER, pkg, log];
export const GET = () => json({ schemaVersion: 1, items: series.map((s) => ({ slug: s.slug, name: s.name, objective: s.objective, url: abs(`series/${s.slug}/`), published: live.filter((p) => p.series === s.slug).length + (s.slug === "research-decoded" ? research.length : 0) })) });
