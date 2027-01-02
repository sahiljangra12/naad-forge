import * as E from "../engine";
import type { Env } from "../engine";
import g from "../../../data/derived/gistemp.json";
const { C, ramp, lerp, light, text, line, scene, clamp } = E;

const yrs = g.years as number[], an = g.anomaly as number[], N = yrs.length, last = yrs[N - 1];
export function ols(a: number, b: number) {
  const p = yrs.map((y, i) => [y, an[i]]).filter(([y]) => y >= a && y <= b), n = p.length;
  const mx = p.reduce((s, q) => s + q[0], 0) / n, my = p.reduce((s, q) => s + q[1], 0) / n;
  const sxx = p.reduce((s, q) => s + (q[0] - mx) ** 2, 0), m = p.reduce((s, q) => s + (q[0] - mx) * (q[1] - my), 0) / sxx;
  const rss = p.reduce((s, q) => s + (q[1] - my - m * (q[0] - mx)) ** 2, 0);
  return { m, mx, my, se: Math.sqrt(rss / (n - 2) / sxx), n };
}
const T7 = 2.5706; // Student t, 97.5th percentile, 5 degrees of freedom
type F = [number, number, number, number]; // x0 x1 y0 y1
const WHOLE: F = [1878, last + 2, -0.7, 1.5], TALL: F = [1878, last + 2, -10, 10], SEVEN: F = [2015.6, 2022.4, 0.76, 1.08], FAN: F = [2013.4, last + 0.6, 0.62, 1.4];
const mix = (a: F, b: F, p: number) => a.map((q, i) => lerp(q, b[i], p)) as F;

export function draw(e: Env) {
  const { ctx, W, H, t, vertical: v, safe, images } = e, k = E.u(e);
  ctx.fillStyle = C.black; ctx.fillRect(0, 0, W, H);
  const s2 = scene(e, "stretch"), s3 = scene(e, "crop"), s4 = scene(e, "frame"), s5 = scene(e, "whole"), s6 = scene(e, "takeaway");
  const e2 = line(e, "e2");
  // Earth, NASA PIA18033
  const ea = ramp(t, 0, 1.0) * lerp(1, 0.17, ramp(t, s2.start - 1.2, s2.start + 0.6)) * (1 - ramp(t, e.timing.body - 0.6, e.timing.body));
  if (ea > 0) {
    const D = (v ? 1500 : 1560) * k * lerp(1, 1.16, t / 50), x = W * (v ? 0.5 : 0.68), y = H * (v ? 0.33 : 0.47);
    ctx.globalAlpha = ea; ctx.drawImage(images.earth, x - D / 2, y - D / 2, D, D);
    const gr = ctx.createLinearGradient(0, H * (v ? 0.3 : 0.2), 0, H * (v ? 0.56 : 0.9)); gr.addColorStop(0, "#08080800"); gr.addColorStop(1, "#080808");
    ctx.globalAlpha = 1; ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    const gt = ctx.createLinearGradient(0, 0, 0, H * 0.3); gt.addColorStop(0, "#080808cc"); gt.addColorStop(1, "#08080800"); ctx.fillStyle = gt; ctx.fillRect(0, 0, W, H);
    if (!v) { const gl = ctx.createLinearGradient(W * 0.15, 0, W * 0.62, 0); gl.addColorStop(0, "#080808"); gl.addColorStop(1, "#08080800"); ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H); }
  }
  // the frame: only these four numbers ever change
  let f = mix(WHOLE, TALL, ramp(t, s2.start + 0.9, s2.start + 2.9));
  f = mix(f, WHOLE, ramp(t, s3.start - 0.5, s3.start + 0.5)); f = mix(f, SEVEN, ramp(t, s3.start + 0.7, s3.start + 2.6));
  const wide = ramp(t, s4.start + 1.5, s5.start + 0.4); f = mix(f, WHOLE, wide);
  f = mix(f, FAN, ramp(t, e2.start - 0.1, e2.start + 1.5)); f = mix(f, WHOLE, ramp(t, s6.start - 0.5, s6.start + 0.9));
  const out = 1 - ramp(t, e.timing.body - 0.6, e.timing.body);
  const bx = safe.x + 92 * k, bw = safe.w - 100 * k, by0 = v ? H * 0.33 : H * 0.345, by1 = v ? H * 0.685 : H * 0.8;
  const top = lerp(v ? H * 0.47 : H * 0.52, by0, ramp(t, s2.start - 0.8, s2.start + 0.4));
  const X = (y: number) => bx + ((y - f[0]) / (f[1] - f[0])) * bw, Y = (a: number) => lerp(by1, top, (a - f[2]) / (f[3] - f[2]));

  // axes
  const ax = ramp(t, 1.2, 2.2) * out;
  const span = f[3] - f[2], step = span > 9 ? 5 : span > 4 ? 2 : span > 1 ? 0.5 : span > 0.5 ? 0.2 : 0.1;
  for (let a = Math.ceil(f[2] / step) * step; a <= f[3] + 1e-9; a += step) {
    const y = Y(a), z = Math.abs(a) < 1e-9; if (y < top - 2) continue;
    ctx.globalAlpha = ax * (z ? 0.5 : 0.2); ctx.fillStyle = C.silver; ctx.fillRect(bx, y - 0.75 * k, bw, 1.5 * k); ctx.globalAlpha = 1;
    text(e, (a > 1e-9 ? "+" : z ? "" : "−") + Math.abs(a).toFixed(step < 1 ? 1 : 0), bx - 14 * k, y + 10 * k, { size: 28 * k, font: "Spline", color: C.silver, align: "right", a: ax });
  }
  const xs = f[1] - f[0], xstep = xs > 60 ? 40 : xs > 20 ? 10 : xs > 9 ? 4 : 2;
  for (let y = Math.ceil(f[0] / xstep) * xstep; y <= f[1]; y += xstep) text(e, String(y), X(y), by1 + 52 * k, { size: 28 * k, font: "Spline", color: C.silver, align: "center", a: ax * clamp((X(y) - bx + 40 * k) / (30 * k)) });
  text(e, "°C above or below the 1951–1980 average", bx, top - 26 * k, { size: 28 * k, color: C.silver, a: ax });

  // frame border glows while the narration talks about it
  const glow = E.window_(t, s4.start - 0.1, s5.start + 0.3, 0.4, 0.6);
  if (glow > 0) { ctx.globalAlpha = glow; ctx.strokeStyle = C.orange; ctx.lineWidth = 5 * k; const x0 = Math.max(bx, X(2015.6)), x1 = Math.min(bx + bw, X(2022.4)), y0 = Math.max(top, Y(1.08)), y1 = Math.min(by1, Y(0.76)); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.globalAlpha = 1; }

  // the record
  ctx.save(); ctx.beginPath(); ctx.rect(bx - 14 * k, top - 14 * k, bw + 28 * k, by1 - top + 28 * k); ctx.clip();
  const drawn = lerp(0, N - 1, ramp(t, 1.0, line(e, "a1").end + 0.4));
  const pts: [number, number][] = [];
  for (let i = 0; i <= Math.floor(drawn); i++) pts.push([X(yrs[i]), Y(an[i])]);
  const fr = drawn - Math.floor(drawn), j = Math.floor(drawn);
  if (fr > 0 && j + 1 < N) pts.push([lerp(X(yrs[j]), X(yrs[j + 1]), fr), lerp(Y(an[j]), Y(an[j + 1]), fr)]);
  ctx.globalCompositeOperation = "lighter"; E.stroke(ctx, pts, C.amber, 16 * k, 0.14 * out); ctx.globalCompositeOperation = "source-over";
  E.stroke(ctx, pts, C.ivory, 4.5 * k, out);
  const near = clamp((40 - xs) / 25);
  if (near > 0) yrs.forEach((y, i) => light(ctx, X(y), Y(an[i]), 11 * k, C.ivory, near * out, 2.6));
  if (drawn < N - 1 || t < s2.start) { const p = pts[pts.length - 1]; if (p) { ctx.globalCompositeOperation = "lighter"; light(ctx, p[0], p[1], 9 * k, C.amber, ramp(t, 1, 1.4) * out, 5); ctx.globalCompositeOperation = "source-over"; } }
  // story two trend
  const r7 = ols(2016, 2022), c1 = line(e, "c1"), tr = ramp(t, c1.end - 1.5, c1.end - 0.4) * (1 - ramp(t, s4.start + 1.4, s4.start + 2.2));
  if (tr > 0) { const q = (y: number) => r7.my + r7.m * (y - r7.mx); E.stroke(ctx, [[X(2016), Y(q(2016))], [X(lerp(2016, 2022, tr)), Y(q(lerp(2016, 2022, tr)))]], C.orange, 8 * k, clamp(tr * 4) * out); }
  // the honest trend
  const r50 = ols(1975, last), e1 = line(e, "e1"), hon = ramp(t, e1.start + 4.6, e1.start + 6.2) * (1 - ramp(t, e2.start - 0.2, e2.start + 0.6));
  if (hon > 0) { const q = (y: number) => r50.my + r50.m * (y - r50.mx), x = lerp(1975, last, clamp(hon * 1.0)); E.stroke(ctx, [[X(1975), Y(q(1975))], [X(x), Y(q(x))]], C.orange, 8 * k, clamp(hon * 5)); }
  // the seven-year uncertainty
  const fan = ramp(t, e2.start + 1.6, e2.start + 2.8) * (1 - ramp(t, s6.start - 0.7, s6.start - 0.1));
  if (fan > 0) {
    const lo = r7.m - T7 * r7.se * fan, hi = r7.m + T7 * r7.se * fan, q = (m: number, y: number) => r7.my + m * (y - r7.mx);
    ctx.globalAlpha = 0.3 * fan; ctx.fillStyle = C.orange; ctx.beginPath();
    ctx.moveTo(X(2016), Y(q(lo, 2016))); ctx.lineTo(X(r7.mx), Y(r7.my)); ctx.lineTo(X(2016), Y(q(hi, 2016))); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(X(2022), Y(q(lo, 2022))); ctx.lineTo(X(r7.mx), Y(r7.my)); ctx.lineTo(X(2022), Y(q(hi, 2022))); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    for (const m of [lo, hi]) E.stroke(ctx, [[X(2016), Y(q(m, 2016))], [X(2022), Y(q(m, 2022))]], C.orange, 5 * k, fan);
  }
  ctx.restore();

  // headline type
  const hy = v ? safe.y + 84 * k : safe.y + 66 * k, hs = (v ? 78 : 78) * k;
  const head = (s: string, a: number, b: number, col = C.ivory) => text(e, s, safe.x, hy, { size: hs, weight: 630, stretch: "expanded", maxW: v ? safe.w : W * 0.8, lead: 1.05, color: col, a: E.window_(t, a, b, 0.5, 0.4) });
  const a2 = line(e, "a2");
  head("One record", a2.start - 0.1, a2.start + 1.1); head("Three stories", a2.start + 1.1, s2.start);
  head("Nothing happened?", s2.start + 1.9, s3.start); head("Going down?", c1.end - 1.6, s4.start + 0.2); head("Same numbers. New frame.", s4.start + 0.3, s5.start + 0.5);
  const f2 = (m: number) => (m >= 0 ? "+" : "−") + Math.abs(m * 10).toFixed(2);
  head(`+${(r50.m * 10).toFixed(1)} °C per decade`, e1.start + 5.2, e2.start); head(`${f2(r7.m - T7 * r7.se)} to ${f2(r7.m + T7 * r7.se)} °C per decade`, e2.start + 1.9, s6.start - 0.2);
  const sub = (s: string, a: number, b: number, dy: number) => text(e, s, safe.x, hy + dy * k, { size: 34 * k, color: C.silver, a: E.window_(t, a, b, 0.5, 0.4) });
  sub(`trend, 1975 to ${last}`, e1.start + 5.2, e2.start, v && measureWrap(e, `+${(r50.m * 10).toFixed(1)} °C per decade`, hs) ? 134 : 52);
  sub("95% range for the 2016 to 2022 trend", e2.start + 1.9, s6.start - 0.2, v ? 134 : 52);
  // three checks
  const f1 = line(e, "f1"), d = f1.end - f1.start, items: [string, number, () => void][] = [
    ["Where does the axis end?", 0.36, () => { for (const y of [top, by1]) E.stroke(ctx, [[bx - 6 * k, y], [bx + 74 * k, y]], C.orange, 7 * k); }],
    ["Which years are missing?", 0.56, () => { for (const x of [bx, bx + bw]) E.stroke(ctx, [[x, by1 + 4 * k], [x, by1 - 80 * k]], C.orange, 7 * k); }],
    ["Where is the data from?", 0.76, () => {}]];
  items.forEach(([s, p, fn], i) => {
    const a = ramp(t, f1.start + d * p, f1.start + d * p + 0.4) * out; if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a; if (a > 0.5) fn(); ctx.restore();
    text(e, s, safe.x, hy - 14 * k + i * (v ? 66 : 62) * k, { size: 50 * k, weight: 600, stretch: "semi-expanded", a });
  });
  text(e, "NASA GISTEMP v4", bx + bw - 24 * k, by1 - 24 * k, { size: 30 * k, weight: 560, color: C.orange, align: "right", a: ramp(t, f1.start + d * 0.8, f1.start + d * 0.8 + 0.4) * out });
}
function measureWrap(e: Env, s: string, size: number) { return E.measure(e, s, size, 630, "expanded") > e.safe.w; }
export const sources = "Data: NASA GISS, GISTEMP v4, retrieved 29 December 2026. Earth image: NASA (PIA18033).";
