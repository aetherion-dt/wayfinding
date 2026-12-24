import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { arrange, blocked, build, dxf, dxfInfo, simulate } from "./geometry.js";
const atrium = JSON.parse(readFileSync("atrium.json"));
const cad = readFileSync("gallery.dxf", "utf8");
const gallery = dxf(cad, 0.001, "WALL", 2).plan;
test("DXF units, origin, Y reversal and closed boundary", () => {
  assert.deepEqual(gallery.size, [24, 16]);
  assert.deepEqual(gallery.walls[3], [
    [0, 0],
    [0, 16],
  ]);
  assert.deepEqual(gallery.walls[4], [
    [6, 16],
    [6, 6],
  ]);
  assert.throws(() => dxf(cad, 1, "WALL", 2));
  assert.throws(() => dxf(cad, 0.001, "TEXT", 2));
  assert.throws(() => dxf(cad.replace("90\n4", "42\n1\n90\n4"), 0.001, "", 2));
  assert.throws(() => build({ ...gallery, step: 0.01 }));
});
test("a DXF names its own unit and the layers that hold lines", () => {
  assert.deepEqual(dxfInfo(cad), { scale: 0.001, layers: { WALL: 6 } });
  const metres = cad.replace("$INSUNITS\n70\n4", "$INSUNITS\n70\n6");
  assert.equal(dxfInfo(metres).scale, 1);
  assert.equal(dxfInfo(cad.replace("$INSUNITS", "$OTHER")).scale, null);
});
test("signs that are already up stay where they are", () => {
  const m = build(atrium),
    mine = arrange(m, 6).base.slice(0, 4);
  const more = arrange(m, 7, mine).chosen;
  assert.deepEqual(more.slice(0, 4), mine);
  assert.equal(new Set(more).size, 7);
  assert(!more.includes(m.goal));
  assert.deepEqual(arrange(m, 2, mine).chosen, mine.slice(0, 2));
  const ten = arrange(m, 10, mine).chosen;
  assert(simulate(m, ten).miss < simulate(m, mine).miss);
});
test("each count of signs is the start of the next larger one", () => {
  const m = build(atrium),
    all = arrange(m, 15).chosen;
  for (const n of [1, 6, 7])
    assert.deepEqual(arrange(m, n).chosen, all.slice(0, n));
  const lost = all.map((_, i) => simulate(m, all.slice(0, i + 1)).miss);
  // Signs work as a chain: five are nearly useless here, seven are enough.
  assert.deepEqual(lost.slice(0, 8), [92, 90, 96, 76, 79, 14, 0, 0]);
});
test("walls, clearance, disconnection and solid column interiors", () => {
  const wall = [
    [
      [5, 0],
      [5, 10],
    ],
  ];
  assert(blocked([2, 2], [7, 2], wall));
  assert(blocked([4.7, 3], [4.7, 7], wall));
  assert(!blocked([4, 3], [4, 7], wall));
  assert(!blocked([5, 11], [5, 12], wall));
  assert.throws(() =>
    build({ size: [10, 10], walls: wall, start: [1, 1], goal: [9, 9] }),
  );
  let p = build({ size: [10, 10], walls: [], pillars: [[5, 5, 3]] });
  assert(!p.points.some(([x, z]) => x === 5 && z === 5));
});
for (const [name, plan] of Object.entries({ atrium, gallery })) {
  test(name + " paired trials, shortest paths and sign visibility", () => {
    const m = build(plan),
      { base, chosen } = arrange(m, 6);
    assert.equal(m.dist[m.start], name === "atrium" ? 22 : 24);
    assert.equal(new Set(chosen).size, 6);
    for (const i of m.pool) {
      if (i !== m.goal) assert.equal(m.dist[m.next[i]], m.dist[i] - 1);
      for (const j of m.edges[i]) {
        assert(m.edges[j].includes(i));
        assert(!blocked(m.points[i], m.points[j], m.barriers));
      }
      for (const k of m.coverage[i]) {
        assert(m.dist[k] >= m.dist[i]);
        assert(!blocked(m.points[k], m.points[i], m.barriers));
      }
    }
    for (const signs of [base, chosen]) {
      const r = simulate(m, signs),
        covered = new Set(signs.flatMap((i) => m.coverage[i]));
      assert.deepEqual(r, simulate(m, signs));
      assert.equal(r.paths.length, 100);
      assert.equal(
        r.traffic.reduce((a, b) => a + b),
        r.paths.flat().length,
      );
      let wrong = 0;
      for (const path of r.paths) {
        assert.equal(path[0], m.start);
        assert(path.at(-1) === m.goal || path.length === r.limit + 1);
        for (let t = 1; t < path.length; t++) {
          const i = path[t - 1],
            j = path[t];
          assert(m.edges[i].includes(j));
          if (covered.has(i)) assert.equal(j, m.next[i]);
          wrong += m.dist[i] < m.dist[j];
        }
      }
      assert.equal(wrong / 100, r.wrong);
    }
  });
}
