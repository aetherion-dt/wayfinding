import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { simulate } from "./simulate.js";

const garages = JSON.parse(readFileSync("garages.json"));
const START = 24,
  EXIT = 5;

test("30 connected car parks, each arrow one step closer to the exit", () => {
  assert.equal(garages.length, 30);
  for (const g of garages) {
    const far = Array(30).fill(Infinity),
      line = [EXIT];
    far[EXIT] = 0;
    for (const i of line)
      for (const j of g.graph[i])
        if (far[j] === Infinity) {
          far[j] = far[i] + 1;
          line.push(j);
        }
    assert.deepEqual(far, g.distance);
    for (let i = 0; i < 30; i++)
      if (i !== EXIT) {
        assert(g.graph[i].includes(g.arrow[i]));
        assert.equal(far[g.arrow[i]], far[i] - 1);
      }
    for (const signs of g.layouts) {
      assert.equal(new Set(signs).size, 5);
      assert(!signs.includes(EXIT));
    }
  }
});
test("the browser walks the same 27,000 routes as Python", () => {
  for (const g of garages)
    g.rows.forEach((row, k) => {
      const signs = g.layouts[k % 3],
        rule = Math.floor(k / 3);
      const { runs, ...sums } = simulate(g, signs, rule);
      assert.deepEqual(sums, row);
      runs.forEach(([path, wrong, extra], t) => {
        const seen = new Set(
          signs.flatMap((id, slot) =>
            rule === 1 && slot === t % 5 ? [] : g.view[id],
          ),
        );
        assert.equal(path[0], START);
        assert(path.at(-1) === EXIT || path.length === 25);
        let turns = 0;
        for (let i = 1; i < path.length; i++) {
          assert(g.graph[path[i - 1]].includes(path[i]));
          if (seen.has(path[i - 1]))
            assert.equal(path[i], g.arrow[path[i - 1]]);
          turns += g.distance[path[i]] > g.distance[path[i - 1]];
        }
        assert.equal(wrong, turns);
        assert.equal(
          extra,
          path.at(-1) === EXIT
            ? (path.length - 1 - g.distance[START]) * 8
            : null,
        );
      });
    });
});
test("200 random placements on the ten evaluation car parks", () => {
  const all = garages.slice(20).flatMap((g) =>
    g.controls.map((c) => {
      assert.equal(new Set(c.signs).size, 5);
      assert.equal(simulate(g, c.signs, 0).miss, c.miss);
      return c.miss;
    }),
  );
  assert.equal(all.length, 200);
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  assert.equal(mean(all), 42.925);
  const lost = [0, 1, 2].map((k) =>
    mean(garages.slice(20).map((g) => g.rows[k].miss)),
  );
  assert.deepEqual(lost, [41.5, 21.6, 6.3]);
});
