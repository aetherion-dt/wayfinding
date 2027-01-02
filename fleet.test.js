import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { network } from "./building-core.js";
import { roomAt } from "./mobility.js";
import { unpack } from "./model-file.js";
import { cornerExperiment, dispatch, floorFor, meetings, place, schedule } from "./fleet.js";

const g = network(unpack(JSON.parse(readFileSync("office.json"))));
// By name, or by number where several rooms share a name.
const room = (name) =>
  g.meta.spaces.find((s) => s.name === name || s.description === name).index;
const home = room("Robot bay");
const jobs = [
  { kind: "delivery", from: room("Goods in"), to: room("307") },
  { kind: "delivery", from: room("Goods in"), to: room("204") },
  {
    kind: "patrol",
    rooms: [room("Foyer"), room("310"), room("209")],
  },
  { kind: "cleaning", room: room("Corridor") },
];

// Walk the timetable second by second without using the planner's own checks.
function replay(result) {
  const { floor, robots } = result;
  const last = new Map();
  const end = Math.ceil(result.end / floor.tick);
  for (let t = 0; t <= end; t++)
    robots.forEach((r, id) => {
      if (!r.done) return;
      const v = r.plan.visits.find((v) => v.in <= t && t <= v.out);
      if (!v) {
        assert.ok(
          r.plan.rides.some((x) => x.depart < t && t < x.arrive),
          `robot ${id} is nowhere at ${t}`,
        );
        return;
      }
      const seen = last.get(v.node);
      if (seen && seen.id !== id)
        assert.ok(t - seen.t >= 2, `robots ${id} and ${seen.id} meet at ${t}`);
      last.set(v.node, { id, t });
    });
  for (const r of robots.filter((r) => r.done)) {
    r.plan.visits.slice(1).forEach((v, i) => {
      const from = r.plan.visits[i];
      assert.ok(from.out >= from.ready && v.in > from.out);
      if (v.in === from.out + 1)
        assert.ok(floor.moves[from.node].includes(v.node));
      else
        assert.ok(
          r.plan.rides.some(
            (x) =>
              x.depart === from.out && x.arrive === v.in && x.to === v.node,
          ),
        );
    });
    const done = r.plan.visits.flatMap((v) => v.stops.map((s) => s.index));
    assert.deepEqual(
      done,
      r.stops.map((_, i) => i),
    );
  }
  const rides = robots.flatMap((r) => r.plan?.rides ?? []);
  for (const a of rides)
    for (const b of rides)
      if (a !== b && a.shaft === b.shaft && a.depart <= b.depart)
        assert.ok(b.depart - a.arrive > floor.shafts[a.shaft].recall);
}

test("four robots share corridors and one lift without meeting", () => {
  const result = dispatch(g, jobs, { home });
  assert.ok(result.robots.every((r) => r.done));
  assert.ok(result.before.length > 0);
  assert.equal(result.after.length, 0);
  replay(result);
  // The first robot in the list never waits for the others.
  assert.equal(result.robots[0].delay, 0);
  assert.ok(result.robots.every((r) => r.delay >= 0));
  assert.ok(result.end >= result.endAlone);
  // Every wait names the robot and the place it is waiting for.
  const waits = result.robots.flatMap((r) => r.waits);
  assert.ok(waits.length);
  assert.ok(waits.every((w) => w.cause && w.seconds > 0));
});

test("priority changes who waits, not who arrives", () => {
  for (const order of [
    [0, 1, 2, 3],
    [3, 2, 1, 0],
    [2, 0, 3, 1],
    [1, 3, 0, 2],
  ]) {
    const result = dispatch(
      g,
      order.map((i) => jobs[i]),
      { home },
    );
    assert.ok(result.robots.every((r) => r.done));
    assert.equal(result.robots[0].delay, 0);
    assert.equal(result.after.length, 0);
    replay(result);
  }
});

test("adding a robot at the end leaves earlier timetables alone", () => {
  const few = dispatch(g, jobs.slice(0, 2), { home });
  const more = dispatch(g, jobs.slice(0, 3), { home });
  // Parking places depend on the number of robots, so compare with it fixed.
  const floor = floorFor(g, { width: 0.6 });
  const fixed = more.robots.map(({ dock, stops }) => ({ dock, stops }));
  const two = schedule(floor, fixed.slice(0, 2)),
    three = schedule(floor, fixed);
  assert.equal(two.plans[0].finish, three.plans[0].finish);
  assert.ok(few.robots.every((r) => r.done));
});

test("a stopped lift strands upper-floor work and says why", () => {
  const result = dispatch(g, jobs, { home, outage: true });
  assert.deepEqual(
    result.robots.map((r) => r.done === true),
    [false, false, false, true],
  );
  assert.deepEqual(result.robots[0].barriers, [{ type: "lift" }]);
  replay(result);
});

test("a wide robot is held back by the door that is too narrow", () => {
  const job = [
    { kind: "delivery", from: room("Goods in"), to: room("Boardroom") },
  ];
  const wide = dispatch(g, job, { home, width: 0.9 }).robots[0];
  const slim = dispatch(g, job, { home, width: 0.6 }).robots[0];
  assert.ok(wide.done && slim.done);
  // 0.80 m direct door against the 1.10 m foyer door.
  assert.ok(wide.metres > slim.metres);
  const shut = dispatch(g, job, { home, width: 0.9, closed: [23] }).robots[0];
  assert.equal(shut.done, undefined === shut.done ? undefined : false);
  assert.ok(shut.barriers.length);
});

test("cleaning visits every reachable cell of the area once", () => {
  const { robots } = dispatch(g, [jobs[3]], { home });
  const cells = robots[0].stops.slice(0, -1).map((s) => s.node);
  const area = g.nodes.flatMap((_, i) =>
    roomAt(g, i) === jobs[3].room ? [i] : [],
  );
  assert.equal(new Set(cells).size, cells.length);
  assert.deepEqual([...cells].sort(), [...area].sort());
});

test("drawn positions stay on the timetable", () => {
  const { floor, robots, end } = dispatch(g, jobs, { home });
  for (const r of robots) {
    const start = place(floor, r.plan, 0),
      finish = place(floor, r.plan, end + 1);
    assert.deepEqual(start.p, g.nodes[r.dock].p);
    assert.deepEqual(finish.p, g.nodes[r.dock].p);
    let before = start;
    for (let t = 0; t <= end; t += 0.5) {
      const now = place(floor, r.plan, t);
      assert.ok(
        Math.hypot(...now.p.map((v, i) => v - before.p[i])) <= 0.75,
        "a robot jumped",
      );
      before = now;
    }
  }
});

// A small grid with a time-expanded search as the reference answer.
function smallFloor(w, h, walls) {
  const id = (x, y) => y * w + x;
  const moves = Array.from({ length: w * h }, (_, i) => {
    const x = i % w,
      y = Math.floor(i / w);
    if (walls.has(i)) return [];
    return [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]
      .map(([a, b]) => [x + a, y + b])
      .filter(
        ([a, b]) => a >= 0 && b >= 0 && a < w && b < h && !walls.has(id(a, b)),
      )
      .map(([a, b]) => id(a, b));
  });
  return {
    g: { step: 1 },
    moves,
    rides: new Map(),
    shafts: [],
    cars: new Set(),
    tick: 1,
    ticks: Math.ceil,
    near: (i) => [i],
  };
}
function bruteForce(floor, robot, plans, blocked) {
  const taken = (node, t) =>
    plans.some((p) =>
      p.visits.some((v) => v.node === node && t >= v.in - 1 && t <= v.out + 1),
    );
  let states = new Set(["0," + robot.dock]);
  for (let t = 0; t < 120; t++) {
    const next = new Set();
    for (const s of states) {
      const [k, node] = s.split(",").map(Number);
      if (node === robot.stops[k].node) {
        if (k === robot.stops.length - 1) {
          let free = true;
          for (let u = t; u < 160; u++) free &&= !taken(node, u);
          if (free) return t;
        } else if (!states.has(k + 1 + "," + node)) next.add("now" + s);
      }
      for (const to of [node, ...floor.moves[node]])
        if (!blocked.has(to) && !taken(to, t + 1)) next.add(k + "," + to);
    }
    // Stops without a stay take no time, so advance them within the tick.
    const same = [...next].filter((s) => s.startsWith("now"));
    if (same.length) {
      same.forEach((s) => {
        const [k, node] = s.slice(3).split(",").map(Number);
        states.add(k + 1 + "," + node);
      });
      t--;
      continue;
    }
    states = next;
  }
  return null;
}
test("arrival times match an exhaustive search on small grids", () => {
  let state = 7;
  const rand = (n) =>
    ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) >>> 8) % n;
  let solved = 0;
  for (let trial = 0; trial < 60; trial++) {
    const walls = new Set(Array.from({ length: 5 }, () => rand(30)));
    const floor = smallFloor(6, 5, walls);
    const open = Array.from({ length: 30 }, (_, i) => i).filter(
      (i) => !walls.has(i),
    );
    const cells = new Set();
    while (cells.size < 6) cells.add(open[rand(open.length)]);
    const [a, b, c, x, y, z] = cells;
    const robots = [
      [a, x],
      [b, y],
      [c, z],
    ].map(([dock, to]) => ({
      dock,
      stops: [
        { node: to, stay: 0 },
        { node: dock, stay: 0 },
      ],
    }));
    const { plans, after } = schedule(floor, robots);
    assert.equal(after.length, 0);
    robots.forEach((robot, id) => {
      const blocked = new Set(
        robots.filter((r) => r !== robot).map((r) => r.dock),
      );
      const expected = bruteForce(
        floor,
        robot,
        plans.slice(0, id).filter(Boolean),
        blocked,
      );
      assert.equal(plans[id]?.finish ?? null, expected);
      if (expected != null) solved++;
    });
  }
  assert.ok(solved > 60);
});

test("meetings are found when robots ignore each other", () => {
  const floor = smallFloor(5, 1, new Set());
  const line = (nodes) => ({
    visits: nodes.map((node, t) => ({
      node,
      in: t,
      out: t === nodes.length - 1 ? Infinity : t,
    })),
    rides: [],
  });
  const [head] = meetings(floor, [
    line([0, 1, 2, 3, 4]),
    line([4, 3, 2, 1, 0]),
  ]);
  assert.deepEqual(head.robots, [0, 1]);
  assert.equal(head.node, 2);
  assert.equal(meetings(floor, [line([0, 1]), line([3, 4])]).length, 0);
});

import { liftTrips, liftReplay, separationTime, doorDetour } from "./fleet.js";

test("landing wait excludes work and is tied to this departure", () => {
  const floor = {tick: 0.5, g: {nodes: [{f:0}, {f:1}]}};
  const path = {visits: [{node:0,ready:0,out:2},{node:0,in:4,ready:10,out:20}],
    rides: [{from:0,to:1,depart:20,arrive:54}]};
  const [ride] = liftTrips(floor,path);
  assert.deepEqual(ride, {fromFloor:1,toFloor:2,ready:5,depart:10,arrive:27,waitSec:5,rideSec:17});
  path.visits.pop();
  assert.deepEqual(liftTrips(floor,path), []);
  assert.deepEqual(liftTrips(floor,null), []);
});

test("lift handoff sends only supported complete trips", () => {
  const trip = {fromFloor:100,toFloor:1,rideSec:3600,waitSec:0,room:"omit"};
  for (const lang of ["ko","en","ja"])
    for (const job of ["delivery","cleaning","patrol"])
      assert.equal(liftReplay(lang,job,trip),
        `/demo/elevator-lab/?lang=${lang}&fromFloor=100&toFloor=1&rideSec=3600&waitSec=0&job=${job}`);
  for (const invalid of [{fromFloor:0},{toFloor:101},{fromFloor:1},{toFloor:1.5},
    {rideSec:0},{rideSec:3601},{waitSec:undefined},{waitSec:-1},{waitSec:3601},{waitSec:0.5}])
    assert.equal(liftReplay("ko","delivery",{...trip,...invalid}),null);
  assert.equal(liftReplay("fr","delivery",trip),null);
  assert.equal(liftReplay("en","other",trip),null);
});

test("closing D7 reroutes the same patrol without conflicts", () => {
  const list = [
    {kind:"delivery",from:room("114"),to:room("307")},
    {kind:"delivery",from:room("114"),to:room("204")},
    {kind:"patrol",rooms:["308","310","209"].map(room)},
    {kind:"cleaning",room:room("108")},
  ];
  const before = dispatch(g,list,{home});
  const after = dispatch(g,list,{home,closed:[7]});
  replay(after);
  assert.equal(after.after.length,0);
  assert.equal(separationTime(before,after,2),52);
  const branch = doorDetour(g,before.robots[2].plan,after.robots[2].plan,7);
  assert.equal(branch.floor,0);
  assert.equal(branch.original.length-1,6);
  assert.equal(branch.alternative.length-1,22);
  assert.equal(branch.original[0],branch.alternative[0]);
  assert.equal(branch.original.at(-1),branch.alternative.at(-1));
  const edge = branch.original[branch.crossing];
  assert.ok(g.adj[edge].some(e=>e.to===branch.original[branch.crossing+1] && e.doors.includes(7)));
  assert.equal(doorDetour(g,before.robots[2].plan,null,7),null);
  assert.equal(doorDetour(g,before.robots[2].plan,before.robots[2].plan,7),null);
  assert.equal(doorDetour(g,before.robots[2].plan,after.robots[2].plan,9999),null);
  const repeat = {visits:[...after.robots[2].plan.visits]};
  repeat.visits.unshift(repeat.visits[0]);
  assert.equal(doorDetour(g,before.robots[2].plan,repeat,7),null);
  assert.equal(separationTime(before,dispatch(g,list,{home,closed:[35]}),0),null);
  const stats = plan => {
    const r = plan.robots[2];
    return [r.metres,r.waited,r.finish];
  };
  assert.deepEqual(stats(before),[98,41,208]);
  assert.deepEqual(stats(after),[128,73,270]);
});

test("corner: grazing the wall remains occluded; visibility cannot change a reservation", () => {
  for (const priority of ["free","A","B"]) {
    const closed = cornerExperiment(priority);
    const open = cornerExperiment(priority,false);
    assert.equal(closed.first,2.5);
    assert.equal(closed.frames.find(f=>f.t===2).visible,false);
    assert.equal(open.first,0);
    assert.deepEqual(closed.actors,open.actors);
    assert.deepEqual(closed.frames.map(f=>f.points),open.frames.map(f=>f.points));
    assert.equal(closed.conflicts,priority==="free"?1:0);
    for (const [id,actor] of closed.actors.entries()) {
      const yields = priority === (id===0?"B":"A");
      assert.equal(actor.enter,yields?7:5);
      assert.equal(actor.start,yields?4:null);
      assert.equal(actor.wait,yields?2:0);
      assert.deepEqual(closed.frames.find(f=>f.t===actor.enter).points[id],[0,0]);
    }
    assert.equal(closed.frames.filter(f=>f.points.every(p=>p.every(v=>v===0))).length,
      priority==="free"?1:0);
  }
});
