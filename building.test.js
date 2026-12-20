import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extract, network, route } from "./building-core.js";
import { blocked } from "./geometry.js";
const W = createRequire(import.meta.url)("web-ifc");
const api = new W.IfcAPI();
await api.Init();
const pieces = await extract(W, api, readFileSync("example.ifc"));
const g = network(pieces);
const first = g.nearest(0, [g.x0 + g.w * 0.08, g.z0 + g.h * 0.88]),
  last = g.nearest(2, [g.x0 + g.w * 0.92, g.z0 + g.h * 0.12]);
test("three slabs, walls and two distinct connector types", () => {
  assert.equal(g.levels.length, 3);
  assert.equal(g.nodes.length, 1524);
  assert.equal(g.links.length, 4);
  for (const [i, edges] of g.adj.entries()) {
    for (const { to, cost, kind } of edges) {
      assert(
        g.adj[to].some((e) => e.to === i && e.cost === cost && e.kind === kind),
      );
      const a = g.nodes[i],
        b = g.nodes[to];
      if (kind === "walk") {
        assert.equal(a.f, b.f);
        assert(!blocked(a.p, b.p, g.levels[a.f].walls, 0.28));
      } else assert.notEqual(a.f, b.f);
    }
  }
});
test("mode filters, disconnected floor and manual link", () => {
  const noLifts = network(pieces.filter((p) => p.kind !== "lift"));
  assert.equal(route(noLifts, first, last, "lift"), null);
  noLifts.connect(first, last, "lift");
  assert.deepEqual(route(noLifts, first, last, "lift").path, [first, last]);
  assert.throws(() => noLifts.connect(first, first, "stairs"));
  assert.throws(() => network([]));
  assert.throws(() => network(pieces, 0));
});
test("compare route cost against independent repeated edge relaxation", () => {
  for (const policy of ["all", "stairs", "lift"]) {
    const costs = g.nodes.map(() => Infinity);
    costs[first] = 0;
    for (let iteration = 0; iteration < g.nodes.length; iteration++) {
      let changed = false;
      g.adj.forEach((edges, i) => {
        for (const e of edges) {
          if (policy !== "all" && e.kind !== "walk" && e.kind !== policy)
            continue;
          if (costs[e.to] > costs[i] + e.cost) {
            costs[e.to] = costs[i] + e.cost;
            changed = true;
          }
        }
      });
      if (!changed) break;
    }
    for (const goal of [
      last,
      ...g.nodes.map((_, i) => i).filter((i) => i % 97 === 0),
    ]) {
      const r = route(g, first, goal, policy);
      assert.equal(r?.cost ?? Infinity, costs[goal]);
      if (r) {
        assert.equal(
          r.steps.reduce((acc, s) => acc + s.cost, 0),
          r.cost,
        );
        assert(
          r.steps.every(
            (s) => policy === "all" || s.kind === "walk" || s.kind === policy,
          ),
        );
      }
    }
  }
});
