import { geoEqualEarth, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import { scaleLinear, xAxis, yAxis, txt, poly, esc, INK, EMBER, GREY } from "./kit";
import topo from "world-atlas/countries-110m.json";
import iso from "../../data/derived/iso-numeric.json";

type Row = { iso: string; name: string; pop: number; co2: (number | null)[]; pc: (number | null)[]; cum: (number | null)[] };
type Data = { latest: number; years: number[]; world: number[][]; countries: Row[] };
type M = "co2" | "pc" | "cum";
export const MEASURE: Record<M, { title: string; unit: string; bins: number[]; f: (v: number) => string; label: (v: number) => string }> = {
  co2: { title: "This year's total", unit: "million tonnes", bins: [10, 50, 200, 1000, 4000], f: (v) => Math.round(v).toLocaleString("en-US"), label: (v) => v.toLocaleString("en-US") },
  pc: { title: "Per person", unit: "tonnes per person", bins: [1, 2.5, 5, 10, 20], f: (v) => v.toFixed(1), label: String },
  cum: { title: "Added up since 1750", unit: "billion tonnes", bins: [0.5, 2, 10, 50, 200], f: (v) => (v / 1000).toFixed(1), label: String },
};
const RAMP = ["var(--r0)", "var(--r1)", "var(--r2)", "var(--r3)", "var(--r4)", "var(--r5)"];
const scaled = (m: M, v: number) => (m === "cum" ? v / 1000 : v);
const color = (m: M, v: number) => RAMP[MEASURE[m].bins.filter((b) => scaled(m, v) >= b).length];

async function start(root: HTMLElement) {
  const map = root.querySelector<SVGSVGElement>("[data-map]")!, list = root.querySelector<HTMLElement>("[data-top]")!, leg = root.querySelector<HTMLElement>("[data-legend]")!, tip = root.querySelector<HTMLElement>("[data-tip]")!, head = root.querySelector<HTMLElement>("[data-title]")!;
  let d: Data;
  try { const r = await fetch(root.dataset.src!); if (!r.ok) throw new Error(String(r.status)); d = await r.json(); } catch { root.querySelector<HTMLElement>("[data-err]")!.hidden = false; return; }
  const by = new Map(d.countries.map((c) => [c.iso, c])), last = d.years.length - 1, geo: any = feature(topo as any, (topo as any).objects.countries);
  const proj = geoEqualEarth().fitSize([900, 438], { type: "Sphere" } as any), path = geoPath(proj);
  map.innerHTML = geo.features.map((f: any) => { const i = (iso as Record<string, string>)[f.id]; return `<path d="${path(f)}" data-iso="${i ?? ""}" stroke="var(--ground)" stroke-width=".6"/>`; }).join("");
  const ranked = (m: M) => d.countries.filter((c) => c[m][last] !== null).sort((a, b) => b[m][last]! - a[m][last]!);
  let cur: M = "co2";
  const show = (m: M) => {
    cur = m; const R = ranked(m), M_ = MEASURE[m]; head.textContent = `${M_.title}, ${d.latest} (${M_.unit})`;
    map.querySelectorAll<SVGPathElement>("path").forEach((p) => { const c = by.get(p.dataset.iso!), v = c?.[m][last]; p.setAttribute("fill", v == null ? "var(--viz-soft)" : color(m, v)); });
    map.setAttribute("aria-label", `World map shaded by ${M_.title.toLowerCase()}. Highest: ${R.slice(0, 3).map((c) => c.name).join(", ")}.`);
    leg.innerHTML = RAMP.map((c, i) => `<span><i style="background:${c}"></i>${i === 0 ? `under ${M_.label(M_.bins[0])}` : i === 5 ? `${M_.label(M_.bins[4])} or more` : `${M_.label(M_.bins[i - 1])} to ${M_.label(M_.bins[i])}`}</span>`).join("") + `<span><i style="background:var(--viz-soft)"></i>no data</span>`;
    const watch = ["CHN", "USA", "IND", "QAT"], picks = [...R.slice(0, 5), ...R.filter((c, i) => i >= 5 && watch.includes(c.iso))], mx = R[0][m][last]!;
    list.innerHTML = picks.map((c) => `<li${watch.includes(c.iso) ? ' class="w"' : ""}><span class="mono">${R.indexOf(c) + 1}</span><b>${esc(c.name)}</b><span class="mono v">${M_.f(c[m][last]!)}</span><i style="width:${((c[m][last]! / mx) * 100).toFixed(1)}%"></i></li>`).join("");
    root.querySelectorAll<HTMLButtonElement>("[data-m]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === m)));
  };
  root.querySelectorAll<HTMLButtonElement>("[data-m]").forEach((b) => b.addEventListener("click", () => show(b.dataset.m as M)));
  map.addEventListener("pointermove", (e) => { const c = by.get((e.target as SVGElement).dataset?.iso ?? ""); tip.textContent = c ? `${c.name}: ${c[cur][last] === null ? "no data" : `${MEASURE[cur].f(c[cur][last]!)} ${MEASURE[cur].unit}, ranked ${ranked(cur).indexOf(c) + 1}`}` : "Point at a country for its figure"; });
  show("co2");
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) show((e.target as HTMLElement).dataset.step as M); }), { rootMargin: "-45% 0px -45% 0px" });
  document.querySelectorAll<HTMLElement>("[data-step]").forEach((s) => io.observe(s));
  explorer(document.querySelector<HTMLElement>("[data-explore]")!, d);
}
function explorer(root: HTMLElement, d: Data) {
  const sel = root.querySelector<HTMLSelectElement>("[data-add]")!, ms = root.querySelector<HTMLSelectElement>("[data-measure]")!, chips = root.querySelector<HTMLElement>("[data-chips]")!, svg = root.querySelector<SVGSVGElement>("svg")!, tb = root.querySelector<HTMLTableElement>("table")!, sum = root.querySelector<HTMLElement>("[data-sum]")!;
  const names = new Map(d.countries.map((c) => [c.iso, c])), q = new URLSearchParams(location.hash.slice(1));
  let on = (q.get("c")?.split(",") ?? ["CHN", "USA", "IND", "QAT"]).filter((i) => names.has(i)).slice(0, 5), m: M = (["co2", "pc", "cum"].includes(q.get("m") ?? "") ? q.get("m") : "pc") as M;
  [...d.countries].sort((a, b) => a.name.localeCompare(b.name)).forEach((c) => sel.add(new Option(c.name, c.iso)));
  const STY: [string, string, number][] = [[EMBER, "", 3], [INK, "", 3], [GREY, "", 3], [EMBER, "7 6", 2.5], [INK, "2 5", 2.5]];
  const draw = (user = false) => {
    const W = Math.max(280, svg.parentElement!.clientWidth), H = W < 560 ? 420 : 500, R = W < 560 ? 92 : 170, M_ = MEASURE[m], val = (c: Row, i: number) => (c[m][i] === null ? null : scaled(m, c[m][i]!));
    const mx = Math.max(...on.flatMap((i) => names.get(i)![m].map((v) => scaled(m, v ?? 0))), 1), x = scaleLinear().domain([1950, d.latest]).range([58, W - R]), y = scaleLinear().domain([0, mx * 1.05]).range([H - 58, 40]);
    let g = yAxis(y, 58, W - R, `${M_.title}, ${M_.unit}`, 5, (v) => v.toLocaleString("en-US")) + xAxis(x, H - 58, "Year", W < 560 ? 3 : 7);
    const ends = on.map((i, k) => ({ i, k, y: y(val(names.get(i)!, d.years.length - 1) ?? 0) })).sort((a, b) => a.y - b.y); ends.forEach((e, k) => { if (k && e.y - ends[k - 1].y < 19) e.y = ends[k - 1].y + 19; });
    on.forEach((i, k) => { const c = names.get(i)!, segs: [number, number][][] = [[]]; d.years.forEach((yr, j) => { const v = val(c, j); v === null ? segs.push([]) : segs.at(-1)!.push([x(yr), y(v)]); }); segs.filter((s) => s.length > 1).forEach((s) => (g += poly(s, STY[k][0], STY[k][2]).replace("<path", `<path stroke-dasharray="${STY[k][1]}"`))); });
    ends.forEach((e) => (g += txt(W - R + 8, e.y + 5, W < 560 ? e.i : names.get(e.i)!.name, { c: STY[e.k][0], w: 620, size: 14 })));
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("width", String(W)); svg.setAttribute("height", String(H)); svg.innerHTML = g; ms.value = m;
    chips.innerHTML = on.map((i) => `<button type="button" class="btn quiet" data-x="${i}" aria-label="Remove ${esc(names.get(i)!.name)}">${esc(names.get(i)!.name)} ×</button>`).join("");
    const L = d.years.length - 1; sum.textContent = on.length ? `${d.latest}: ` + on.map((i) => `${names.get(i)!.name} ${names.get(i)![m][L] === null ? "no data" : M_.f(names.get(i)![m][L]!)}`).join(", ") + ` ${M_.unit}.` : "Add a country to begin.";
    const ys = d.years.map((v, j) => [v, j]).filter(([v]) => v % 5 === 0 || v === d.latest);
    tb.innerHTML = `<caption>${esc(M_.title)}, ${M_.unit}</caption><thead><tr><th scope="col">Year</th>${on.map((i) => `<th scope="col">${esc(names.get(i)!.name)}</th>`).join("")}</tr></thead><tbody>${ys.map(([v, j]) => `<tr><th scope="row">${v}</th>${on.map((i) => `<td>${names.get(i)![m][j] === null ? "no data" : M_.f(names.get(i)![m][j]!)}</td>`).join("")}</tr>`).join("")}</tbody>`;
    if (user) history.replaceState(null, "", `#m=${m}&c=${on.join(",")}`);
  };
  sel.addEventListener("change", () => { if (sel.value && !on.includes(sel.value)) on = [...on.slice(on.length >= 5 ? 1 : 0), sel.value]; sel.value = ""; draw(true); });
  ms.addEventListener("change", () => { m = ms.value as M; draw(true); });
  chips.addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-x]"); if (b) { on = on.filter((i) => i !== b.dataset.x); draw(true); sel.focus(); } });
  const sh = root.querySelector<HTMLButtonElement>("[data-share]")!; sh.addEventListener("click", async () => { draw(true); try { await navigator.clipboard.writeText(location.href); sh.textContent = "Link copied"; } catch { prompt("Copy this link", location.href); } setTimeout(() => (sh.textContent = "Copy link to this view"), 2500); });
  draw(); let w = svg.parentElement!.clientWidth; new ResizeObserver(() => { const n = svg.parentElement!.clientWidth; if (n !== w) { w = n; draw(); } }).observe(svg.parentElement!);
}
document.querySelectorAll<HTMLElement>("[data-tonne]").forEach(start);
