import { feedItems, stamp, xml } from "../lib/public";
import { abs } from "../lib/content";
export const GET = () => { const it = feedItems(); return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>NaadForge</title><link>${abs()}</link><description>Original films, visual stories and scientific discoveries from Sahil Lab.</description><language>en</language><lastBuildDate>${stamp(it[0].date).toUTCString()}</lastBuildDate><atom:link href="${abs("feed.xml")}" rel="self" type="application/rss+xml"/>
${it.map((i) => `<item><title>${xml(i.title)}</title><link>${i.url}</link><guid isPermaLink="true">${i.url}</guid><pubDate>${stamp(i.date).toUTCString()}</pubDate><category>${i.kind}</category><description>${xml(i.text)}</description></item>`).join("\n")}
</channel></rss>
`, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } }); };
