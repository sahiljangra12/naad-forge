import { scaleLinear } from "d3-scale";
export type Ctl =
  | { id: string; type: "range"; label: string; min: number; max: number; step: number; value: number; fmt?: (v: number) => string }
  | { id: string; type: "select"; label: string; value: string; options: [string, string][] }
  | { id: string; type: "check"; label: string; value: number }
  | { id: string; type: "button"; label: string };
export type State = Record<string, any>;
export type Out = { summary: string; head?: string[]; rows?: (string | number)[][]; caption?: string };
export type Ui = { svg: SVGSVGElement; W: number; H: number; root: HTMLElement; redraw: () => void; set: (k: string, v: any) => void };
export const INK = "var(--viz-ink)", EMBER = "var(--viz-hot)", GREY = "var(--viz-grey)", SOFT = "var(--viz-soft)", PALE = "var(--viz-pale)", MUTE = "var(--viz-mute)";
export const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export const n1 = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : "0");
export const pct = (v: number, d = 0) => (v * 100).toFixed(d) + "%";
export const signed = (v: number, d = 2) => (v < 0 ? "−" : "+") + Math.abs(v).toFixed(d);
export const txt = (x: number, y: number, s: unknown, o: { a?: string; c?: string; size?: number; w?: number; mono?: boolean } = {}) => `<text x="${n1(x)}" y="${n1(y)}" text-anchor="${o.a ?? "start"}" fill="${o.c ?? INK}" font-size="${o.size ?? 15}" font-weight="${o.w ?? 450}"${o.mono ? ' font-family="Mona Sans, monospace"' : ""}>${esc(s)}</text>`;
export const ln = (x1: number, y1: number, x2: number, y2: number, c = INK, w = 1, dash = "") => `<line x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}" stroke="${c}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
export const poly = (p: [number, number][], c = INK, w = 2, fill = "none", o = 1) => `<path d="M${p.map(([x, y]) => `${n1(x)} ${n1(y)}`).join("L")}" fill="${fill}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" opacity="${o}"/>`;
export const dot = (x: number, y: number, r: number, c = INK, o = 1) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${r}" fill="${c}" opacity="${o}"/>`;
export function xAxis(s: ReturnType<typeof scaleLinear<number, number>>, y: number, label: string, ticks = 6, fmt: (v: number) => string = String) {
  const [a, b] = s.range(); return ln(a, y, b, y, GREY) + s.ticks(ticks).map((t) => ln(s(t), y, s(t), y + 6, GREY) + txt(s(t), y + 23, fmt(t), { a: "middle", c: MUTE, size: 13, mono: true })).join("") + txt((a + b) / 2, y + 46, label, { a: "middle", c: MUTE, size: 14 });
}
export function yAxis(s: ReturnType<typeof scaleLinear<number, number>>, x0: number, x1: number, label: string, ticks = 5, fmt: (v: number) => string = String) {
  return s.ticks(ticks).map((t) => ln(x0, s(t), x1, s(t), SOFT) + txt(x0 - 8, s(t) + 4, fmt(t), { a: "end", c: MUTE, size: 13, mono: true })).join("") + txt(x0, Math.min(...s.range()) - 14, label, { c: MUTE, size: 14 });
}
export { scaleLinear };

/** Build controls, chart, spoken summary, data table and a shareable state from one description. */
export function mount(root: HTMLElement, o: { controls: Ctl[]; height: (w: number) => number; label: string; draw: (s: State, ui: Ui) => Out; press?: (id: string, s: State) => void; init?: (s: State, ui: Ui) => void }) {
  const s: State = {}, defaults: State = {}, compact = root.dataset.compact !== undefined, uid = root.id || "demo";
  o.controls.forEach((c) => { if (c.type !== "button") defaults[c.id] = s[c.id] = c.value; });
  if (!compact) new URLSearchParams(location.hash.slice(1)).forEach((v, k) => {
    const c = o.controls.find((x) => x.id === k); if (!c || c.type === "button") return;
    if (c.type === "select") { if (c.options.some(([x]) => x === v)) s[k] = v; } else { const n = Number(v), [lo, hi] = c.type === "range" ? [c.min, c.max] : [0, 1]; if (Number.isFinite(n)) s[k] = Math.min(hi, Math.max(lo, n)); }
  });
  root.replaceChildren();
  const form = document.createElement("div"); form.className = "ctl"; form.setAttribute("role", "group"); form.setAttribute("aria-label", "Controls");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", o.label); svg.setAttribute("aria-describedby", `${uid}-sum`);
  const fig = document.createElement("div"); fig.className = "fig"; fig.append(svg);
  const sum = document.createElement("p"); sum.className = "sum"; sum.id = `${uid}-sum`; sum.setAttribute("role", "status");
  const det = document.createElement("details"); det.innerHTML = `<summary>See the numbers as a table</summary><div class="tw" tabindex="0" role="region" aria-label="Data table"><table></table></div>`;
  const acts = document.createElement("div"); acts.className = "btns acts";
  const inputs: Record<string, HTMLInputElement | HTMLSelectElement> = {}, outs: Record<string, HTMLElement> = {};
  for (const c of o.controls) {
    if (c.type === "button") { const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.textContent = c.label; b.onclick = () => { o.press?.(c.id, s); render(true); }; form.append(b); continue; }
    const id = `${uid}-${c.id}`, d = document.createElement("div"), l = document.createElement("label"); d.className = "f " + c.type; l.htmlFor = id; l.textContent = c.label;
    let i: HTMLInputElement | HTMLSelectElement;
    if (c.type === "select") { i = document.createElement("select"); for (const [v, t] of c.options) i.add(new Option(t, v)); }
    else { i = document.createElement("input"); i.type = c.type === "range" ? "range" : "checkbox"; if (c.type === "range") { i.min = String(c.min); i.max = String(c.max); i.step = String(c.step); } }
    i.id = id; inputs[c.id] = i;
    i.addEventListener("input", () => { s[c.id] = c.type === "select" ? i.value : c.type === "check" ? +(i as HTMLInputElement).checked : +i.value; render(true); });
    if (c.type === "range") { const out = document.createElement("output"); out.htmlFor.add(id); outs[c.id] = out; l.append(" ", out); d.append(l, i); } else c.type === "check" ? d.append(i, l) : d.append(l, i);
    form.append(d);
  }
  const reset = document.createElement("button"), share = document.createElement("button"); reset.type = share.type = "button"; reset.className = share.className = "btn quiet"; reset.textContent = "Start again"; share.textContent = "Copy link to this view";
  reset.onclick = () => { Object.assign(s, defaults); o.press?.("reset", s); render(true); };
  share.onclick = async () => { hash(); try { await navigator.clipboard.writeText(location.href); share.textContent = "Link copied"; } catch { prompt("Copy this link", location.href); } setTimeout(() => (share.textContent = "Copy link to this view"), 2500); };
  const hash = () => history.replaceState(null, "", "#" + new URLSearchParams(Object.entries(s).filter(([k]) => k in defaults).map(([k, v]) => [k, String(v)])));
  if (!compact) acts.append(reset, share);
  root.append(form, fig, sum, det, acts);
  const ui: Ui = { svg, W: 0, H: 0, root, redraw: () => render(true), set: (k, v) => { s[k] = v; render(true); } };
  let timer = 0;
  function render(user = false) {
    ui.W = Math.max(280, fig.clientWidth); ui.H = o.height(ui.W); svg.setAttribute("viewBox", `0 0 ${ui.W} ${ui.H}`); svg.setAttribute("width", String(ui.W)); svg.setAttribute("height", String(ui.H));
    for (const c of o.controls) if (c.type !== "button") { const i = inputs[c.id]; if (c.type === "check") (i as HTMLInputElement).checked = !!s[c.id]; else i.value = String(s[c.id]); if (c.type === "range") { const t = (c.fmt ?? String)(s[c.id]); outs[c.id].textContent = t; i.setAttribute("aria-valuetext", t); } }
    const r = o.draw(s, ui);
    clearTimeout(timer); if (user) timer = window.setTimeout(() => (sum.textContent = r.summary), 250); else sum.textContent = r.summary;
    det.hidden = !r.rows; if (r.rows) det.querySelector("table")!.innerHTML = `<caption>${esc(r.caption ?? "")}</caption><thead><tr>${r.head!.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${r.rows.map((x) => `<tr>${x.map((v, i) => (i ? `<td>${esc(v)}</td>` : `<th scope="row">${esc(v)}</th>`)).join("")}</tr>`).join("")}</tbody>`;
    if (user && !compact) hash();
  }
  o.init?.(s, ui); render();
  let w = fig.clientWidth; new ResizeObserver(() => { if (Math.abs(fig.clientWidth - w) > 1) { w = fig.clientWidth; render(); } }).observe(fig);
}
