import { abs, live, series, research, source, claims, REPO } from "../lib/content";
import { item, ORDER, json } from "../lib/public";
import pkg from "../../package.json";
import log from "../../content/corrections/log.json";
void [abs, live, series, research, source, claims, REPO, item, ORDER, pkg, log];
export const GET = () => json({ schemaVersion: 1, items: research.map((r) => { const s = source(r.source); return { id: r.id, title: r.title, summary: r.summary, url: abs(`research/${r.slug}/`), publishedAt: r.publishedAt, evidenceType: r.evidenceType, access: r.access, study: { title: s.title, authors: s.authors, year: s.year, publisher: s.publisher, doi: s.doi, url: s.url } }; }) });
