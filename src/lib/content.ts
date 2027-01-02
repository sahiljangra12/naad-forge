import productions from "../../content/productions/productions.json";
import mediaJson from "../../content/productions/media.json";
import claimsJson from "../../content/evidence/claims.json";
import sourcesJson from "../../content/evidence/sources.json";
import seriesJson from "../../content/series/series.json";
import topicsJson from "../../content/topics.json";
import researchJson from "../../content/research/research.json";
import provenance from "../../data/provenance.json";

export type Claim = { id: string; production: string; claim: string; source: string[]; sourceLocation: string; evidence: string; calculation: string | null; status: string; limitations: string[]; reviewedAt: string; reviewMethod: string; reviewer: string | null; lines: string[] };
export type Source = { id: string; type: string; title: string; authors: string[]; year: number; publisher: string; doi: string | null; url: string; status: string; access: string; dataset?: string; checked: string };
export type Production = {
  id: string; type: "short" | "original" | "story" | "visual"; slug: string; title: string; dek: string; series: string; topics: string[]; state: string;
  publishedAt: string; verifiedAt: string; versions: { version: string; date: string; note: string }[]; corrections: { date: string; note: string }[]; withdrawn: boolean;
  sources: string[]; accessibility: string; parts?: string[]; simulated?: boolean;
};
export type Media = {
  duration: number; files: { path: string; format: string; width: number; height: number; label: string; bytes: number }[]; posters: { landscape: string; vertical?: string }; poster: string; preview?: string;
  captions: string; srt: string; transcript: string; chapters: { start: number; title: string }[]; lines: { start: number; end: number; text: string; claims: string[]; scene: string }[]; scenes: { start: number; title: string; visual: string }[];
};
export type Research = (typeof researchJson)[number];
export type Series = (typeof seriesJson)[number];

export const all = (productions as Production[]).filter((p) => ["Published", "Corrected", "Withdrawn"].includes(p.state));
export const live = all.filter((p) => !p.withdrawn);
export const ofType = (t: Production["type"]) => live.filter((p) => p.type === t);
export const media = mediaJson as unknown as Record<string, Media>;
export const claims = claimsJson as unknown as Claim[];
export const sources = sourcesJson as Source[];
export const source = (id: string) => sources.find((s) => s.id === id)!;
export const series = seriesJson as Series[];
export const topics = topicsJson;
export const research = researchJson as Research[];
export const data = provenance as Record<string, any>;
export const claimsFor = (p: Production) => { const ids = p.parts ? all.filter((x) => p.parts!.includes(x.slug)).map((x) => x.id) : [p.id]; return claims.filter((c) => ids.includes(c.production)); };

const BASE = import.meta.env.BASE_URL.replace(/\/?$/, "/");
/** Site path under the GitHub Pages base. */
export const url = (p = "") => BASE + p.replace(/^\//, "");
export const abs = (p = "") => new URL(url(p), import.meta.env.SITE).href;
export const DIR = { short: "shorts", original: "originals", story: "stories", visual: "visuals" } as const;
export const link = (p: Production) => `${DIR[p.type]}/${p.slug}/`;
export const KIND = { short: "Short film", original: "Original film", story: "Story", visual: "Interactive" } as const;
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const spoken = (s: number) => { const m = Math.floor(s / 60), r = Math.round(s % 60); return [m && `${m} min`, r && `${r} sec`].filter(Boolean).join(" "); };
export const day = (d: string) => new Date(d.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const REPO = "https://github.com/sahiljangra12/naad-forge";
