import { abs, link, media, live, research, KIND, claimsFor, type Production } from "./content";
export const ORDER = { original: 0, short: 1, story: 2, visual: 3 } as const;
export const json = (o: unknown) => new Response(JSON.stringify(o, null, 2) + "\n", { headers: { "Content-Type": "application/json; charset=utf-8" } });
/** The public view of a production. Fields are listed one by one so nothing private can slip in. */
export const item = (p: Production) => { const m = media[p.slug]; return { id: p.id, kind: KIND[p.type], title: p.title, description: p.dek, url: abs(link(p)), series: p.series, subjects: p.topics, publishedAt: p.publishedAt, verifiedAt: p.verifiedAt, claims: claimsFor(p).length, ...(m && { durationSeconds: m.duration, thumbnail: abs(m.poster.replace(".webp", ".jpg")), video: abs(m.files[0].path), captions: abs(m.captions), transcript: abs(m.transcript) }) }; };
export const xml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
export const feedItems = () => [...live.map((p) => ({ title: p.title, text: p.dek, url: abs(link(p)), date: p.publishedAt, kind: KIND[p.type] as string, o: ORDER[p.type] as number })), ...research.map((r) => ({ title: r.title, text: r.summary, url: abs(`research/${r.slug}/`), date: r.publishedAt, kind: "Research summary", o: 2 }))].sort((a, b) => b.date.localeCompare(a.date) || a.o - b.o);
export const stamp = (d: string) => new Date(d + "T17:00:00Z");
