import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { extract, network, route } from "./building-core.js";
import {
  accessibleRoute,
  filterGraph,
  defaultDesk,
  itinerary,
  readTrip,
} from "./mobility.js";
import { compare, defaults, board } from "./journey.js";
import { exitStudy, exitDefaults, garageQueue } from "./return-trip.js";

const W = createRequire(import.meta.url)("web-ifc"),
  api = new W.IfcAPI();
await api.Init();
const pieces = await extract(W, api, readFileSync("example.ifc"));
const g = network(pieces);
const start = g.nearest(0, [g.x0 + g.w * 0.08, g.z0 + g.h * 0.88]),
  end = g.nearest(2, [g.x0 + g.w * 0.92, g.z0 + g.h * 0.12]);
const profile = { width: 1.2, sill: 0, door: 1.3, outage: false };
const solve = (opts) => route(filterGraph(g, opts), start, end);
const chosen = solve(profile);
const trip = itinerary(g, chosen, defaultDesk(chosen), profile, true);
test("actual IFC distances, rerouting, physical exclusions, outage fallback", () => {
  assert.equal(solve({}).walk, 46);
  assert.equal(chosen.walk, 58);
  assert.equal(solve({ ...profile, width: 0.9 }).walk, 46);
  assert.equal(solve({ ...profile, door: 0.95 }), null);
  assert.equal(solve({ ...profile, sill: 35 }), null);
  assert.equal(solve({ ...profile, slope: 10 }), null);
  assert.equal(solve({ ...profile, outage: true }), null);
  assert(solve({ outage: true }).steps.some((e) => e.kind === "stairs"));
  assert(!chosen.steps.some((e) => e.kind === "stairs"));
  assert.equal(solve({ ...profile, sill: 20 }).walk, 58);
});
test("transfer strips XY, keeps all distances and separates the two rides at reception", () => {
  assert.equal(trip.walk, 58);
  assert.deepEqual(
    trip.legs.map((l) => l.metres),
    [31, 0, 0, 27],
  );
  assert.deepEqual(
    trip.legs.map((l) => l.rise),
    [0, 4, 4, 0],
  );
  assert.deepEqual(readTrip(JSON.stringify(trip)), trip);
  assert(!JSON.stringify(trip).includes("path"));
  assert.equal(readTrip(JSON.stringify({ ...trip, walk: 1 })), null);
  const plain = itinerary(g, chosen, 0, profile, true);
  assert.equal(plain.legs.filter((l) => l.kind === "lift").length, 1);
  assert.equal(plain.legs[1].rise, 8);
  assert.equal(plain.walk, 58);
  assert.throws(() => itinerary(g, null, 0, profile, true));
});
test("every visitor walks the imported distance or stops at reception", () => {
  for (const m of compare({ trip, units: 2, pace: 0.9 })) {
    for (const v of m.rows) {
      const moves = v.events.filter((e) => e.key === "walk");
      const horizontal = moves.reduce(
        (n, e) => n + (e.end - e.start) * v.speed,
        0,
      );
      const early = ["denied", "timeout"].includes(v.outcome);
      assert(Math.abs(horizontal - (early ? 31 : 58)) < 1e-6);
      assert.equal(
        v.events.filter((e) => e.key === "ride").length,
        early ? 1 : 2,
      );
    }
  }
});
test("capacity rounds down within each car and keeps each party together", () => {
  for (const [before, policy, units, capacity] of [
    [true, "pass", 3, 2],
    [false, "pass", 3, 4],
    [false, "split", 2, 3],
  ]) {
    const parties = Array.from({ length: 16 }, (_, id) => ({ id, t: 0 }));
    board(parties, { before }, policy, { units });
    assert.equal(
      parties.filter((r) => r.departure === parties[0].departure).length,
      capacity,
    );
  }
});
test("FCFS departure curve matches hand calculation, exceeds capacity only while strictly above it", () => {
  const cars = [0, 0, 0, 0].map((ready, id) => ({ id, ready }));
  const one = garageQueue(cars, { lanes: 1, service: 10, ramp: 1 });
  assert.deepEqual(
    one.vehicles.map((c) => c.exit),
    [10, 20, 30, 40],
  );
  assert.deepEqual(
    [one.peak, one.episodes, one.overflow, one.p90],
    [3, 1, 20, 40],
  );
  const two = garageQueue(cars, { lanes: 2, service: 10, ramp: 2 });
  assert.deepEqual(
    [two.peak, two.episodes, two.overflow, two.p90],
    [2, 0, 0, 20],
  );
  assert.equal(
    garageQueue(
      [
        { id: 1, ready: 0 },
        { id: 2, ready: 10 },
      ],
      { lanes: 1, service: 10, ramp: 1 },
    ).peak,
    0,
  );
});
test("all vehicles return, denied visitors leave early and queue area equals cumulative waiting", () => {
  for (const cfg of [
    defaults,
    { ...defaults, trip, units: 3 },
    { ...defaults, access: "denied" },
  ]) {
    for (const m of compare(cfg)) {
      const { selected, extra } = exitStudy(m, cfg, exitDefaults);
      assert.equal(selected.vehicles.length, 240);
      assert.equal(new Set(selected.vehicles.map((c) => c.id)).size, 240);
      assert.equal(
        selected.vehicles.filter((c) => c.early).length,
        m.summary.denied + m.summary.timeout,
      );
      assert.deepEqual(
        selected.vehicles.map((c) => c.ready),
        extra.vehicles.map((c) => c.ready),
      );
      for (const r of [selected, extra]) {
        let total = 0;
        const lanes = Array(r.lanes).fill(0);
        for (const c of r.vehicles) {
          assert(c.start >= lanes[c.lane - 1] && c.start >= c.ready);
          assert(c.ready >= c.release && c.release >= m.rows[c.id].t);
          if (c.early) assert.equal(c.release, m.rows[c.id].t);
          total += c.wait;
          lanes[c.lane - 1] = c.exit;
        }
        const area = r.series
          .slice(1)
          .reduce((s, [t], i) => s + (t - r.series[i][0]) * r.series[i][1], 0);
        assert(Math.abs(total - area) < 1e-5);
        assert.equal(r.series.at(-1)[1], 0);
      }
      assert(extra.p90 <= selected.p90);
    }
  }
});
test("restricted turn circle preserves straight travel and blocks a right-angle turn", () => {
  const nodes = [
    [0, 0],
    [1, 0],
    [2, 0],
    [1, 1],
  ].map((p) => ({ p, f: 0 }));
  const adj = [[1], [0, 2, 3], [1], [1]].map((list) =>
    list.map((to) => ({ to, cost: 1, kind: "walk" })),
  );
  const graph = {
    nodes,
    adj,
    levels: [
      {
        walls: [
          [
            [0.9, -0.6],
            [1.1, -0.6],
          ],
        ],
      },
    ],
    step: 1,
  };
  const p = { ...profile, width: 0.9, turn: 1.5 };
  assert.equal(accessibleRoute(graph, 0, 3, "all", p), null);
  assert.deepEqual(accessibleRoute(graph, 0, 2, "all", p).path, [0, 1, 2]);
  assert.deepEqual(
    accessibleRoute(graph, 0, 3, "all", { ...p, turn: 0 }).path,
    [0, 1, 3],
  );
  const north = accessibleRoute(graph, 3, 1, "all", p);
  assert.equal(north.walk, 1);
});

test("grid sensitivity for a 1.5 m turning disk on the synthetic fixture", () => {
  const opts = { ...profile, turn: 1.5 };
  assert.equal(accessibleRoute(g, start, end, "all", opts), null);
  const fine = network(pieces, 0.5);
  const a = fine.nearest(0, [fine.x0 + fine.w * 0.08, fine.z0 + fine.h * 0.88]);
  const b = fine.nearest(2, [fine.x0 + fine.w * 0.92, fine.z0 + fine.h * 0.12]);
  assert.equal(accessibleRoute(fine, a, b, "all", opts).walk, 48);
});
