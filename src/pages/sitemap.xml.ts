import { abs, all, link, series, topics, research, live, media, mmss } from "../lib/content";
import { xml } from "../lib/public";
void mmss;
export const GET = () => {
  const fixed = ["", "originals/", "shorts/", "visuals/", "stories/", "conversations/", "series/", "research/", "archive/", "dispatch/", "about/", "methodology/", "sources/", "corrections/", "contact/", "accessibility/", "privacy/"];
  const used = topics.filter((t) => live.some((p) => p.topics.includes(t.slug)) || research.some((r) => r.topics.includes(t.slug)));
  const urls = [...fixed.map((u) => ({ u, x: "", d: "" })), ...series.map((s) => ({ u: `series/${s.slug}/`, x: "", d: "" })), ...used.map((t) => ({ u: `topics/${t.slug}/`, x: "", d: "" })), ...research.map((r) => ({ u: `research/${r.slug}/`, x: "", d: r.verifiedAt })),
    ...all.map((p) => { const m = media[p.slug]; return { u: link(p), d: p.verifiedAt, x: m ? `<video:video><video:thumbnail_loc>${abs(m.poster.replace(".webp", ".jpg"))}</video:thumbnail_loc><video:title>${xml(p.title)}</video:title><video:description>${xml(p.dek)}</video:description><video:content_loc>${abs(m.files[0].path)}</video:content_loc><video:duration>${Math.round(m.duration)}</video:duration><video:publication_date>${p.publishedAt}</video:publication_date></video:video>` : "" }; })];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n${urls.map(({ u, x, d }) => `<url><loc>${abs(u)}</loc>${d && `<lastmod>${d}</lastmod>`}${x}</url>`).join("\n")}\n</urlset>\n`, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
