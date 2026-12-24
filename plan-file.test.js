import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { network } from "./building-core.js";
import { dispatch, place } from "./fleet.js";
import { explain, survey } from "./mobility.js";
import { unpack } from "./model-file.js";
import { readPlan } from "./plan-file.js";

// The sample that Floorplan Engine publishes with its description of the file.
const clinic = () => JSON.parse(readFileSync("clinic.json", "utf8"));
const open = (plan) => network(unpack(readPlan(JSON.stringify(plan))));
const names = ["Reception", "Waiting room", "Treatment 1", "Corridor"].concat([
  "Treatment 2",
  "Toilet",
  "Staff room",
  "Storage",
]);

test("a drawn plan gives the same rooms and reasons as where it was drawn", () => {
  const g = open(clinic());
  assert.deepEqual(
    g.meta.spaces.map((s) => s.name),
    names,
  );
  assert.ok(g.meta.doors.every((d) => d.mapped && d.adjacent));
  assert.deepEqual([g.step, g.meta.plan.moved], [0.5, 0]);
  const closed = (profile) =>
    survey(g, { room: 1 }, "all", profile)
      .filter((r) => r.walk == null)
      .map((r) => [names[r.room - 1], r.barriers.map((b) => b.type + b.door)]);
  assert.deepEqual(closed({}), []);
  assert.deepEqual(closed({ width: 0.9 }), [
    ["Toilet", ["narrow6"]],
    ["Storage", ["step8"]],
  ]);
  const doors = (to) =>
    explain(g, { room: 1 }, { room: to }, "all", {}).result.steps.flatMap(
      (e) => e.doors ?? [],
    );
  assert.deepEqual(doors(3), [2, 3, 4], "no door counts twice");
});

test("unknown stays unknown, and closed and steep doors are kept", () => {
  const plan = clinic();
  delete plan.doors[5].widthMm;
  plan.doors[6].slopePct = 9;
  plan.doors[4].closed = true;
  const g = open(plan);
  const why = (room, profile) =>
    explain(g, { room: 4 }, { room }, "all", profile).barriers;
  assert.deepEqual(why(6, { width: 0.9 }), [{ type: "unknown", door: 6 }]);
  assert.deepEqual(why(7, { width: 0.9 })[0].type, "steep");
  assert.equal(g.meta.doors[4].closed, true);
  assert.ok(explain(g, { room: 4 }, { room: 6 }, "all", {}).result);
});

test("doors between the grid lines move along their wall and stay in it", () => {
  const plan = clinic();
  plan.doors[0].x += 130;
  plan.doors[4].x -= 210;
  plan.doors[8].y += 180;
  const g = open(plan);
  assert.equal(g.meta.plan.moved, 3);
  assert.ok(g.meta.plan.most <= 0.25);
  plan.doors.forEach((d, i) => {
    const [x, z] = g.meta.doors[i].center;
    assert.ok(Math.hypot(x - d.x / 1000, z - d.y / 1000) <= 0.25 + 1e-6);
    assert.ok(
      Math.min(Math.abs(x - d.x / 1000), Math.abs(z - d.y / 1000)) < 1e-6,
    );
  });
  assert.ok(g.meta.doors.every((d) => d.mapped));
});

test("a drawing with a fault is refused by name", () => {
  const say = (change) => {
    const plan = clinic();
    change(plan);
    try {
      open(plan);
    } catch (e) {
      return e.message;
    }
  };
  assert.match(
    say((p) => (p.doors[5].y -= 300)),
    /door 6|문 6|ドア6/,
  );
  assert.match(
    say((p) => (p.rooms[6].x = null)),
    /Staff room/,
  );
  assert.match(
    say((p) => (p.rooms[5].x -= 40)),
    /Treatment 2.*Toilet/,
  );
  assert.match(
    say((p) => (p.schema = "floorplan/2")),
    /Floorplan Engine/,
  );
});

test("robots on the finer grid keep one metre apart, whatever room they park in", () => {
  const g = open(clinic());
  for (const home of [1, 2, 3, 5, 6, 7, 8]) {
    const { floor, robots, after, end } = dispatch(
      g,
      [
        { kind: "delivery", from: 1, to: 5 },
        { kind: "delivery", from: 8, to: 3 },
        { kind: "patrol", rooms: [2, 7, 6] },
        { kind: "cleaning", room: 4 },
        { kind: "delivery", from: 3, to: 1 },
        { kind: "patrol", rooms: [5, 2] },
      ],
      { home },
    );
    assert.ok(
      robots.every((r) => r.done),
      names[home - 1],
    );
    assert.equal(after.length, 0);
    for (let t = 0; t <= end; t += 0.25) {
      const at = robots.map((r) => place(floor, r.plan, t).p);
      at.forEach((p, i) =>
        at
          .slice(i + 1)
          .forEach((q) =>
            assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > 1 - 1e-6),
          ),
      );
    }
  }
});
