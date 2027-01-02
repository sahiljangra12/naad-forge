import * as E from "../engine";
import type { Env } from "../engine";
import sim from "../../../data/derived/ci-simulation.json";
const { C, ramp, lerp, light, text, line, scene, clamp, ease } = E;

const iv = sim.intervals as number[][], hit = iv.map(([, lo, hi]) => lo <= sim.mu && sim.mu <= hi);
const missSet = new Set(sim.long_run.misses as number[]);
const rnd = E.rng(95), jit = (sim.first_sample as number[]).map(() => [rnd(), rnd()]);

/** A string between x0 and x1 that rings in its first two modes, then settles. */
function string(e: Env, x0: number, x1: number, y: number, w: number, col: string, a: number, since: number, amp: number) {
  const k = E.u(e), q = since > 0 ? Math.exp(-since * 2.6) : 0, n = q > 0.01 ? 48 : 1, pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const p = i / n;
    pts.push([lerp(x0, x1, p), y + amp * k * q * (Math.sin(Math.PI * p) * Math.cos(since * 38) + 0.4 * Math.sin(2 * Math.PI * p) * Math.cos(since * 76))]);
  }
  E.stroke(e.ctx, pts, col, w, a);
}
const plucks = (e: Env) => { const l = line(e, "a1"); return Array.from({ length: 6 }, (_, i) => l.start + 1.6 + i * 0.52); };
/** When each of the hundred intervals appears. The first few are slow enough to follow. */
export const arrivals = (e: Pick<Env, "timing">) => {
  const s = e.timing.scenes.find((x) => x.id === "hundred")!, l = e.timing.lines.find((x) => x.id === "c2")!;
  const a = s.start + 0.5, b = l.start + 2.6;
  return iv.map((_, i) => a + (b - a) * Math.pow(i / 99, 0.62));
};

export function draw(e: Env) {
  const { ctx, W, H, t, vertical: v, safe } = e, k = E.u(e);
  ctx.fillStyle = C.black; ctx.fillRect(0, 0, W, H);
  E.haze(ctx, W / 2, H * 0.46, Math.max(W, H) * 0.62, "#5a2a12", 0.34);
  const S = { q: scene(e, "quiz"), tr: scene(e, "truth"), h: scene(e, "hundred"), l: scene(e, "long-run"), k: scene(e, "takeaway") };
  const cx = v ? safe.x + safe.w / 2 : W * 0.6;

  // 1. six strings
  if (t < S.q.end + 0.7) {
    const out = 1 - ramp(t, S.q.end - 0.4, S.q.end + 0.5), a2 = line(e, "a2"), ps = plucks(e);
    const top = v ? H * 0.31 : H * 0.36, dy = (v ? 118 : 86) * k, fs = a2.start + 0.35, acc = a2.start + 2.4;
    text(e, "120 researchers. Six statements.", safe.x, v ? safe.y + 70 * k : safe.y + 60 * k, { size: (v ? 74 : 72) * k, weight: 620, stretch: "expanded", maxW: v ? safe.w : W * 0.8, lead: 1.06, a: ramp(t, 0.4, 1.1) * out });
    for (let i = 0; i < 6; i++) {
      const y = top + i * dy, a = ramp(t, ps[i] - 0.25, ps[i] + 0.15) * out, f = ramp(t, fs + i * 0.07, fs + 0.3 + i * 0.07);
      const x0 = safe.x + 62 * k, x1 = safe.x + safe.w - (v ? 150 : 220) * k;
      const on = i < 3 ? ramp(t, acc + i * 0.28, acc + 0.3 + i * 0.28) : i === 3 ? ramp(t, acc + 0.84, acc + 1.2) * (0.45 + 0.25 * Math.sin(t * 9)) : 0;
      text(e, String(i + 1), safe.x, y + 13 * k, { size: 38 * k, font: "Spline", color: C.silver, a });
      ctx.globalCompositeOperation = "lighter"; string(e, x0, x1, y, 16 * k, C.orange, 0.22 * on * a, t - ps[i], 26); ctx.globalCompositeOperation = "source-over";
      string(e, x0, x1, y, 4 * k, C.ivory, a * (1 - on * 0.999) * 0.85, t - ps[i], 26); string(e, x0, x1, y, 5 * k, C.orange, a * on, t - ps[i], 26);
      text(e, "false", x1 + 32 * k, y + 13 * k, { size: 38 * k, color: C.silver, weight: 540, a: a * f });
    }
    const r = ramp(t, acc + 0.9, acc + 1.5) * out;
    text(e, "On average, more than three were endorsed", safe.x, top + 5 * dy + (v ? 118 : 96) * k, { size: 38 * k, color: C.orange, weight: 560, a: r, maxW: safe.w });
  }

  // the beam of truth
  const b1 = line(e, "b1"), b2 = line(e, "b2");
  const beamY0 = v ? H * 0.2 : H * 0.17, beamY1 = v ? H * 0.735 : H * 0.85;
  const lEnd = S.l.start, zoom = 1 - ramp(t, S.h.start - 0.3, S.h.start + 1.2);
  // one axis throughout: wide enough for 50 raw measurements, then the camera moves in on their average
  const push = ramp(t, b2.start + 1.7, b2.start + 3.1);
  const scaleX = lerp(v ? 58 : 82, lerp(v ? 13.5 : 24, v ? 74 : 96, push), zoom) * k, X = (m: number) => cx + (m - sim.mu) * scaleX;
  const beam = ramp(t, b1.start + 1.7, b1.start + 3.2) * (1 - ramp(t, lEnd - 0.4, lEnd + 0.3));
  if (beam > 0) {
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createLinearGradient(cx - 90 * k, 0, cx + 90 * k, 0); g.addColorStop(0, "#FF9D4200"); g.addColorStop(0.5, "#FF9D4255"); g.addColorStop(1, "#FF9D4200");
    ctx.globalAlpha = beam; ctx.fillStyle = g; ctx.fillRect(cx - 90 * k, beamY0, 180 * k, (beamY1 - beamY0) * beam); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = beam; ctx.fillStyle = C.amber; ctx.fillRect(cx - 1.5 * k, beamY0, 3 * k, (beamY1 - beamY0) * beam); ctx.globalAlpha = 1;
    text(e, "the true value", cx, beamY0 - 18 * k, { size: 34 * k, color: C.amber, weight: 560, align: "center", a: beam });
  }
  // 2. one sample becomes one interval; 3. a hundred of them
  const at = arrivals(e), stackTop = beamY0 + 24 * k, stackH = beamY1 - beamY0 - 40 * k;
  if (t > b2.start - 0.4 && t < lEnd + 0.6) {
    const out = 1 - ramp(t, lEnd - 0.4, lEnd + 0.4), midY = H * (v ? 0.47 : 0.52);
    const fall = b2.start, form = b2.start + 1.4, open = form + 0.3, ring = open + 0.55;
    for (let i = 99; i >= 0; i--) {
      const [m, lo, hi] = iv[i], first = i === 0;
      const st = first ? open : at[i]; if (t < st - 0.02 && !first) continue;
      const y = first ? lerp(midY, stackTop, 1 - zoom) : stackTop + (i / 99) * stackH;
      const op = ease((t - st) / (first ? 0.6 : 0.3)), since = t - (first ? ring : st + 0.12);
      const fresh = Math.exp(-Math.max(0, since) * (first ? 0.7 : 1.6));
      const w = lerp(3.4, 8, first ? zoom : fresh * 0.4) * k, col = hit[i] ? C.ivory : C.orange;
      const x0 = X(lerp(m, lo, op)), x1 = X(lerp(m, hi, op));
      if (!hit[i]) { ctx.globalCompositeOperation = "lighter"; string(e, x0, x1, y, 18 * k, C.orange, 0.35 * out, since, 12); ctx.globalCompositeOperation = "source-over"; }
      string(e, x0, x1, y, hit[i] ? w : 6 * k, col, out * (hit[i] ? (first ? op : 0.5 + 0.5 * fresh) : 1), hit[i] ? since : 0, first ? 34 : 9);
      if (first && zoom > 0.02) light(ctx, X(m), y, 9 * k * op, C.ivory, out * zoom, 3);
    }
    // the fifty measurements behind the first interval
    const gone = 1 - ramp(t, S.h.start - 0.6, S.h.start);
    if (gone > 0) (sim.first_sample as number[]).forEach((s, i) => {
      const p = clamp((t - fall - jit[i][0] * 0.8) / 0.7); if (p <= 0) return;
      const sx = X(s), ty = midY - (54 + jit[i][1] * 190) * k, y = lerp(ty - 420 * k, ty, E.easeOut(p));
      const c = ramp(t, form, form + 0.7);
      light(ctx, sx, y, 6.5 * k, C.ivory, p * gone * (1 - 0.6 * c), 3);
    });
    text(e, "50 measurements", safe.x, midY - 290 * k, { size: 30 * k, color: C.silver, a: ramp(t, fall + 0.6, fall + 1.1) * gone });
    text(e, "interval around their average", v ? cx : X(iv[0][0]), midY + 96 * k, { size: 34 * k, color: C.ivory, align: "center", a: ramp(t, open + 0.4, open + 0.9) * gone });
    // counts
    const c2 = line(e, "c2"), na = ramp(t, c2.start + 2.4, c2.start + 3) * out;
    if (na > 0) {
      const by = v ? H * 0.735 + 88 * k : H * 0.5, bx = v ? safe.x : safe.x;
      if (!v) { text(e, "99", bx, by, { size: 190 * k, weight: 640, stretch: "expanded", a: na }); text(e, "of 100 caught it", bx, by + 60 * k, { size: 38 * k, color: C.silver, a: na }); }
      else text(e, "99 of 100", cx, by - 2 * k, { size: 104 * k, weight: 640, stretch: "expanded", align: "center", a: na });
text(e, "1 missed", v ? cx : bx, by + (v ? 54 : 122) * k, { size: 40 * k, color: C.orange, weight: 600, align: v ? "center" : "left", a: na });
    }
  }
  // 4. ten thousand studies
  if (t > S.l.start - 0.3 && t < S.k.start + 0.8) {
    const out = 1 - ramp(t, S.k.start - 0.3, S.k.start + 0.6), cols = v ? 100 : 160, rows = Math.ceil(10000 / cols);
    const gx = safe.x, gw = safe.w, step = gw / cols, gh = rows * step, gy = v ? H * 0.24 : H * 0.24, d1 = line(e, "d1");
    const n = 10000 * ease((t - S.l.start) / (d1.start + 1.9 - S.l.start)), r = step * 0.27, sep = ramp(t, d1.start + 3.4, d1.start + 4.6);
    ctx.fillStyle = C.ivory; ctx.globalAlpha = out * lerp(0.8, 0.42, sep);
    ctx.beginPath();
    for (let i = 0; i < n; i++) if (!missSet.has(i)) { const x = gx + ((i % cols) + 0.5) * step, y = gy + (Math.floor(i / cols) + 0.5) * step; ctx.rect(x - r, y - r, r * 2, r * 2); }
    ctx.fill(); ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "lighter";
    missSet.forEach((i) => { if (i < n) light(ctx, gx + ((i % cols) + 0.5) * step, gy + (Math.floor(i / cols) + 0.5) * step, r * lerp(1.2, 1.7, sep), C.orange, out, 3); });
    ctx.globalCompositeOperation = "source-over";
    const y0 = v ? gy + gh + 26 * k : gy - 40 * k, a = ramp(t, d1.start + 1.8, d1.start + 2.4) * out;
    if (v) { text(e, "9,495 of 10,000", safe.x, gy - 44 * k, { size: 82 * k, weight: 640, stretch: "expanded", a }); }
    else text(e, "9,495 of 10,000", safe.x, y0, { size: 84 * k, weight: 640, stretch: "expanded", a });
    text(e, "505 missed", safe.x + (v ? 0 : safe.w), v ? y0 + 20 * k : y0, { size: 38 * k, color: C.orange, weight: 560, align: v ? "left" : "right", a: a * sep });
  }
  // 5. two intervals that look the same until the truth is shown
  if (t > S.k.start) {
    const out = 1 - ramp(t, e.timing.body - 0.6, e.timing.body), a = ramp(t, S.k.start + 0.3, S.k.start + 1.2) * out, e2 = line(e, "e2");
    const two = ramp(t, e2.start + 0.4, e2.start + 1.2), rev = ramp(t, e2.start + 3.2, e2.start + 4.2) * out, y1 = H * (v ? 0.4 : 0.44), y2 = H * (v ? 0.54 : 0.64), half = (v ? 215 : 340) * k;
    const bx = cx + (v ? 70 : 90) * k, ya = lerp((y1 + y2) / 2, y1, two);
    string(e, cx - half, cx + half, ya, 8 * k, C.ivory, a, t - S.k.start - 0.6, 30);
    light(ctx, cx, ya, 11 * k, C.ivory, a, 3);
    const x2 = cx - (v ? 170 : 300) * k * rev;
    string(e, x2 - half, x2 + half, y2, 8 * k, rev > 0.5 ? C.orange : C.ivory, a * two, t - e2.start - 0.6, 30);
    light(ctx, x2, y2, 11 * k, rev > 0.5 ? C.orange : C.ivory, a * two, 3);
    if (rev > 0) { ctx.globalAlpha = rev * 0.95; ctx.fillStyle = C.amber; ctx.fillRect(bx - 1.5 * k, y1 - 110 * k, 3 * k, (y2 - y1 + 220 * k)); ctx.globalAlpha = 1; text(e, "the true value", bx, y1 - 134 * k, { size: 32 * k, align: "center", color: C.amber, weight: 560, a: rev }); }
    text(e, "hit", cx - half, ya - 34 * k, { size: 38 * k, color: C.ivory, weight: 560, a: rev }); text(e, "miss", x2 - half, y2 - 34 * k, { size: 38 * k, color: C.orange, weight: 560, a: rev });
    text(e, "One study. Which kind is it?", safe.x, v ? safe.y + 70 * k : safe.y + 60 * k, { size: (v ? 76 : 76) * k, weight: 620, stretch: "expanded", maxW: safe.w, lead: 1.06, a: ramp(t, e2.start, e2.start + 0.7) * (1 - 0) * out });
    text(e, "The method is what works 95 times in 100", safe.x, v ? safe.y + 70 * k : safe.y + 60 * k, { size: (v ? 66 : 60) * k, weight: 620, stretch: "expanded", maxW: safe.w, lead: 1.08, a: E.window_(t, S.k.start + 0.5, e2.start, 0.6, 0.4) });
  }
}
export const sources = "Study: Hoekstra, Morey, Rouder and Wagenmakers (2014), Psychonomic Bulletin & Review. Simulation: NaadForge, normal data, n = 50.";
