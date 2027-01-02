// Fail if a tracked file looks like it holds a credential or private material.
import { execSync } from "node:child_process"; import { readFileSync, statSync } from "node:fs";
const R = { "private key": /-----BEGIN [A-Z ]*PRIVATE KEY-----/, "GitHub token": /\bgh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}/, "AWS key": /\bAKIA[0-9A-Z]{16}\b/, "Google key": /\bAIza[0-9A-Za-z_-]{35}\b/, "Slack token": /\bxox[baprs]-[0-9A-Za-z-]{10,}/, "API key": /\bsk-[A-Za-z0-9_-]{24,}/, "assigned secret": /\b(api[_-]?key|secret|passwd|password|access[_-]?token)\b["']?\s*[:=]\s*["'][^"'\s$]{12,}["']/i };
const files = execSync("git ls-files -z").toString().split("\0").filter(Boolean), bad = [];
for (const f of files) { if (/^(workspace|\.cache)\/|(^|\/)\.env/.test(f)) bad.push(`${f}: private path is tracked`); if (/\.(mp4|webp|jpg|png|woff2)$/.test(f) || statSync(f).size > 5e6) continue; const t = readFileSync(f, "utf8"); for (const [n, x] of Object.entries(R)) if (x.test(t)) bad.push(`${f}: looks like it holds a ${n}`); }
console.log(bad.length ? bad.join("\n") : `No secrets found in ${files.length} tracked files.`); process.exit(bad.length ? 1 : 0);
