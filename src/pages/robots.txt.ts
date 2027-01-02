import { abs } from "../lib/content";
export const GET = () => new Response(`User-agent: *\nAllow: /\nSitemap: ${abs("sitemap.xml")}\n`);
