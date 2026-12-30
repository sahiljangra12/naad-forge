import { abs, live, series, research, source, claims, REPO } from "../lib/content";
import { item, ORDER, json } from "../lib/public";
import pkg from "../../package.json";
import log from "../../content/corrections/log.json";
void [abs, live, series, research, source, claims, REPO, item, ORDER, pkg, log];
export const GET = () => json({ name: "NaadForge", tagline: "Engineering the art of storytelling.", parent: "Sahil Lab", relationship: "A Sahil Labs company", url: abs(), logo: { symbolDark: abs("brand/symbol-on-dark.svg"), symbolLight: abs("brand/symbol-on-light.svg"), horizontalDark: abs("brand/logo-horizontal-on-dark.svg"), horizontalLight: abs("brand/logo-horizontal-on-light.svg"), social: abs("brand/social-icon.png") }, colors: { obsidian: "#080808", carbon: "#131313", graphite: "#242424", orange: "#FF5A1F", amber: "#FF9D42", ivory: "#F4F1EA", silver: "#A3A3A3" }, repository: REPO, feeds: { rss: abs("feed.xml"), atom: abs("atom.xml") }, data: ["productions", "series", "research", "status", "latest"].map((n) => abs(`${n}.json`)) });
