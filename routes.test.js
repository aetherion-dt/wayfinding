import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extract, network } from "./building-core.js";
import { directions } from "./directions.js";
import { explain, roomAt, roomPoint, survey } from "./mobility.js";
import { pack, unpack } from "./model-file.js";

const saved = JSON.parse(readFileSync("office.json"));
const g = network(unpack(saved));
const room = (name, floor) =>
  g.meta.spaces.find(
    (s) => s.description === name && (floor == null || s.f === floor - 1),
  );
const entrance = roomPoint(g, room("Main entrance"));
const to = (name, profile = {}, policy = "all") =>
  explain(g, entrance, { room: room(name).index }, policy, profile);
const wheels = { width: 0.9 };
const doorsOn = (r) => r.steps.flatMap((e) => e.doors ?? []);

test("the saved sample matches the IFC file it came from", async () => {
  const W = createRequire(import.meta.url)("web-ifc"),
    api = new W.IfcAPI();
  await api.Init();
  const pieces = await extract(W, api, readFileSync("office.ifc"));
  assert.deepEqual(JSON.parse(JSON.stringify(pack(pieces))), saved);
  const read = network(pieces);
  assert.deepEqual(read.adj, g.adj);
  assert.equal(g.levels.length, 3);
  assert.ok(g.meta.doors.every((d) => d.mapped && d.adjacent));
  assert.equal(new Set(g.nodes.map((_, i) => roomAt(g, i))).size, 43);
});

test("the same trip on foot, on wheels and with the lift out of service", () => {
  const foot = to("Boardroom").result,
    chair = to("Boardroom", wheels);
  // By hand: 3 + 14 m to the stairs, then 5 + 6 + 1 m to the near door.
  assert.equal(foot.walk, 29);
  assert.ok(foot.steps.some((e) => e.kind === "stairs"));
  // 7 + 11 m to the lift, then 3 + 21 + 2 m along the middle of the corridor.
  assert.equal(chair.result.walk, 44);
  assert.ok(!chair.result.steps.some((e) => e.kind === "stairs"));
  // The direct door is 0.80 m, so the trip goes round through the foyer.
  assert.ok(doorsOn(foot).includes(24) && !doorsOn(chair.result).includes(24));
  assert.deepEqual(chair.shortcut.issues, [
    { type: "narrow", door: 24, value: 0.8 },
  ]);
  assert.equal(chair.shortcut.saves, 5);
  const broken = to("Boardroom", { ...wheels, outage: true });
  assert.equal(broken.result, null);
  assert.deepEqual(broken.barriers, [{ type: "lift" }]);
  assert.equal(to("Boardroom", { outage: true }).result.walk, 29);
});

test("a closed door, an unmeasured door and a staff area each say why", () => {
  assert.deepEqual(to("Meeting room 302", { closed: [35] }).barriers, [
    { type: "closed", door: 35 },
  ]);
  assert.deepEqual(to("Kitchen", wheels).barriers, [
    { type: "unknown", door: 20 },
  ]);
  assert.equal(to("Kitchen").result.walk, 28);
  assert.equal(
    to("Kitchen", { ...wheels, doorEdits: { 20: 0.92 } }).barriers.length,
    0,
  );
  const goods = to("Goods in");
  assert.deepEqual(
    goods.barriers.map((b) => g.meta.spaces[b.room - 1].description),
    ["Robot bay", "Goods in"],
  );
  assert.ok(to("Goods in", { staff: true }).result);
  assert.equal(to("Boardroom", { width: 1.2 }).barriers[0].type, "narrow");
});

test("closing a door used by a route never shortens it", () => {
  for (const profile of [{}, wheels, { staff: true }])
    for (const name of ["Cafe", "Boardroom", "Meeting room 305"]) {
      const before = to(name, profile).result;
      for (const door of doorsOn(before ?? { steps: [] })) {
        const after = to(name, { ...profile, closed: [door] });
        assert.ok(after.result || after.barriers.length);
        if (after.result) {
          assert.ok(after.result.cost >= before.cost - 1e-9);
          assert.ok(!doorsOn(after.result).includes(door));
        }
      }
    }
});

test("directions keep every metre and name the turns", () => {
  const { result } = to("Boardroom");
  const legs = directions(g, result);
  assert.equal(
    legs.reduce((n, l) => n + l.metres, 0),
    result.walk,
  );
  assert.deepEqual(
    legs.map((l) => (l.kind === "walk" ? l.turn : l.kind + l.toFloor)),
    ["start", "left", "right", "stairs2", "exit", "right", "right"],
  );
  assert.equal(legs[0].start, 0);
  assert.equal(legs.at(-1).end, result.steps.length);
  legs.slice(1).forEach((l, i) => assert.equal(l.start, legs[i].end));
  assert.equal(g.meta.spaces[legs.at(-1).rooms.at(-1) - 1].name, "301");
});

test("the survey agrees with single routes and separates unknown from closed", () => {
  const rows = survey(g, entrance, "all", wheels);
  assert.equal(rows.length, 43);
  for (const row of rows) {
    const one = explain(g, entrance, { room: row.room }, "all", wheels);
    assert.equal(row.walk, one.result?.walk ?? null);
  }
  const of = (name) => rows.find((r) => r.room === room(name).index);
  assert.deepEqual([of("Boardroom").walk, of("Boardroom").onFoot], [44, 29]);
  assert.equal(of("Kitchen").barriers[0].type, "unknown");
  assert.equal(of("Store").barriers[0].type, "room");
});
