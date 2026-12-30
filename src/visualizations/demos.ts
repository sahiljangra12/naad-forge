import { mount, scaleLinear, xAxis, yAxis, txt, ln, poly, dot, pct, signed, INK, EMBER, GREY, SOFT, PALE, MUTE, n1, type State } from "./kit";
import * as S from "../lib/stats";
import faithful from "../../data/derived/faithful.json";
import ucb from "../../data/derived/ucb.json";
import gis from "../../data/derived/gistemp.json";

const SHAPES: Record<string, { name: string; mu: number; sd: number; draw: (r: () => number) => number; pdf: (x: number) => number }> = {
  flat: { name: "Flat", mu: 5, sd: 10 / Math.sqrt(12), draw: (r) => r() * 10, pdf: () => 0.1 },
  skew: { name: "Lopsided", mu: 2.5, sd: 2.5, draw: (r) => -2.5 * Math.log(1 - r()), pdf: (x) => Math.exp(-x / 2.5) / 2.5 },
  humps: { name: "Two humps", mu: 5, sd: Math.sqrt(2.5 ** 2 + 0.6 ** 2), draw: (r) => (r() < 0.5 ? 2.5 : 7.5) + 0.6 * S.normal(r), pdf: (x) => (S.pdf(x, 2.5, 0.6) + S.pdf(x, 7.5, 0.6)) / 2 },
  wild: { name: "Wild extremes", mu: NaN, sd: NaN, draw: (r) => 5 + 0.6 * Math.tan(Math.PI * (r() - 0.5)), pdf: (x) => 1 / (Math.PI * 0.6 * (1 + ((x - 5) / 0.6) ** 2)) },
};
function clt(root: HTMLElement) {
  let seed = 1, means: number[] = [], key = "";
  const more = (s: State, k: number) => { const r = S.rng(seed++), d = SHAPES[s.shape]; for (let i = 0; i < k; i++) { let t = 0; for (let j = 0; j < s.n; j++) t += d.draw(r); means.push(t / s.n); } };
  mount(root, {
    label: "Two charts: the shape numbers are drawn from, and the spread of their averages", height: (w) => (w < 560 ? 470 : 520),
    controls: [{ id: "shape", type: "select", label: "Where the numbers come from", value: "humps", options: Object.entries(SHAPES).map(([k, v]) => [k, v.name]) }, { id: "n", type: "range", label: "Numbers in each average:", min: 1, max: 100, step: 1, value: 2 }, { id: "more", type: "button", label: "Take 1,000 more averages" }],
    press: (id, s) => { if (id === "more") { if (means.length < 100_000) more(s, 1000); } else { key = ""; seed = 1; } },
    draw: (s, ui) => {
      if (key !== s.shape + s.n) { key = s.shape + s.n; means = []; more(s, 2000); }
      const d = SHAPES[s.shape], x = scaleLinear().domain([0, 10]).range([16, ui.W - 16]), xs = Array.from({ length: 201 }, (_, i) => i / 20), h1 = 110, y1 = 150, mx = Math.max(...xs.map(d.pdf));
      let g = txt(16, 22, "The numbers", { w: 620, size: 17 }) + poly([[x(0), y1], ...xs.map((v) => [x(v), y1 - (d.pdf(v) / mx) * h1] as [number, number]), [x(10), y1]], INK, 1.5, PALE) + ln(16, y1, ui.W - 16, y1, GREY);
      const bins = new Array(100).fill(0); let out = 0; means.forEach((m) => (m >= 0 && m < 10 ? bins[Math.floor(m * 10)]++ : out++));
      const base = ui.H - 58, H2 = base - 215, se = d.sd / Math.sqrt(s.n), dens = bins.map((b) => b / means.length / 0.1), top = Math.max(...dens, Number.isFinite(se) ? S.pdf(0, 0, se) : 0) * 1.05, bw = x(0.1) - x(0);
      g += txt(16, 192, "Their averages", { w: 620, size: 17 }) + dens.map((v, i) => (v ? `<rect x="${n1(x(i / 10) + 0.5)}" y="${n1(base - (v / top) * H2)}" width="${n1(Math.max(1, bw - 1))}" height="${n1((v / top) * H2)}" fill="${EMBER}"/>` : "")).join("");
      if (Number.isFinite(se)) g += poly(Array.from({ length: 401 }, (_, i) => i / 40).map((v) => [x(v), base - (S.pdf(v, d.mu, se) / top) * H2]), INK, 2.5);
      g += xAxis(x, base, "Value"); if (Number.isFinite(se)) g += ui.W < 480 ? txt(16, 211, "Line: the bell the theorem predicts", { size: 14, c: MUTE }) : txt(ui.W - 16, 192, "Line: the bell the theorem predicts", { a: "end", size: 14, c: MUTE });
      ui.svg.innerHTML = g; const m = S.mean(means), sd = S.sd(means);
      return { summary: s.shape === "wild" ? `${means.length.toLocaleString()} averages of ${s.n}. No bell is coming: this shape has no finite mean or spread, so averaging does not calm it. ${out.toLocaleString()} averages fell off the chart.` : `${means.length.toLocaleString()} averages of ${s.n}. They centre on ${m.toFixed(2)}, against a true mean of ${d.mu.toFixed(2)}, and spread by ${sd.toFixed(2)}, against a predicted ${se.toFixed(2)}.${s.n === 1 ? " With one number per average, you just get the original shape back." : ""}`,
        caption: "Averages, grouped by whole number", head: ["Range", "Averages", "Share"], rows: Array.from({ length: 10 }, (_, i) => { const c = bins.slice(i * 10, i * 10 + 10).reduce((a, b) => a + b, 0); return [`${i} to ${i + 1}`, c, pct(c / means.length, 1)]; }) };
    },
  });
}
function simpson(root: HTMLElement) {
  const D = ucb.map((d) => ({ dept: d.dept, m: d.male.admitted / d.male.applied, f: d.female.admitted / d.female.applied, mn: d.male.applied, fn: d.female.applied }));
  const M = D.reduce((s, d) => s + d.mn, 0), F = D.reduce((s, d) => s + d.fn, 0);
  mount(root, {
    label: "Admission rates for men and women, overall and in each department", height: (w) => (w < 560 ? 480 : 500),
    controls: [{ id: "mix", type: "range", label: "How differently men and women chose departments:", min: 0, max: 100, step: 5, value: 100, fmt: (v) => (v === 100 ? "as recorded" : v === 0 ? "not at all" : `${v}% of the real difference`) }, { id: "split", type: "check", label: "Show each department", value: 0 }],
    draw: (s, ui) => {
      const w = s.mix / 100, share = D.map((d) => { const p = (d.mn + d.fn) / (M + F); return { m: p + (d.mn / M - p) * w, f: p + (d.fn / F - p) * w }; });
      const om = D.reduce((a, d, i) => a + d.m * share[i].m, 0), of = D.reduce((a, d, i) => a + d.f * share[i].f, 0);
      const small = ui.W < 560, L = small ? 34 : 48, y = scaleLinear().domain([0, 1]).range([ui.H - 70, 44]), cols = s.split ? 7 : 1, x = (i: number) => L + ((i + 0.5) * (ui.W - L - 10)) / cols;
      const bar = (cx: number, v: number, c: string, side: number, sh?: number) => { const full = (ui.W - L - 10) / cols, bw = Math.min(90, full * 0.36), W = sh === undefined ? bw : Math.max(2, bw * Math.min(1, 0.12 + sh * 2)); const x0 = side < 0 ? cx - 2 - W : cx + 2; return `<rect x="${n1(x0)}" y="${n1(y(v))}" width="${n1(W)}" height="${n1(y(0) - y(v))}" fill="${c}"/>` + txt(x0 + W / 2, y(v) - 7, (v * 100).toFixed(sh === undefined ? 1 : 0), { a: "middle", size: small && s.split ? 12 : 14, w: 600 }); };
      let g = yAxis(y, L, ui.W - 10, "Percent admitted", 5, (v) => String(Math.round(v * 100)));
      g += bar(x(0), om, INK, -1) + bar(x(0), of, EMBER, 1) + txt(x(0), y(0) + 24, "Overall", { a: "middle", w: 640 });
      if (s.split) D.forEach((d, i) => (g += bar(x(i + 1), d.m, INK, -1, share[i].m) + bar(x(i + 1), d.f, EMBER, 1, share[i].f) + txt(x(i + 1), y(0) + 24, small ? d.dept : `Dept ${d.dept}`, { a: "middle" })));
      g += `<rect x="${L}" y="${ui.H - 24}" width="14" height="14" fill="${INK}"/>` + txt(L + 20, ui.H - 12, "Men") + `<rect x="${L + 70}" y="${ui.H - 24}" width="14" height="14" fill="${EMBER}"/>` + txt(L + 90, ui.H - 12, "Women") + (s.split && !small ? txt(ui.W - 10, ui.H - 12, "Bar width: share of that group applying there", { a: "end", size: 13, c: MUTE }) : "");
      ui.svg.innerHTML = g; const gap = (om - of) * 100;
      return { summary: `Overall, ${pct(om, 1)} of men and ${pct(of, 1)} of women are admitted, a gap of ${Math.abs(gap).toFixed(1)} points in favour of ${gap > 0.5 ? "men" : gap < -0.5 ? "women" : "neither"}. The department rates never change: women do better in four of the six. ${s.mix === 100 ? "This is the record as it was." : "This is a what-if, not the historical record: only where people applied has been altered."}`,
        caption: "Recorded applications and admissions, fall 1973", head: ["Department", "Men applied", "Men admitted", "Women applied", "Women admitted"], rows: D.map((d) => [d.dept, d.mn, pct(d.m, 1), d.fn, pct(d.f, 1)]) };
    },
  });
}
function regression(root: HTMLElement) {
  const sx = (W: number) => scaleLinear().domain([0, 8]).range([44, W - 12]), sy = (H: number) => scaleLinear().domain([20, 140]).range([H - 60, 40]);
  mount(root, {
    label: "Scatter plot of eruption length and waiting time with a movable extra point and two fitted lines", height: (w) => (w < 560 ? 440 : 540),
    controls: [{ id: "n", type: "select", label: "Eruptions used", value: "12", options: [["12", "First 12"], ["40", "First 40"], ["272", "All 272"]] }, { id: "x", type: "range", label: "Your point, eruption:", min: 0, max: 8, step: 0.1, value: 7, fmt: (v) => `${v.toFixed(1)} min` }, { id: "y", type: "range", label: "Your point, wait:", min: 20, max: 140, step: 1, value: 30, fmt: (v) => `${v} min` }],
    init: (s, ui) => {
      let on = false; const move = (e: PointerEvent) => { const b = ui.svg.getBoundingClientRect(), k = ui.W / b.width, X = sx(ui.W).invert((e.clientX - b.left) * k), Y = sy(ui.H).invert((e.clientY - b.top) * k); s.x = Math.round(Math.min(8, Math.max(0, X)) * 10) / 10; s.y = Math.round(Math.min(140, Math.max(20, Y))); ui.redraw(); };
      ui.svg.addEventListener("pointerdown", (e) => { if ((e.target as Element).closest("[data-you]")) { on = true; ui.svg.setPointerCapture(e.pointerId); e.preventDefault(); } });
      ui.svg.addEventListener("pointermove", (e) => on && move(e)); for (const t of ["pointerup", "pointercancel"] as const) ui.svg.addEventListener(t, () => (on = false));
    },
    draw: (s, ui) => {
      const n = +s.n, X = faithful.eruptions.slice(0, n), Y = faithful.waiting.slice(0, n), a = S.ols(X, Y), b = S.ols([...X, s.x], [...Y, s.y]), x = sx(ui.W), y = sy(ui.H), clip = (f: typeof a): [number, number][] => [0, 8].map((v) => [x(v), y(f.at(v))]);
      ui.svg.innerHTML = `<defs><clipPath id="rc"><rect x="44" y="36" width="${ui.W - 56}" height="${ui.H - 94}"/></clipPath></defs>` + yAxis(y, 44, ui.W - 12, "Minutes until the next eruption", 6) + xAxis(x, ui.H - 60, "Minutes this eruption lasted", 8) + X.map((v, i) => dot(x(v), y(Y[i]), n > 100 ? 3 : 5, INK, n > 100 ? 0.45 : 0.8)).join("")
        + `<g clip-path="url(#rc)">` + poly(clip(a), GREY, 2.5).replace("<path", '<path stroke-dasharray="7 6"') + poly(clip(b), EMBER, 4) + `</g><g data-you style="cursor:grab;touch-action:none"><circle cx="${n1(x(s.x))}" cy="${n1(y(s.y))}" r="24" fill="${EMBER}" opacity=".16"/>${dot(x(s.x), y(s.y), 9, EMBER)}</g>` + txt(x(s.x), y(s.y) - 30, "your point", { a: s.x > 6.5 ? "end" : s.x < 1 ? "start" : "middle", c: EMBER, w: 620 });
      return { summary: `Without your point, each extra minute of eruption goes with ${a.slope.toFixed(1)} more minutes of waiting (r = ${a.r.toFixed(2)}). With it, the slope is ${b.slope.toFixed(1)} (r = ${b.r.toFixed(2)}). ${n < 100 ? "One point carries real weight among so few." : "Among 272 eruptions, one point barely matters."}`,
        caption: "Fitted lines", head: ["Line", "Points", "Slope (minutes per minute)", "Intercept", "r"], rows: [["Record only (dashed)", a.n, a.slope.toFixed(2), a.icpt.toFixed(1), a.r.toFixed(2)], ["With your point (solid)", b.n, b.slope.toFixed(2), b.icpt.toFixed(1), b.r.toFixed(2)]] };
    },
  });
}
function forecast(root: HTMLElement) {
  const yrs = gis.years, v = gis.anomaly, end = yrs.at(-1)!;
  mount(root, {
    label: "Global temperature record with a forecast range from the chosen year", height: (w) => (w < 560 ? 420 : 500),
    controls: [{ id: "cut", type: "range", label: "Stand in the year:", min: 1920, max: end - 5, step: 1, value: 2000 }, { id: "back", type: "range", label: "Look back:", min: 10, max: 40, step: 1, value: 26, fmt: (n) => `${n} years` }, { id: "how", type: "select", label: "Assume", value: "line", options: [["line", "The recent trend continues"], ["flat", "Nothing changes"]] }, { id: "show", type: "check", label: "Reveal what happened", value: 0 }],
    draw: (s, ui) => {
      const from = s.cut - s.back + 1, f = (s.how === "line" ? S.lineForecast : S.flatForecast)(yrs, v, from, s.cut), fut = yrs.filter((y) => y > s.cut), P = fut.map((y) => ({ y, ...f.predict(y), a: v[yrs.indexOf(y)] })), inside = P.filter((p) => p.a >= p.lo && p.a <= p.hi).length;
      const x = scaleLinear().domain([1880, end]).range([52, ui.W - 10]), y = scaleLinear().domain([-1.2, 1.8]).range([ui.H - 58, 40]), seen = yrs.map((q, i) => [q, v[i]]).filter(([q]) => q <= s.cut), pt = (q: number, a: number): [number, number] => [x(q), y(a)], c0 = v[yrs.indexOf(s.cut)];
      let g = `<defs><clipPath id="fc"><rect x="52" y="34" width="${ui.W - 62}" height="${ui.H - 92}"/></clipPath></defs>` + yAxis(y, 52, ui.W - 10, "°C above or below the 1951–1980 average", 6, (t) => signed(t, 1)) + xAxis(x, ui.H - 58, "Year", ui.W < 560 ? 4 : 8);
      g += `<rect x="${n1(x(from))}" y="40" width="${n1(x(s.cut) - x(from))}" height="${ui.H - 98}" fill="${SOFT}" opacity=".45"/><g clip-path="url(#fc)">` + poly([pt(s.cut, c0), ...P.map((p) => pt(p.y, p.hi)), ...P.slice().reverse().map((p) => pt(p.y, p.lo)), pt(s.cut, c0)], "none", 0, EMBER, 0.24) + poly(P.map((p) => pt(p.y, p.m)), EMBER, 3) + "</g>" + poly(seen.map(([q, a]) => pt(q, a)), INK, 2.2);
      if (s.show) g += poly([pt(s.cut, c0), ...P.map((p) => pt(p.y, p.a))], INK, 1.4) + P.map((p) => (p.a >= p.lo && p.a <= p.hi ? dot(...pt(p.y, p.a), 3.5) : `<circle cx="${n1(x(p.y))}" cy="${n1(y(p.a))}" r="5" fill="var(--ground)" stroke="${EMBER}" stroke-width="2.5"/>`)).join("");
      g += ln(x(s.cut), 40, x(s.cut), ui.H - 58, INK, 1.5) + txt(x(s.cut) + (s.cut > 1990 ? -8 : 8), 56, String(s.cut), { w: 640, a: s.cut > 1990 ? "end" : "start" }); ui.svg.innerHTML = g;
      const L = P.at(-1)!;
      return { summary: `Standing in ${s.cut} and using ${s.back} years, this rule puts ${end} between ${signed(L.lo)} and ${signed(L.hi)} °C, nine times in ten if its assumptions hold. ${s.show ? `${inside} of the ${P.length} years that followed landed inside the range (${pct(inside / P.length)}). Hollow rings missed. ${inside / P.length < 0.8 ? "The range was too sure of itself, because the assumption behind it was wrong." : "Close to what was promised."}` : "Decide what you expect, then reveal what happened."} A teaching model, not a climate model.`,
        caption: `Forecast from ${s.cut}${s.show ? " and outcome" : ""}, °C`, head: ["Year", "Middle", "Low", "High", ...(s.show ? ["Observed", "Inside"] : [])], rows: P.map((p) => [p.y, signed(p.m), signed(p.lo), signed(p.hi), ...(s.show ? [signed(p.a), p.a >= p.lo && p.a <= p.hi ? "yes" : "no"] : [])]) };
    },
  });
}
function selection(root: HTMLElement) {
  let seed = 7;
  mount(root, {
    label: "Scatter of simulated people by two unrelated qualities, with the selected ones highlighted", height: (w) => Math.min(560, w * 0.95),
    controls: [{ id: "cut", type: "range", label: "Share turned away:", min: 0, max: 95, step: 5, value: 80, fmt: (v) => `${v}%` }, { id: "rule", type: "select", label: "Who gets in", value: "sum", options: [["sum", "High combined score"], ["either", "Excellent at either one"], ["one", "High on talent only"]] }, { id: "again", type: "button", label: "Try new people" }],
    press: (id) => { seed = id === "reset" ? 7 : seed + 1; },
    draw: (s, ui) => {
      const r = S.rng(seed), P = Array.from({ length: 1000 }, () => { const a = S.normal(r), b = S.normal(r); return { a, b, k: 0 }; }); P.forEach((p) => (p.k = s.rule === "sum" ? p.a + p.b : s.rule === "either" ? Math.max(p.a, p.b) : p.a));
      const order = P.map((p) => p.k).sort((a, b) => a - b), th = s.cut === 0 ? -Infinity : order[Math.round((s.cut / 100) * 1000)], IN = P.filter((p) => p.k >= th), ra = S.corr(P.map((p) => p.a), P.map((p) => p.b)), ri = S.corr(IN.map((p) => p.a), IN.map((p) => p.b));
      const x = scaleLinear().domain([-3.6, 3.6]).range([30, ui.W - 12]), y = scaleLinear().domain([-3.6, 3.6]).range([ui.H - 44, 30]);
      let g = ln(30, ui.H - 44, ui.W - 12, ui.H - 44, GREY) + ln(30, 30, 30, ui.H - 44, GREY) + txt(ui.W / 2, ui.H - 14, "Talent, low to high", { a: "middle", c: MUTE }) + `<text transform="translate(18 ${ui.H / 2}) rotate(-90)" text-anchor="middle" fill=MUTE font-size="15">Looks, low to high</text>`;
      g += P.map((p) => (p.k >= th ? dot(x(p.a), y(p.b), 4, EMBER, 0.85) : dot(x(p.a), y(p.b), 2.6, GREY, 0.4))).join("");
      const f = IN.length > 3 ? S.ols(IN.map((p) => p.a), IN.map((p) => p.b)) : null; if (f) { const lo = Math.min(...IN.map((p) => p.a)), hi = Math.max(...IN.map((p) => p.a)); g += ln(x(lo), y(f.at(lo)), x(hi), y(f.at(hi)), INK, 3.5); } ui.svg.innerHTML = g;
      return { summary: `Among all 1,000 simulated people, talent and looks are unrelated (r = ${signed(ra)}). Among the ${IN.length} who got in, r = ${signed(ri)}. ${s.cut === 0 ? "Nobody was turned away, so nothing is distorted." : s.rule === "one" ? "Selecting on one quality alone shrinks its range but does not invent a link." : "The door created the pattern. The people did not."}`,
        caption: "Simulated data, 1,000 people", head: ["Group", "People", "Correlation"], rows: [["Everyone", 1000, signed(ra, 3)], ["Got in", IN.length, signed(ri, 3)]] };
    },
  });
}
function bayes(root: HTMLElement) {
  mount(root, {
    label: "One thousand nights shown as dots: fires, false alarms and quiet nights", height: (w) => (w < 560 ? w * 1.35 : 470),
    controls: [{ id: "base", type: "range", label: "Nights with a real fire:", min: 1, max: 200, step: 1, value: 10, fmt: (v) => `${v} in 1,000` }, { id: "hit", type: "range", label: "Alarm sounds if there is a fire:", min: 50, max: 100, step: 1, value: 95, fmt: (v) => `${v}%` }, { id: "fa", type: "range", label: "Alarm sounds with no fire:", min: 0, max: 30, step: 1, value: 5, fmt: (v) => `${v}%` }, { id: "k", type: "range", label: "Independent alarms sounding:", min: 1, max: 3, step: 1, value: 1 }],
    draw: (s, ui) => {
      const p = s.base / 1000, h = s.hit / 100, f = s.fa / 100, fire = s.base, caught = Math.round(fire * h ** s.k), falseN = Math.round((1000 - fire) * f ** s.k), post = S.posterior(p, h, f, s.k);
      const small = ui.W < 560, cols = small ? 25 : 50, rows = 1000 / cols, top = 34, st = Math.min((ui.W - 8) / cols, (ui.H - top - 44) / rows), kind = (i: number) => (i < caught ? "hit" : i < fire ? "miss" : i < fire + falseN ? "false" : "quiet"); let g = txt(4, 20, "1,000 nights", { w: 620, size: 17 });
      for (let i = 0; i < 1000; i++) { const cx = 4 + ((i % cols) + 0.5) * st, cy = top + (Math.floor(i / cols) + 0.5) * st, k = kind(i), r = st * 0.36; g += k === "hit" ? dot(cx, cy, r, EMBER) : k === "miss" ? `<circle cx="${n1(cx)}" cy="${n1(cy)}" r="${n1(r - 1)}" fill="none" stroke="${EMBER}" stroke-width="2"/>` : k === "false" ? dot(cx, cy, r, INK) : dot(cx, cy, r * 0.55, SOFT); }
      const ly = ui.H - 14, step = ui.W / (small ? 3 : 4.6); g += dot(10, ly - 5, 6, EMBER) + txt(22, ly, "Fire, alarm", { size: 14 }) + dot(10 + step, ly - 5, 6, INK) + txt(22 + step, ly, "False alarm", { size: 14 }) + `<circle cx="${n1(10 + 2 * step)}" cy="${ly - 5}" r="5" fill="none" stroke="${EMBER}" stroke-width="2"/>` + txt(22 + 2 * step, ly, "Missed fire", { size: 14 }); ui.svg.innerHTML = g;
      return { summary: `Before any alarm, the chance of a fire is ${pct(p, 1)}. After ${s.k === 1 ? "one alarm" : `${s.k} independent alarms`}, it is ${pct(post, post > 0.995 && post < 1 ? 2 : 0)}: about ${caught} real fire${caught === 1 ? "" : "s"} among ${caught + falseN} night${caught + falseN === 1 ? "" : "s"} like this one. ${post < 0.5 ? "More likely false than real, but far more likely than before." : "Now a fire is the better bet."} The numbers are invented for teaching. Treat every real alarm as real.`,
        caption: "Whole nights out of 1,000, rounded", head: ["", "Alarm", "No alarm"], rows: [["Fire", caught, fire - caught], ["No fire", falseN, 1000 - fire - falseN]] };
    },
  });
}
const DEMOS: Record<string, (r: HTMLElement) => void> = { "central-limit-theorem": clt, "simpsons-paradox": simpson, "regression-line": regression, "forecast-uncertainty": forecast, "selection-bias": selection, "bayesian-updating": bayes };
const start = (el: HTMLElement) => { try { DEMOS[el.dataset.demo!](el); } catch (e) { el.textContent = "This demonstration could not start in your browser. The explanation below still covers the idea."; console.error(e); } };
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); start(e.target as HTMLElement); } }), { rootMargin: "300px" });
document.querySelectorAll<HTMLElement>("[data-demo]").forEach((e) => io.observe(e));
