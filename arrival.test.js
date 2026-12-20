import test from "node:test";
import assert from "node:assert/strict";
import { compare, defaults, dispatch, run } from "./journey.js";
test("FCFS, deterministic ties, inclusive cutoff and capacity overflow", () => {
  const people = [
    { id: 4, t: 15 },
    { id: 2, t: 15 },
    { id: 1, t: 15 },
    { id: 5, t: 75.01 },
  ];
  dispatch(people, 2, 60, 15);
  assert.deepEqual(
    people.map((p) => p.departure),
    [75, 15, 15, 135],
  );
});
test("a hand-calculated visitor catches both departures and walks 300 m", () => {
  const p = {
    id: 1,
    time: 0,
    access: "approved",
    speed: 1,
    check: 40,
    reply: 20,
  };
  // A at 135 + 18 + 32 + 40 + 32 = 257. B at 300 + 35 + 116.
  const [v] = run([p], "desk", defaults);
  assert.equal(v.elapsed, 451);
  assert.equal(v.wait, 58);
  assert.equal(v.outcome, "ontime");
  const [late] = run([p], "desk", { ...defaults, deadline: 7 });
  assert.equal(late.outcome, "late");
});
test("host response exactly at cutoff succeeds, denial never enters tower", () => {
  const people = [180, 180.1, 22].map((reply, id) => ({
    id,
    time: 0,
    access: id === 2 ? "denied" : "host",
    speed: 1,
    check: 40,
    reply,
  }));
  for (const name of ["desk", "pass", "split"]) {
    const rows = run(people, name, defaults);
    assert.equal(rows[0].events.at(-1).to, 6);
    assert.equal(rows[1].outcome, "timeout");
    assert.equal(rows[2].outcome, "denied");
    for (const v of rows.slice(1)) assert(v.events.every((e) => e.to <= 3));
  }
  for (const m of compare({ access: "denied" })) {
    assert.equal(m.summary.denied, 240);
    assert.equal(m.summary.median, null);
    assert.equal(m.summary.p90, null);
    assert.equal(m.summary.liftMean, null);
  }
});
test("paired cohort, exact event accounting, no overlaps and capacity limits", () => {
  for (const settings of [
    {},
    { rate: 12, pace: 0.6, access: "host" },
    { rate: 1, pace: 1.8, access: "approved" },
  ]) {
    const models = compare(settings);
    assert.deepEqual(models, compare(settings));
    for (const m of models) {
      const s = m.summary;
      assert.equal(s.ontime + s.late + s.timeout + s.denied, 240);
      const board = new Map(),
        desk = [];
      for (const v of m.rows) {
        const p = models[0].rows[v.id];
        for (const key of ["access", "speed", "time", "check", "reply"])
          assert.equal(v[key], p[key]);
        let time = 0,
          at = 0;
        for (const e of v.events) {
          assert.equal(e.start, time);
          assert.equal(e.from, at);
          assert(e.end >= e.start);
          if (e.key === "ride") {
            const k = e.from + "-" + Math.round(v.time + e.start);
            board.set(k, (board.get(k) ?? 0) + 1);
            assert(
              board.get(k) <= (e.from === 1 ? 8 : m.id === "split" ? 6 : 12),
            );
          }
          if (e.key === "check" && e.label === "방문 권한 확인")
            desk.push([v.time + e.start, 1], [v.time + e.end, -1]);
          at = e.to;
          time = e.end;
        }
        assert.equal(v.elapsed, time);
        assert.equal(at, ["timeout", "denied"].includes(v.outcome) ? 3 : 6);
      }
      let occupancy = 0;
      for (const [, delta] of desk.sort(
        (a, b) =>
          Math.round(a[0] * 1e5) - Math.round(b[0] * 1e5) || a[1] - b[1],
      )) {
        occupancy += delta;
        assert(occupancy >= 0 && occupancy <= 3);
      }
    }
  }
});
test("default scenario and a counterexample to universal improvement", () => {
  const models = compare();
  assert.deepEqual(
    models.map((m) => m.summary.ontime),
    [43, 205, 208],
  );
  assert.equal(models[2].rows[209].elapsed - models[1].rows[209].elapsed, 45);
});
