import { endCard, furniture, safeArea, type Env, type Timing } from "./engine";
import * as A from "./films/the-average-wait";
import * as B from "./films/confident-in-what";
import * as D from "./films/one-record-three-stories";
import * as T from "./films/titles";
const films: Record<string, { draw: (e: Env) => void; sources: string }> = { "the-average-wait": A, "confident-in-what": B, "one-record-three-stories": D, "three-ways-to-be-misled": T, "logo-reveal": T.reveal, "hero-geyser": A.plate };

let canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, images: Record<string, CanvasImageSource> = {}, cfg: any;
(window as any).setup = async (o: { slug: string; W: number; H: number; film: any; timing: Timing; earth?: string; endCard?: boolean; layoutH?: number }) => {
  cfg = o; canvas = document.querySelector("canvas")!; canvas.width = o.W; canvas.height = o.H;
  ctx = canvas.getContext("2d", { alpha: false })!; ctx.imageSmoothingQuality = "high";
  await Promise.all(["500 20px Archivo", "640 20px Archivo", "400 20px Spline", "400 20px Newsreader"].map((f) => document.fonts.load(f)));
  if (o.earth) { const i = new Image(); i.src = o.earth; await i.decode(); images.earth = await createImageBitmap(i); }
};
const drawAt = (t: number) => {
  const { W } = cfg, H = cfg.layoutH ?? cfg.H, r = W / cfg.H, e: Env = { ctx, W, H, t, timing: cfg.timing, vertical: r < 1.1, safe: safeArea(W, H), images };
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  if (H !== cfg.H) { ctx.fillStyle = "#080808"; ctx.fillRect(0, 0, W, cfg.H); }
  films[cfg.slug].draw(e); furniture(e, cfg.film);
  if (cfg.endCard !== false) endCard(e, films[cfg.slug].sources);
};
(window as any).frame = async (t: number, type = "image/jpeg", q = 0.94) => {
  drawAt(t);
  const b: Blob = await new Promise((r) => canvas.toBlob((x) => r(x!), type, q));
  const u8 = new Uint8Array(await b.arrayBuffer()); let s = "";
  for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768));
  return btoa(s);
};
