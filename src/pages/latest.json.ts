import { abs, live, series, research, source, claims, REPO } from "../lib/content";
import { item, ORDER, json } from "../lib/public";
import pkg from "../../package.json";
import log from "../../content/corrections/log.json";
void [abs, live, series, research, source, claims, REPO, item, ORDER, pkg, log];
export const GET = () => json({ schemaVersion: 1, items: [...live].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || ORDER[a.type] - ORDER[b.type]).slice(0, 6).map(item) });
