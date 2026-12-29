/** NaadForge film player. Without JavaScript the browser's own controls and the full transcript remain. */
type Cfg = { id: string; duration: number; lines: { start: number; end: number; claims: string[] }[]; chapters: { start: number; title: string }[]; files: { path: string; format: string; label: string }[]; posters: Record<string, string | undefined> };
export const parseTime = (s: string | null, max: number) => {
  if (!s) return null;
  const m = /^(?:(\d+)m)?(\d+(?:\.\d+)?)s?$/.exec(s.trim());
  if (!m) return null;
  const v = (m[1] ? +m[1] * 60 : 0) + +m[2];
  return v >= 0 && v < max ? v : null;
};
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const store = { get(k: string) { try { return localStorage.getItem(k); } catch { return null; } }, set(k: string, v: string | null) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* storage is optional */ } } };

function init(root: HTMLElement) {
  const c: Cfg = JSON.parse(root.dataset.player!), v = root.querySelector("video")!, $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!, $$ = <T extends HTMLElement>(s: string) => [...root.querySelectorAll<T>(s)];
  const seek = $<HTMLInputElement>(".nf-line input"), big = $(".nf-big"), status = $("[data-status]"), msg = $(".nf-msg"), key = `nf:${c.id}`;
  const quality = $<HTMLSelectElement>("[data-quality]"), shape = root.querySelector<HTMLSelectElement>("[data-shape]"), speed = $<HTMLSelectElement>("[data-speed]");
  v.controls = false; $(".nf-ui").hidden = false; big.hidden = false;
  const say = (s: string) => { status.textContent = ""; requestAnimationFrame(() => (status.textContent = s)); };
  quality.value = innerWidth * devicePixelRatio > 1500 ? "1080p" : "720p";
  if (shape && innerWidth < 600 && innerHeight > innerWidth) shape.value = "vertical";

  let want: number | null = null; // where to start once the file is loaded
  let path = "", attached = false; // the file is attached on first use: Safari fetches part of any film that has an address
  const attach = () => { if (!attached) { attached = true; v.src = path; } };
  const load = (keep: boolean) => {
    const f = c.files.find((x) => x.format === (shape?.value ?? "landscape") && x.label === quality.value) ?? c.files[0], playing = !v.paused, t = v.currentTime;
    root.dataset.nowShape = f.format; v.poster = c.posters[f.format] ?? v.poster;
    path = f.path;
    if (keep && attached) { v.src = path; want = t; v.playbackRate = +speed.value; if (playing) void v.play(); }
  };
  load(false);
  const linked = parseTime(new URLSearchParams(location.search).get("t"), c.duration), saved = parseTime(store.get(key), c.duration);
  want = linked ?? (saved && saved > 5 && saved < c.duration - 8 ? saved : null);
  const paint = (t: number) => {
    seek.value = String(Math.floor(t)); seek.setAttribute("aria-valuetext", `${fmt(t)} of ${fmt(c.duration)}`); root.style.setProperty("--p", `${(t / c.duration) * 100}%`); $("[data-now]").textContent = fmt(t);
    let cur: string[] = [];
    $$(".ln").forEach((l) => { const on = t >= +l.dataset.start! && t < +l.dataset.end! + 0.4; l.classList.toggle("now", on); });
    for (const l of c.lines) if (t >= l.start - 0.05 && t < l.end + 0.4) cur = l.claims;
    $$("[data-claim]").forEach((e) => e.classList.toggle("now", cur.includes(e.dataset.claim!)));
    $$(".marks button").forEach((e) => e.classList.toggle("now", e.dataset.ids!.split(" ").some((i) => cur.includes(i))));
  };
  if (want !== null) { paint(want); if (linked === null) { big.querySelector("span")!.textContent = `Resume at ${fmt(want)}`; } }
  const go = (t: number) => { t = Math.min(c.duration - 0.1, Math.max(0, t)); if (v.readyState >= 1) v.currentTime = t; else want = t; paint(t); };
  v.addEventListener("loadedmetadata", () => { if (want !== null) { v.currentTime = want; want = null; } v.playbackRate = +speed.value; });
  const toggle = () => { msg.hidden = true; attach(); if (v.paused) v.play().catch((e) => { if (e.name !== "AbortError") fail(); }); else v.pause(); };
  const fail = () => { msg.textContent = "This film did not load. Check your connection and press Play again, or read the transcript below."; msg.hidden = false; big.hidden = false; };
  v.addEventListener("error", fail);
  v.addEventListener("play", () => { big.hidden = true; $(".nf-play").textContent = "Pause"; });
  v.addEventListener("pause", () => { $(".nf-play").textContent = "Play"; store.set(key, v.ended ? null : v.currentTime.toFixed(1)); });
  v.addEventListener("ended", () => { store.set(key, null); big.querySelector("span")!.textContent = "Play again"; big.hidden = false; });
  let kept = 0;
  v.addEventListener("timeupdate", () => { if (v.readyState < 1) return; paint(v.currentTime); if (Math.abs(v.currentTime - kept) > 5) { kept = v.currentTime; store.set(key, kept.toFixed(1)); } });
  v.addEventListener("click", toggle);
  seek.addEventListener("input", () => go(+seek.value));

  const cc = $("[data-act=cc]"), track = () => v.textTracks[0];
  const captions = (on: boolean) => { if (track()) track().mode = on ? "showing" : "hidden"; cc.setAttribute("aria-pressed", String(on)); store.set("nf:cc", on ? "1" : "0"); };
  captions(store.get("nf:cc") !== "0");
  const mute = $("[data-act=mute]"), vol = $<HTMLInputElement>("[data-vol]");
  v.addEventListener("volumechange", () => { mute.setAttribute("aria-pressed", String(v.muted)); vol.value = String(v.muted ? 0 : v.volume); });
  vol.addEventListener("input", () => { v.volume = +vol.value; v.muted = +vol.value === 0; });
  speed.addEventListener("change", () => (v.playbackRate = +speed.value)); quality.addEventListener("change", () => load(true)); shape?.addEventListener("change", () => load(true));
  const pip = $("[data-act=pip]"); pip.hidden = !document.pictureInPictureEnabled;
  const full = () => { attach(); const s = $(".nf-stage"); if (document.fullscreenElement) void document.exitFullscreen(); else if (s.requestFullscreen) { v.controls = true; void s.requestFullscreen(); } else (v as any).webkitEnterFullscreen?.(); };
  document.addEventListener("fullscreenchange", () => (v.controls = !!document.fullscreenElement));
  const share = async () => { const u = new URL(location.href); u.search = `?t=${Math.floor(v.currentTime || want || 0)}`; u.hash = ""; try { await navigator.clipboard.writeText(u.href); say("Link copied"); $("[data-act=share]").textContent = "Link copied"; } catch { prompt("Copy this link", u.href); } setTimeout(() => ($("[data-act=share]").textContent = "Copy timed link"), 2500); };
  const acts: Record<string, () => void> = { play: toggle, mute: () => (v.muted = !v.muted), cc: () => captions(cc.getAttribute("aria-pressed") !== "true"), pip: () => { attach(); document.pictureInPictureElement ? void document.exitPictureInPicture() : v.requestPictureInPicture().catch(() => say("Start the film first, then use picture in picture")); }, share: () => void share(), full };
  const bump = (d: number) => { speed.selectedIndex = Math.min(speed.options.length - 1, Math.max(0, speed.selectedIndex + d)); v.playbackRate = +speed.value; say(`Speed ${speed.value}`); };
  root.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button"); if (!b) return;
    if (b.dataset.act) acts[b.dataset.act]();
    if (b.dataset.open) { const d = root.querySelector<HTMLDetailsElement>(`[data-claim="${b.dataset.open}"]`)!; $$<HTMLDetailsElement>("[data-claim]").forEach((x) => (x.open = x === d)); go(+b.dataset.seek!); d.querySelector("summary")!.focus({ preventScroll: true }); d.scrollIntoView({ block: "nearest" }); }
    else if (b.dataset.seek) { go(+b.dataset.seek); if (v.paused) toggle(); if (b.classList.contains("jump")) $(".nf-stage").scrollIntoView({ block: "center" }); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement, field = /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) && t !== seek, k = e.key.toLowerCase();
    if (field || ((k === " " || k === "enter") && /^(BUTTON|A|SUMMARY)$/.test(t.tagName))) return;
    const now = want ?? v.currentTime, m: Record<string, () => void> = { " ": toggle, k: toggle, j: () => go(now - 10), l: () => go(now + 10), arrowleft: () => go(now - 5), arrowright: () => go(now + 5), m: acts.mute, c: acts.cc, f: full, ",": () => bump(-1), ".": () => bump(1) };
    if (m[k]) { e.preventDefault(); m[k](); }
  });
  // transcript search
  const box = $<HTMLInputElement>("#tsearch"), found = $("[data-found]");
  const text = new Map($$(".ln span").map((s) => [s, s.textContent!]));
  box.addEventListener("input", () => {
    const q = box.value.trim().toLowerCase(); let n = 0;
    text.forEach((s, el) => {
      const i = q ? s.toLowerCase().indexOf(q) : -1, row = el.parentElement!; row.hidden = !!q && i < 0; el.textContent = s;
      if (i >= 0) { n++; const mk = document.createElement("mark"); mk.textContent = s.slice(i, i + q.length); el.replaceChildren(s.slice(0, i), mk, s.slice(i + q.length)); }
    });
    found.textContent = q ? (n ? `${n} line${n > 1 ? "s" : ""}` : "No lines match") : "";
  });
}
if (typeof document !== "undefined") document.querySelectorAll<HTMLElement>("[data-player]").forEach(init);
