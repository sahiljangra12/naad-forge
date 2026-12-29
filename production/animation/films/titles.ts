import * as E from "../engine";
import type { Env } from "../engine";
const { C, ramp, text } = E;
/** Documentary opening title (0 to 7 s) and closing credits (7 to 24 s). */
const CREDITS: [string, string][] = [
  ["Written and produced by", "NaadForge"], ["Narration", "Synthetic voice, Kokoro-82M, run locally"], ["Score and sound", "Computed from the films' own data"],
  ["Old Faithful record", "Härdle 1991; Azzalini and Bowman 1990"], ["Confidence interval study", "Hoekstra, Morey, Rouder and Wagenmakers 2014"],
  ["Interpretation", "Greenland and colleagues 2016"], ["Global temperature", "NASA GISS, GISTEMP v4"], ["Earth image", "NASA, PIA18033"]];
export function draw(e: Env) {
  const { ctx, W, H, t } = e, k = E.u(e);
  ctx.fillStyle = C.black; ctx.fillRect(0, 0, W, H);
  if (t < 7) {
    const out = 1 - ramp(t, 6.1, 6.9);
    E.haze(ctx, W * 0.5, H * 0.52, W * 0.55, "#7a3312", 0.4 * ramp(t, 0.2, 2.4) * out);
    // one string becomes three, one per film
    for (let i = 0; i < 3; i++) {
      const p = ramp(t, 0.3, 1.5), sep = ramp(t, 1.7, 3.2), y = H * 0.5 + (i - 1) * 150 * k * sep, a = i === 1 ? 1 : sep, ring = Math.exp(-Math.max(0, t - 1.2 - i * 0.25) * 0.75), pts: [number, number][] = [];
      for (let j = 0; j <= 240; j++) { const q = j / 240; pts.push([W * 0.5 + (q - 0.5) * W * 1.04 * p, y + 62 * k * ring * Math.sin((i + 1) * Math.PI * q) * Math.cos(t * (11 + i * 6))]); }
      E.stroke(ctx, pts, i === 1 ? C.amber : C.orange, 3 * k, 0.55 * a * out * (1 - 0.55 * ramp(t, 3, 4)));
    }
    text(e, "Three Ways", W / 2, H * 0.5 - 24 * k, { size: 176 * k, font: "Newsreader", weight: 400, align: "center", a: ramp(t, 2.6, 3.5) * out });
    text(e, "to Be Misled", W / 2, H * 0.5 + 146 * k, { size: 176 * k, font: "Newsreader", weight: 400, align: "center", a: ramp(t, 2.9, 3.8) * out });
    text(e, "A NaadForge original", W / 2, H * 0.5 + 262 * k, { size: 34 * k, align: "center", color: C.silver, a: ramp(t, 3.7, 4.5) * out });
    return;
  }
  const q = t - 7, out = 1 - ramp(t, 23.2, 23.95), list = 1 - ramp(q, 10.6, 11.4);
  CREDITS.forEach(([a, b], i) => {
    const y = H * 0.17 + i * 84 * k, al = ramp(q, 0.5 + i * 0.22, 1.1 + i * 0.22) * list;
    text(e, a, W * 0.47, y, { size: 32 * k, align: "right", color: C.silver, a: al }); text(e, b, W * 0.5, y, { size: 34 * k, weight: 540, a: al, maxW: W * 0.44 });
  });
  if (q > 11.2) {
    const p = q - 11.2, s = 220 * k;
    E.symbol(e, W / 2, H * 0.36, s, p / 1.0, Math.exp(-Math.max(0, p - 0.5) * 1.5), p, out);
    text(e, "NaadForge", W / 2, H * 0.36 + s * 0.5 + 118 * k, { size: 84 * k, weight: 640, stretch: "expanded", align: "center", a: ramp(p, 0.5, 1.1) * out });
    text(e, "Every claim, sourced on the film's page", W / 2, H * 0.36 + s * 0.5 + 196 * k, { size: 33 * k, align: "center", a: ramp(p, 0.9, 1.5) * out });
    text(e, "sahiljangra12.github.io/naad-forge", W / 2, H * 0.36 + s * 0.5 + 246 * k, { size: 29 * k, align: "center", color: C.amber, a: ramp(p, 1, 1.6) * out });
  }
}
export const sources = "";
/** Brand ident on its own: only the end card, with a line instead of sources. */
export const reveal = { draw: (e: Env) => { e.ctx.fillStyle = C.black; e.ctx.fillRect(0, 0, e.W, e.H); }, sources: "Engineering the art of storytelling." };
