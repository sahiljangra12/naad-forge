import { abs, live, series, research, source, claims, REPO } from "../lib/content";
import { item, ORDER, json } from "../lib/public";
import pkg from "../../package.json";
import log from "../../content/corrections/log.json";
void [abs, live, series, research, source, claims, REPO, item, ORDER, pkg, log];
export const GET = () => json({ schemaVersion: 1, status: "live", version: pkg.version, productions: live.length, researchSummaries: research.length, claimsVerified: claims.length, corrections: log.length, externalReview: "none recorded", latestPublication: live.map((p) => p.publishedAt).sort().at(-1) });
