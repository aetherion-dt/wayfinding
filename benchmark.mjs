import { readFileSync } from "node:fs";
import { build, arrange, simulate, dxf } from "./geometry.js";
const cases = {
  atrium: JSON.parse(readFileSync("atrium.json")),
  gallery: dxf(readFileSync("gallery.dxf", "utf8"), 0.001, "WALL", 2).plan,
};
for (const [name, plan] of Object.entries(cases)) {
  const m = build(plan);
  const { base, chosen } = arrange(m, 6);
  const results = [base, chosen].map((s) => {
    const { miss, wrong, extra } = simulate(m, s);
    return { miss, wrong, extra };
  });
  console.log(name, results);
  // Test the same installed signs from different origins by rebuilding for each origin.
  const starts = m.pool.filter((i) => m.dist[i] >= 6).sort((a, b) => a - b);
  let improved = 0,
    tied = 0,
    worse = 0,
    n = 0,
    sum = [0, 0],
    example;
  for (const id of starts) {
    const other = build({
      ...plan,
      start: m.points[id],
      goal: m.points[m.goal],
    });
    const misses = [base, chosen].map((s, k) => {
      const r = simulate(other, s, 5000 + 100 * n);
      sum[k] += r.miss;
      return r.miss;
    });
    n++;
    if (misses[0] > misses[1]) improved++;
    else if (misses[0] === misses[1]) tied++;
    else {
      worse++;
      example ??= { start: m.points[id], misses };
    }
  }
  console.log({
    n,
    averageMiss: sum.map((v) => +(v / n).toFixed(2)),
    improved,
    tied,
    worse,
    example,
  });
}
