/** Archive filtering. The full list is in the page, so it works without JavaScript too. */
export function match(hay: string, q: string) { return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w)); }
export function snippet(hay: string, q: string) { const w = q.toLowerCase().split(/\s+/).filter(Boolean)[0]; const i = w ? hay.indexOf(w) : -1; if (i < 0) return ""; const a = Math.max(0, i - 50), b = Math.min(hay.length, i + 70); return (a ? "…" : "") + hay.slice(a, b).trim() + (b < hay.length ? "…" : ""); }
if (typeof document !== "undefined") {
  const f = document.querySelector<HTMLFormElement>("[data-search]");
  if (f) {
    const li = [...document.querySelectorAll<HTMLElement>(".al li")], count = document.querySelector("[data-count]")!, none = document.querySelector<HTMLElement>("[data-none]")!, get = (n: string) => (f.elements.namedItem(n) as HTMLInputElement);
    const p = new URLSearchParams(location.search); for (const k of ["q", "k", "s", "t"]) if (p.get(k)) get(k).value = p.get(k)!;
    const run = () => { const [q, k, s, t] = ["q", "k", "s", "t"].map((n) => get(n).value.trim()); let n = 0;
      li.forEach((e) => { const on = (!k || e.dataset.k === k) && (!s || e.dataset.s === s) && (!t || e.dataset.t!.split(" ").includes(t)) && match(e.dataset.x!, q); e.hidden = !on; if (on) n++; const h = e.querySelector<HTMLElement>(".hit")!, seen = (e.querySelector("h3")!.textContent! + e.querySelector("p")!.textContent!).toLowerCase(); const sn = q && !match(seen, q) ? snippet(e.dataset.x!, q) : ""; h.hidden = !sn; h.textContent = sn && `Found in the text: ${sn}`; });
      count.textContent = `${n} piece${n === 1 ? "" : "s"}`; none.hidden = n > 0; const u = new URLSearchParams([["q", q], ["k", k], ["s", s], ["t", t]].filter(([, v]) => v)); history.replaceState(null, "", u.size ? `?${u}` : location.pathname); };
    f.addEventListener("input", run); f.addEventListener("submit", (e) => e.preventDefault()); document.querySelector("[data-clear]")!.addEventListener("click", () => { f.reset(); for (const k of ["q", "k", "s", "t"]) get(k).value = ""; run(); get("q").focus(); }); run();
  }
}
