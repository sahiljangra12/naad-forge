import { readFileSync } from "node:fs";
const FILES: Record<string, string> = { "co2.json": "data/derived/co2.json", "owid-co2-subset.csv": "data/raw/owid-co2-subset.csv", "faithful.csv": "data/raw/faithful.csv", "gistemp-v4-global.csv": "data/raw/gistemp-v4-global.csv", "ucb-admissions.csv": "data/raw/ucb-admissions.csv", "ci-simulation.json": "data/derived/ci-simulation.json" };
export const getStaticPaths = () => Object.keys(FILES).map((file) => ({ params: { file } }));
export const GET = ({ params }: { params: { file: string } }) => new Response(readFileSync(FILES[params.file], "utf8"), { headers: { "Content-Type": params.file.endsWith("json") ? "application/json" : "text/csv" } });
