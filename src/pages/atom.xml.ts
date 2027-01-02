import { feedItems, stamp, xml } from "../lib/public";
import { abs } from "../lib/content";
export const GET = () => { const it = feedItems(); return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom"><title>NaadForge</title><id>${abs()}</id><link href="${abs()}"/><link rel="self" href="${abs("atom.xml")}"/><updated>${stamp(it[0].date).toISOString()}</updated><author><name>NaadForge</name></author>
${it.map((i) => `<entry><title>${xml(i.title)}</title><id>${i.url}</id><link href="${i.url}"/><updated>${stamp(i.date).toISOString()}</updated><summary>${xml(i.text)}</summary></entry>`).join("\n")}
</feed>
`, { headers: { "Content-Type": "application/atom+xml; charset=utf-8" } }); };
