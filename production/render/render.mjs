// Render a film: node production/render/render.mjs <slug> <format> [--fps 30]
// Frames go straight to the encoder. The file only gets its final name after a clean finish.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import path from "node:path";
import { open, ROOT } from "./harness.mjs";
const [slug, format = "vertical"] = process.argv.slice(2);
const fps = 30, dir = path.join(ROOT, ".cache/masters"), audio = path.join(ROOT, `.cache/audio/${slug}/mix.wav`);
if (!existsSync(audio)) throw new Error(`No mix for ${slug}. Run: npm run film:score -- ${slug}`);
mkdirSync(dir, { recursive: true });
const out = path.join(dir, `${slug}-${format}.mp4`), tmp = path.join(dir, `${slug}-${format}.part.mp4`);
const r = await open(slug, format), total = Math.round(r.timing.duration * fps), t0 = Date.now();
const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-", "-i", audio, "-map", "0:v", "-map", "1:a",
  "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
  "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", String(r.timing.duration), tmp], { stdio: ["pipe", "inherit", "inherit"] });
const done = once(ff, "close");
try {
  for (let i = 0; i < total; i++) {
    if (ff.exitCode !== null) throw new Error("Encoder stopped early");
    if (!ff.stdin.write(await r.frame(i / fps, "image/jpeg", 0.96))) await once(ff.stdin, "drain");
    if (i % 300 === 0) console.log(`${slug} ${format} ${i}/${total} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end();
  const [code] = await done;
  if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
  renameSync(tmp, out);
  console.log("wrote", path.relative(ROOT, out));
} catch (e) { ff.kill(); rmSync(tmp, { force: true }); console.error("Render failed, no file was replaced:", e.message); process.exitCode = 1; }
finally { await r.close(); }
