import * as E from "../engine";
import type { Env } from "../engine";
import data from "../../../data/derived/faithful.json";
const { C, ramp, lerp, light, haze, text, line, scene, clamp, ease } = E;

const N = data.waiting.length;
const rnd = E.rng(71);
const mean = data.waiting.reduce((a, b) => a + b, 0) / N;
const seen: Record<number, number> = {};
const grain = data.waiting.map((w, i) => {
  const k = (seen[w] = (seen[w] ?? 0) + 1) - 1;
  return { w, e: data.eruptions[i], k, r1: rnd(), r2: rnd(), r3: rnd(), long: data.eruptions[i] >= 3 };
});
const steam = Array.from({ length: 1500 }, () => ({ o: rnd(), vx: rnd() - 0.5, vy: rnd(), s: rnd(), c: rnd() }));
const stars = Array.from({ length: 260 }, () => ({ x: rnd(), y: rnd(), s: rnd() }));
const trees = Array.from({ length: 90 }, (_, i) => ({ x: (i + rnd() * 0.9) / 90, h: rnd(), w: rnd() }));

function geyser(e: Env, a: number, power: number, plume: number) {
  const { ctx, W, H, t, vertical } = e, k = E.u(e);
  if (a <= 0.003) return;
  const gx = W * (vertical ? 0.5 : 0.62), gy = H * (vertical ? 0.69 : 0.83), top = H * (vertical ? 0.5 : 0.62);
  for (const s of plume > 0.01 ? stars : []) { ctx.globalAlpha = a * (0.15 + 0.6 * s.s * s.s); ctx.fillStyle = C.ivory; const r = (0.7 + s.s * 1.1) * k; ctx.fillRect(s.x * W, s.y * gy * 0.96, r, r); }
  ctx.globalCompositeOperation = "lighter";
  haze(ctx, gx, gy, 760 * k, C.orange, 0.2 * a * power);
  haze(ctx, gx, gy - top * 0.45, 520 * k, C.amber, 0.1 * a * power);
  ctx.globalCompositeOperation = "source-over";
  // tree line, lit from behind by the plume
  ctx.globalAlpha = a; ctx.fillStyle = "#0d0b0a";
  ctx.beginPath(); ctx.moveTo(0, H);
  for (const b of trees) {
    const x = b.x * W, h = (40 + b.h * 95) * k * (1 - 0.75 * Math.exp(-Math.pow((x - gx) / (250 * k), 2))), w = (11 + b.w * 9) * k, y0 = gy + 10 * k;
    ctx.lineTo(x - w, y0);
    for (let j = 1; j <= 4; j++) { ctx.lineTo(x - w * (1 - j / 5) * 0.55, y0 - (h * j) / 5); ctx.lineTo(x - w * (1 - j / 5) * 0.95, y0 - (h * (j - 0.12)) / 5); }
    ctx.lineTo(x, y0 - h); ctx.lineTo(x + w, y0);
  }
  ctx.lineTo(W, H); ctx.fill();
  const g = ctx.createLinearGradient(0, gy, 0, H); g.addColorStop(0, "#1d130d"); g.addColorStop(0.35, "#0c0a09"); g.addColorStop(1, C.black);
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, gy + 14 * k);
  for (let i = 0; i <= 60; i++) { const x = (i / 60) * W; ctx.lineTo(x, gy + 14 * k - 30 * k * Math.exp(-Math.pow((x - gx) / (150 * k), 2))); }
  ctx.lineTo(W, H); ctx.fill(); ctx.globalAlpha = 1;
  // steam and water: closed-form ballistics, so any frame can be drawn on its own
  if (plume <= 0.01) return; // once the chart is up, nothing on screen may look like a data point except data
  ctx.globalCompositeOperation = "lighter"; a *= plume;
  for (const s of steam) {
    const life = 2.1 + s.s * 1.5, age = ((t + 9 + s.o * life) % life), p = age / life;
    const v = (1.05 + s.vy * 0.75) * top * 1.02 * power, gacc = top * 0.98;
    const y = gy - 22 * k - (v * age - 0.5 * gacc * age * age), x = gx + s.vx * 105 * k * age + 26 * k * age * age;
    if (y > gy) continue;
    const f = Math.sin(Math.PI * p);
    if (s.c < 0.32) haze(ctx, x + s.vx * 70 * k * p, y, (26 + 96 * p) * k, C.ivory, 0.055 * f * a * power);
    else { ctx.globalAlpha = a * f * (0.35 + 0.5 * s.s); ctx.fillStyle = s.c > 0.82 ? C.amber : C.ivory; const r = (1.1 + s.s * 1.7) * k; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  return;
}

export function draw(e: Env) {
  const { ctx, W, H, t, vertical: v, safe } = e, k = E.u(e);
  ctx.fillStyle = C.black; ctx.fillRect(0, 0, W, H);
  const s2 = scene(e, "grains"), s4 = scene(e, "rhythm"), s5 = scene(e, "takeaway");
  const calm = ramp(t, s2.start - 0.2, s2.start + 2.4), rest = 1 - ramp(t, e.timing.body - 0.7, e.timing.body);
  geyser(e, lerp(1, 0.8, calm) * rest, (0.35 + 0.65 * ramp(t, 0.1, 2.6)) * lerp(1, 0.6, calm), 1 - ramp(t, s2.start - 0.2, s2.start + 1.6));

  // opening type
  const a2 = line(e, "a2");
  const tx = safe.x, ty = v ? safe.y + 100 * k : H * 0.32, colW = v ? safe.w : W * 0.4;
  text(e, "How long will you wait?", tx, ty, { size: (v ? 92 : 88) * k, weight: 620, stretch: "expanded", maxW: colW, lead: 1.04, a: E.window_(t, 0.35, a2.start + 0.2, 0.6, 0.4) });
  const na = E.window_(t, a2.end - 2.2, s2.start + 0.7, 0.5, 0.6);
  text(e, "71 min", tx - 6 * k, ty + (v ? 60 : 70) * k, { size: (v ? 210 : 200) * k, weight: 640, stretch: "expanded", a: na });
  text(e, "average wait, 272 eruptions", tx, ty + (v ? 122 : 134) * k, { size: 38 * k, color: C.silver, a: na });

  // geometry of the dot plot and the scatter plot
  const px = safe.x, pw = safe.w, base = v ? H * 0.655 : H * 0.8, xMin = 41, xMax = 98;
  const X = (m: number) => px + ((m - xMin) / (xMax - xMin)) * pw;
  const gap = (v ? 40 : 38) * k, r = (v ? 6.2 : 8.4) * k;
  const sx = (er: number) => px + 60 * k + ((er - 1.4) / 3.9) * (pw - 90 * k), sTop = v ? H * 0.27 : H * 0.2;
  const sy = (w: number) => lerp(base, sTop, (w - 40) / 60);
  const toScatter = ramp(t, s4.start - 0.1, s4.start + 2.2) * (1 - ramp(t, s5.start, s5.start + 2));
  const axis = ramp(t, s2.start + 0.6, s2.start + 1.8) * (1 - toScatter) * (1 - ramp(t, e.timing.body - 0.8, e.timing.body));

  const c1 = line(e, "c1"), c2 = line(e, "c2"), c3 = line(e, "c3");
  const hiShort = E.window_(t, c1.start + 1.1, c1.start + 2.9, 0.5, 0.5), hiLong = ramp(t, c1.start + 2.9, c1.start + 3.5) * (1 - ramp(t, c1.end + 0.3, c1.end + 0.9));
  const band = ramp(t, c3.start + 0.3, c3.start + 1.3) * (1 - ramp(t, s4.start - 0.5, s4.start + 0.3));
  const avgA = ramp(t, c2.start, c2.start + 0.8) * (1 - toScatter) * (1 - ramp(t, s5.start + 2.4, s5.start + 4.2));

  // axis
  if (axis > 0) {
    ctx.globalAlpha = axis * 0.6; ctx.fillStyle = C.silver; ctx.fillRect(px, base + 22 * k, pw, 1.5 * k); ctx.globalAlpha = 1;
    for (let m = 50; m <= 90; m += 10) text(e, String(m), X(m), base + 66 * k, { size: 30 * k, color: C.silver, align: "center", a: axis, font: "Spline" });
    text(e, "minutes until the next eruption", px + pw / 2, base + 112 * k, { size: 28 * k, color: C.silver, align: "center", a: axis });
  }
  // the 69-73 band and the average
  if (band > 0) { ctx.globalAlpha = 0.16 * band; ctx.fillStyle = C.orange; ctx.fillRect(X(68.5), base - 640 * k, X(73.5) - X(68.5), 660 * k); ctx.globalAlpha = 1; }
  if (avgA > 0) {
    ctx.globalAlpha = avgA; ctx.fillStyle = C.orange; const h = 655 * k * ease((t - c2.start) / 1); ctx.fillRect(X(mean) - 1.5 * k, base + 22 * k - h, 3 * k, h); ctx.globalAlpha = 1;
    text(e, "average", X(mean), base - 690 * k, { size: 30 * k, color: C.orange, align: "center", weight: 560, a: avgA });
    text(e, "71", X(mean), base - 648 * k, { size: 40 * k, color: C.orange, align: "center", weight: 640, a: avgA });
  }
  // grains
  const gx = W * (v ? 0.5 : 0.62), gy = H * (v ? 0.69 : 0.83);
  const order = grain.length;
  ctx.globalCompositeOperation = "lighter";
  grain.forEach((g, i) => {
    const land = s2.start - 0.5 + (i / order) * (line(e, "b2").end - s2.start - 1.2) + 1.0, fly = 1.7;
    const p = clamp((t - (land - fly)) / fly);
    const stackY = base - 4 * k - g.k * gap;
    const inBand = g.w >= 69 && g.w <= 73;
    let x: number, y: number, a = 1;
    if (p < 1) {
      if (p <= 0) return;
      const q = p, apex = H * (v ? 0.2 + 0.16 * g.r1 : 0.08 + 0.16 * g.r1), mx = gx + (g.r2 - 0.5) * 420 * k;
      x = (1 - q) * (1 - q) * gx + 2 * q * (1 - q) * mx + q * q * X(g.w);
      y = (1 - q) * (1 - q) * gy + 2 * q * (1 - q) * (2 * apex - (gy + stackY) / 2) + q * q * stackY;
      a = clamp(p * 5);
    } else { x = X(g.w); y = stackY; }
    const m = ease(clamp(toScatter * 1.5 - g.r3 * 0.5));
    x = lerp(x, sx(g.e), m); y = lerp(y, sy(g.w), m);
    let dim = 1;
    dim *= 1 - 0.72 * hiShort * (g.w > 66 ? 1 : 0); dim *= 1 - 0.72 * hiLong * (g.w <= 66 ? 1 : 0); dim *= 1 - 0.78 * band * (inBand ? 0 : 1);
    const settle = Math.exp(-Math.max(0, t - land) * 3.2) * (p >= 1 ? 1 : 0);
    const col = inBand && band > 0.5 ? C.orange : m > 0.5 ? (g.long ? C.ivory : C.amber) : p < 1 ? C.amber : settle > 0.3 ? C.amber : C.ivory;
    const fin = 1 - ramp(t, e.timing.body - 0.7, e.timing.body);
    light(ctx, x, y, r * (1 + settle * 0.7), col, a * dim * fin * (m > 0.5 ? 0.85 : 1), 3.2);
  });
  ctx.globalCompositeOperation = "source-over";
  // group labels on the hills
  const lab = (m: number, s: string, yy: number, a: number) => text(e, s, X(m), base - yy * k, { size: (v ? 88 : 80) * k, weight: 640, stretch: "expanded", align: "center", a });
  const hillA = 1 - ramp(t, c3.start, c3.start + 0.6);
  lab(54, "54", v ? 470 : 390, ramp(t, c1.start + 1.2, c1.start + 1.8) * hillA); lab(80, "80", v ? 640 : 610, ramp(t, c1.start + 3, c1.start + 3.6) * hillA);
  const bx = v ? safe.x : safe.x;
  text(e, "19 of 272", bx, (v ? safe.y + 90 : safe.y + 80) * 1, { size: (v ? 120 : 96) * k, weight: 640, stretch: "expanded", a: band * ramp(t, c3.start + 0.5, c3.start + 1.1) });
  text(e, "waits between 69 and 73 minutes", bx, (v ? safe.y + 90 : safe.y + 80) + 58 * k, { size: 36 * k, color: C.silver, a: band * ramp(t, c3.start + 0.5, c3.start + 1.1) });
  // scatter furniture
  const sa = ramp(t, s4.start + 1.4, s4.start + 2.2) * (1 - ramp(t, s5.start - 0.1, s5.start + 0.5));
  if (sa > 0) {
    ctx.globalAlpha = sa * 0.6; ctx.fillStyle = C.silver; ctx.fillRect(px + 46 * k, sTop - 10 * k, 1.5 * k, base - sTop + 32 * k); ctx.fillRect(px + 46 * k, base + 22 * k, pw - 46 * k, 1.5 * k); ctx.globalAlpha = 1;
    for (const m of [2, 3, 4, 5]) text(e, String(m), sx(m), base + 66 * k, { size: 30 * k, color: C.silver, align: "center", font: "Spline", a: sa });
    for (const m of [50, 60, 70, 80, 90]) text(e, String(m), px + 32 * k, sy(m) + 10 * k, { size: 28 * k, color: C.silver, align: "right", font: "Spline", a: sa });
    text(e, "minutes this eruption lasted", px + pw / 2, base + 112 * k, { size: 28 * k, color: C.silver, align: "center", a: sa });
    text(e, "minutes until the next one", px + 66 * k, sTop + 4 * k, { size: 28 * k, color: C.silver, a: sa });
    const d2 = line(e, "d2"), g1 = sa * ramp(t, d2.start + 0.7, d2.start + 1.3), g2 = sa * ramp(t, d2.end - 1.4, d2.end - 0.8);
    const avg = (x0: number, x1: number, w: number, s: string, c: string, a: number, right: boolean) => {
      ctx.globalAlpha = a; ctx.fillStyle = c; ctx.fillRect(sx(x0), sy(w) - 1.5 * k, sx(x1) - sx(x0), 3 * k); ctx.globalAlpha = 1;
      text(e, s, sx(right ? x1 : x0) + (right ? 18 : -18) * k, sy(w) + 32 * k, { size: 92 * k, weight: 640, stretch: "expanded", align: right ? "left" : "right", color: c, a });
    };
    avg(1.5, 3.5, 54.49, "54", C.amber, g1, true); avg(2.75, 5.2, 79.99, "80", C.ivory, g2, false);
  }
  // closing thought
  const e2 = line(e, "e2");
  text(e, "Averaging what?", safe.x, v ? safe.y + 110 * k : safe.y + 80 * k, { size: (v ? 98 : 92) * k, weight: 620, stretch: "expanded", maxW: safe.w, a: ramp(t, e2.start + 1, e2.start + 1.8) * (1 - ramp(t, e.timing.body - 0.6, e.timing.body)) });
}
/** The geyser alone, for the homepage background. No type, no data. */
export const plate = { draw: (e: Env) => { e.ctx.fillStyle = C.black; e.ctx.fillRect(0, 0, e.W, e.H); geyser(e, 1, 1, 1); }, sources: "" };
export const sources = "Data: Old Faithful record, 272 eruptions, R dataset 'faithful' (Härdle 1991; Azzalini and Bowman 1990)";
