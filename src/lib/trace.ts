/** Shape of the evidence line: one pluck per spoken line, so the wave is the narration's own rhythm. */
export function tracePath(lines: { start: number; end: number; text: string }[], duration: number, w = 1000, h = 64) {
  const mid = h / 2, pts: string[] = [], n = 700;
  let j = 0;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * duration;
    while (j < lines.length - 1 && t > lines[j].end) j++;
    const l = lines[j];
    let y = 0;
    if (l && t >= l.start && t <= l.end) {
      const p = (t - l.start) / (l.end - l.start), amp = Math.sin(Math.PI * p) ** 0.6 * (1 - 0.55 * p);
      y = amp * Math.sin(2 * Math.PI * (t - l.start) * (1.1 + (l.text.length % 7) / 7)) * (mid - 6);
    }
    pts.push(`${((i / n) * w).toFixed(1)} ${(mid - y).toFixed(1)}`);
  }
  return "M" + pts.join("L");
}
