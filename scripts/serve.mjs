// Serve dist/ under the GitHub Pages base path, with range requests, so tests see what visitors see.
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
const root = path.resolve(process.argv[3] ?? "dist"), port = Number(process.argv[2] ?? 4321), base = "/naad-forge/";
const T = { html: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", json: "application/json", svg: "image/svg+xml", webp: "image/webp", jpg: "image/jpeg", png: "image/png", mp4: "video/mp4", vtt: "text/vtt", srt: "text/plain", txt: "text/plain; charset=utf-8", xml: "application/xml", woff2: "font/woff2", csv: "text/csv" };
createServer((q, r) => {
  const u = new URL(q.url, "http://x"); let p = decodeURIComponent(u.pathname);
  if (p === "/" || p === "/naad-forge") { r.writeHead(301, { Location: base }); return r.end(); }
  let f = p.startsWith(base) ? path.join(root, p.slice(base.length)) : "";
  if (f && !f.startsWith(root)) f = "";
  if (f && existsSync(f) && statSync(f).isDirectory()) { if (!p.endsWith("/")) { r.writeHead(301, { Location: p + "/" }); return r.end(); } f = path.join(f, "index.html"); }
  let code = 200; if (!f || !existsSync(f)) { code = 404; f = path.join(root, "404.html"); }
  const ext = path.extname(f).slice(1), size = statSync(f).size, h = { "Content-Type": T[ext] ?? "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": "max-age=600" }, m = /bytes=(\d*)-(\d*)/.exec(q.headers.range ?? "");
  if (m && code === 200) { const a = m[1] ? +m[1] : size - +m[2], b = m[1] && m[2] ? +m[2] : size - 1; if (a >= size) { r.writeHead(416); return r.end(); } r.writeHead(206, { ...h, "Content-Range": `bytes ${a}-${b}/${size}`, "Content-Length": b - a + 1 }); return createReadStream(f, { start: a, end: b }).pipe(r); }
  if (/^(html|css|js|json|svg|xml|txt|csv)$/.test(ext) && /gzip/.test(q.headers["accept-encoding"] ?? "")) { const z = gzipSync(readFileSync(f)); r.writeHead(code, { ...h, "Content-Encoding": "gzip", "Content-Length": z.length }); return r.end(z); }
  r.writeHead(code, { ...h, "Content-Length": size }); createReadStream(f).pipe(r);
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}${base}`));
