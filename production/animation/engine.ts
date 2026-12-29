/** Shared drawing kit. Every film is a pure function of time, size and data. */
export type Timing = {
  duration: number; body: number;
  scenes: { id: string; start: number; end: number }[];
  lines: { id: string; scene: string; start: number; end: number }[];
};
export type Env = {
  ctx: CanvasRenderingContext2D; W: number; H: number; t: number; timing: Timing;
  vertical: boolean; safe: { x: number; y: number; w: number; h: number }; images: Record<string, CanvasImageSource>;
};
export const C = { black: "#080808", carbon: "#131313", graphite: "#242424", orange: "#FF5A1F", amber: "#FF9D42", ivory: "#F4F1EA", silver: "#A3A3A3" };
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const ease = (p: number) => { p = clamp(p); return p * p * p * (p * (p * 6 - 15) + 10); };
export const easeOut = (p: number) => 1 - Math.pow(1 - clamp(p), 3);
/** 0 before a, 1 after b, eased between. */
export const ramp = (t: number, a: number, b: number) => ease((t - a) / (b - a));
/** Rises over [a, a+i], falls over [b-o, b]. */
export const window_ = (t: number, a: number, b: number, i = 0.5, o = 0.5) => Math.min(ramp(t, a, a + i), 1 - ramp(t, b - o, b));

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Vertical frames keep clear of the header, caption and button areas of phone feeds. */
export function safeArea(W: number, H: number) {
  const r = W / H;
  if (r < 0.7) return { x: W * 0.085, y: H * 0.15, w: W * 0.79, h: H * 0.6 };
  if (r < 1.1) return { x: W * 0.08, y: H * 0.08, w: W * 0.84, h: H * 0.8 };
  return { x: W * 0.08, y: H * 0.1, w: W * 0.84, h: H * 0.76 };
}
export const line = (e: Env, id: string) => { const l = e.timing.lines.find((x) => x.id === id); if (!l) throw new Error(`No line ${id}`); return l; };
export const scene = (e: Env, id: string) => { const s = e.timing.scenes.find((x) => x.id === id); if (!s) throw new Error(`No scene ${id}`); return s; };

const sprites = new Map<string, HTMLCanvasElement>();
function sprite(color: string, core: number) {
  const key = color + core;
  let c = sprites.get(key);
  if (!c) {
    c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, core > 0 ? "#fff" : color);
    if (core > 0) g.addColorStop(core, color);
    g.addColorStop(core > 0 ? core + 0.12 : 0.3, color + "55");
    g.addColorStop(1, color + "00");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    sprites.set(key, c);
  }
  return c;
}
/** A point of light with a sharp core. r is the visible core radius. */
export function light(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a = 1, glow = 4) {
  if (a <= 0.003) return;
  ctx.globalAlpha = a * 0.55;
  const R = r * glow;
  ctx.drawImage(sprite(color, 0), x - R, y - R, R * 2, R * 2);
  ctx.globalAlpha = a;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
}
export function haze(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number) {
  if (a <= 0.002) return;
  ctx.globalAlpha = a; ctx.drawImage(sprite(color, 0), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1;
}

export function text(e: Env, s: string, x: number, y: number, o: {
  size: number; color?: string; a?: number; align?: CanvasTextAlign; weight?: number; stretch?: "normal" | "expanded" | "semi-expanded";
  font?: "Archivo" | "Newsreader" | "Spline"; maxW?: number; lead?: number; base?: CanvasTextBaseline;
}) {
  const { ctx } = e;
  if ((o.a ?? 1) <= 0.003) return 0;
  ctx.save();
  ctx.globalAlpha = o.a ?? 1;
  ctx.fillStyle = o.color ?? C.ivory;
  ctx.textAlign = o.align ?? "left"; ctx.textBaseline = o.base ?? "alphabetic";
  ctx.font = `${o.weight ?? 500} ${o.size}px ${o.font ?? "Archivo"}, sans-serif`;
  (ctx as any).fontStretch = o.stretch ?? "normal";
  const lines: string[] = [];
  if (o.maxW) {
    let cur = "";
    for (const w of s.split(" ")) {
      const n = cur ? cur + " " + w : w;
      if (ctx.measureText(n).width > o.maxW && cur) { lines.push(cur); cur = w; } else cur = n;
    }
    lines.push(cur);
  } else lines.push(s);
  const lh = o.size * (o.lead ?? 1.12);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  ctx.restore();
  return lines.length * lh;
}
export function measure(e: Env, s: string, size: number, weight = 500, stretch = "normal") {
  e.ctx.save(); e.ctx.font = `${weight} ${size}px Archivo, sans-serif`; (e.ctx as any).fontStretch = stretch;
  const w = e.ctx.measureText(s).width; e.ctx.restore(); return w;
}
export function stroke(ctx: CanvasRenderingContext2D, pts: [number, number][], color: string, w: number, a = 1) {
  if (a <= 0.003 || pts.length < 2) return;
  ctx.globalAlpha = a; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineJoin = ctx.lineCap = "round";
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.globalAlpha = 1;
}
/** Unit scale: 1 on a 1080 px short side. */
export const u = (e: Env) => Math.min(e.W, e.H) / 1080;

const STRANDS: [number, string, number, number][] = [[0.16, C.orange, 0.45, 1.25], [0.44, C.orange, 0.72, 1.25], [0.72, C.orange, 1, 1.25], [1, C.ivory, 1, 7]];
/** The NaadForge symbol. The harmonics vibrate as standing waves; the main strand draws itself. */
export function symbol(e: Env, cx: number, cy: number, size: number, draw = 1, ring = 0, time = 0, a = 1) {
  const n = 160, T = 3 * Math.PI, lo = 1, hi = T - 1;
  STRANDS.forEach(([amp, col, op, w], k) => {
    const main = k === 3;
    const v = main ? 1 : Math.cos(time * (5 + k * 3)) * ring + (1 - ring);
    const A = amp * v, p = main ? ease(draw) : ease(draw * 1.4 - 0.1 * k);
    const pts: [number, number][] = [];
    for (let i = 0; i <= n * p; i++) {
      const th = (i / n) * T;
      pts.push([cx + ((th + A * Math.cos(th) - lo) / (hi - lo) - 0.5) * size, cy + A * Math.cos(th) * 0.5 * size]);
    }
    stroke(e.ctx, pts, col, (size * w) / 100, op * a);
  });
}
/** End card shared by every production. */
export function endCard(e: Env, sources: string) {
  const { t, timing, W, H } = e, k = u(e), a0 = timing.body, p = t - a0;
  if (p < -0.5) return;
  const v = e.vertical, a = ramp(t, a0 - 0.5, a0 + 0.1);
  e.ctx.globalAlpha = a; e.ctx.fillStyle = C.black; e.ctx.fillRect(0, 0, W, H); e.ctx.globalAlpha = 1;
  const cy = v ? H * 0.38 : H * 0.36, s = 230 * k;
  symbol(e, W / 2, cy, s, p / 1.0, Math.exp(-Math.max(0, p - 0.5) * 1.5), p, a);
  text(e, "NaadForge", W / 2, cy + s * 0.5 + 118 * k, { size: 84 * k, weight: 640, stretch: "expanded", align: "center", a: ramp(p, 0.5, 1.1) });
  text(e, "Every claim, sourced on the film's page", W / 2, cy + s * 0.5 + 196 * k, { size: 33 * k, align: "center", color: C.ivory, a: ramp(p, 0.9, 1.5) });
  text(e, "sahiljangra12.github.io/naad-forge", W / 2, cy + s * 0.5 + 246 * k, { size: 29 * k, align: "center", color: C.amber, a: ramp(p, 1.0, 1.6) });
  text(e, sources, W / 2, cy + s * 0.5 + 326 * k, { size: 24 * k, align: "center", color: C.silver, a: ramp(p, 1.2, 1.8), maxW: W * 0.76, lead: 1.35 });
}
/** Small persistent label: simulation or illustration, limits, watermark. */
export function furniture(e: Env, film: any) {
  const { t, safe, timing } = e, k = u(e);
  if (!film.scenes.length) return;
  const s = timing.scenes.findIndex((x) => t >= x.start && t < x.end);
  const out = 1 - ramp(t, timing.body - 0.6, timing.body - 0.1);
  if (s >= 0) {
    const d = film.scenes[s], sc = timing.scenes[s], a = window_(t, sc.start + 0.2, sc.end, 0.4, 0.3);
    const y = e.vertical ? safe.y - 18 * k : safe.y - 34 * k;
    if (d.label) text(e, d.label, safe.x, y, { size: 27 * k, color: C.amber, weight: 560, a });
    if (d.onScreenLimit) text(e, d.onScreenLimit, safe.x, safe.y + safe.h + (e.vertical ? 34 : 106) * k, { size: 25 * k, color: C.silver, a, maxW: safe.w, lead: 1.3 });
  }
  symbol(e, safe.x + safe.w - 24 * k, (e.vertical ? safe.y - 28 * k : safe.y - 44 * k), 44 * k, 1, 0, 0, 0.75 * out);
}
