import test from "node:test";
import assert from "node:assert/strict";
import { extract, network, onTriangle } from "./building-core.js";
import { accessibleRoute } from "./mobility.js";
import { doorValue, unitScale } from "./attributes.js";
import { compare } from "./journey.js";
import { calibrate } from "./calibration.js";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const W = createRequire(import.meta.url)("web-ifc");
const api = new W.IfcAPI();
await api.Init();
const bytes = readFileSync("doors.ifc");
const g = network(await extract(W, api, bytes));
const a = g.nearest(0, [g.x0 + g.w * 0.08, g.z0 + g.h * 0.88]),
  b = g.nearest(0, [g.x0 + g.w * 0.92, g.z0 + g.h * 0.12]);
const run = (options) =>
  accessibleRoute(g, a, b, "all", { width: 0.9, door: 1.3, ...options });
test("IFC4 geometry, square millimetres and optional attributes", () => {
  assert.deepEqual([g.w, g.h], [20, 14]);
  assert.deepEqual(
    g.meta.spaces.map((s) => [s.area.value, s.public]),
    [
      [80, true],
      [60, null],
      [70, true],
    ],
  );
  assert.deepEqual(
    g.meta.doors.map((d) => [d.clear?.value, d.overall?.value, d.mapped]),
    [
      [0.82, 1, true],
      [undefined, 1.4, true],
      [undefined, undefined, true],
    ],
  );
});
test("conversion units and property override", async () => {
  const UnitType = { value: "LENGTHUNIT" };
  const metre = { UnitType, Name: { value: "METRE" } };
  const foot = {
    UnitType,
    ConversionFactor: {
      ValueComponent: { value: 0.3048 },
      UnitComponent: metre,
    },
  };
  assert.equal(
    unitScale(foot, 1, (x) => x),
    0.3048,
  );
  assert.equal(
    unitScale(foot, 2, (x) => x),
    null,
  );
  assert.equal(unitScale({ ...metre, Prefix: { value: "UNKNOWN" } }, 1), null);
  const other = bytes
    .toString()
    .replace("IFCLENGTHMEASURE(820.),$", "IFCLENGTHMEASURE(0.91),#900")
    .replace("#72=", "#900=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);\n#72=");
  assert.equal(
    (await extract(W, api, Buffer.from(other)))[0].doors[0].clear.value,
    0.91,
  );
});
test("portal provenance, detour, denied spaces and explicit restoration", () => {
  const [d1, d2] = g.meta.doors;
  assert.equal(doorValue(d1, { useOverall: true }).value, 0.82);
  assert.equal(doorValue(d2, {}).value, null);
  assert.equal(doorValue(d2, { useOverall: true }).value, 1.4);
  assert.equal(run({ width: 0 }).walk, 28);
  assert.ok(!run({ useOverall: true }));
  const via = run({ fillMissing: true, useOverall: true });
  assert.equal(via.walk, 42);
  assert.deepEqual(
    via.steps.flatMap((e) => e.doors ?? []),
    [3, 2],
  );
  assert.equal(run({ doorEdits: { 1: 0.9 } }).walk, 28);
  assert.ok(!run({ fillMissing: true, spaceEdits: { 2: false } }));
  assert.ok(!run({ fillMissing: true, restrictUnknown: true }));
  assert.equal(
    run({ fillMissing: true, restrictUnknown: true, spaceEdits: { 2: true } })
      .walk,
    42,
  );
});
test("aggregate data only, deterministic policy replay", () => {
  const input = JSON.parse(readFileSync("observations.json"));
  const calibration = calibrate(input);
  assert.deepEqual(calibration, { synthetic: true, pace: 1, deskMean: 34 });
  for (const extra of [
    { id: 1 },
    { count: 19 },
    { walkSeconds: 0 },
    { deskSeconds: Infinity },
    { synthetic: false },
    { walkMetres: "12000" },
  ])
    assert.throws(() => calibrate({ ...input, ...extra }));
  assert.equal(compare()[0].summary.ontime, 43);
  assert.equal(
    compare({ pace: calibration.pace, calibration })[0].summary.ontime,
    159,
  );
});
test("nested 90 and -45 degree placements preserve width and space pairs", async () => {
  const model = await extract(W, api, readFileSync("rotated.ifc"));
  const rotated = network(model, 0.5);
  const [d, e, other] = rotated.meta.doors;
  for (const graph of [g, rotated, network(model, 1)]) {
    assert.deepEqual(
      graph.meta.doors.map((v) => v.adjacent),
      [
        [1, 3],
        [2, 3],
        [1, 2],
      ],
    );
  }
  assert.ok(d.mapped && e.mapped && other.mapped);
  assert.equal(d.clear.value, 0.82);
  assert.equal(other.clear, null);
  assert.ok(Math.abs(d.span - 2) < 1e-6);
  assert.ok(Math.abs(Math.abs(d.along[0]) - Math.SQRT1_2) < 1e-6);
  assert.ok(
    Math.abs(Math.hypot(...d.center.map((x, i) => x - e.center[i])) - 8) < 1e-6,
  );
  const at = (k) =>
    rotated.nearest(
      0,
      d.center.map((x, i) => x + k * d.normal[i]),
    );
  const run = (profile) =>
    accessibleRoute(rotated, at(-2), at(2), "all", {
      width: 0.9,
      door: 1.3,
      ...profile,
    });
  assert.ok(!run({}));
  assert.equal(run({ doorEdits: { 1: 1.1 } }).walk, 5);
  const detour = run({ fillMissing: true, useOverall: true });
  assert.equal(detour.walk, 29);
  assert.deepEqual(
    [...new Set(detour.steps.flatMap((e) => e.doors ?? []))].sort(),
    [2, 3],
  );
  assert.ok(!run({ fillMissing: true, restrictUnknown: true }));
});
test("missing, overlapping and same-room samples cannot identify a pair", async () => {
  for (const text of [
    bytes.toString().replace("#3,#117,'Service hall'", "#3,$,'Service hall'"),
    bytes
      .toString()
      .replace("#3,#107,'West corridor'", "#3,#94,'West corridor'"),
    bytes
      .toString()
      .replace("#3,#117,'Service hall'", "#3,$,'Service hall'")
      .replace("5000.,4000.,0.", "10000.,4000.,0."),
  ]) {
    const model = await extract(W, api, Buffer.from(text));
    assert.equal(network(model).meta.doors[0].adjacent, null);
  }
});
test("square footprint and conflicting properties do not invent clearance", async () => {
  const source = bytes
    .toString()
    .replace("120.,2000.", "2000.,2000.")
    .replace(
      "#73=",
      "#901=IFCPROPERTYSINGLEVALUE('EffectiveClearWidth',$,IFCLENGTHMEASURE(950.),$);\n#73=",
    )
    .replace("(#72));", "(#72,#901));");
  const d = network(await extract(W, api, Buffer.from(source))).meta.doors[0];
  assert.equal(d.mapped, false);
  assert.equal(d.adjacent, null);
  assert.equal(d.conflict, true);
  assert.equal(
    doorValue(d, { useOverall: true, fillMissing: true, door: 1.3 }).value,
    null,
  );
  assert.equal(doorValue(d, { doorEdits: { 1: 1 } }).value, 1);
});
test("oblique placements and ambiguous levels", async () => {
  const text = readFileSync("rotated.ifc", "utf8").replace(
    "IFCDIRECTION((1.,-1.,0.))",
    "IFCDIRECTION((3.,-4.,0.))",
  );
  const model = await extract(W, api, Buffer.from(text));
  const graph = network(model, 0.5);
  assert.ok(Math.abs(Math.abs(graph.meta.doors[0].along[0]) - 0.6) < 1e-6);
  assert.deepEqual(
    graph.meta.doors.map((d) => d.adjacent),
    [
      [1, 3],
      [2, 3],
      [1, 2],
    ],
  );
  const { attachAttributes } = await import("./attributes.js");
  const ambiguous = {
    levels: [{ y: graph.levels[0].y }, { y: graph.levels[0].y + 0.35 }],
  };
  attachAttributes(ambiguous, model);
  assert.ok(
    ambiguous.meta.doors.every((d) => !d.mapped && d.adjacent === null),
  );
});

test("rotated wall, screen and overlapping space fail independently without changing other portals", async () => {
  const base = network(await extract(W, api, readFileSync("rotated.ifc")), 0.5);
  for (const [name, reason] of [
    ["thick-wall", "inside-solid"],
    ["occluded", "occluded"],
    ["overlap", "overlap"],
  ]) {
    const model = await extract(W, api, readFileSync(name + ".ifc"));
    for (const step of [0.5, 1, 2]) {
      const graph = network(model, step);
      const [d, second, third] = graph.meta.doors;
      assert.equal(d.reason, reason, name);
      assert.equal(d.adjacent, null);
      assert.equal(d.clear.value, 0.82);
      assert.deepEqual(second.adjacent, [2, 3]);
      assert.deepEqual(third.adjacent, [1, 2]);
      if (name === "thick-wall") {
        assert.equal(d.mapped, false);
        assert.ok(!graph.adj.flat().some((e) => e.doors?.includes(1)));
      }
      if (step === 0.5 && name === "overlap") {
        assert.deepEqual(graph.adj, base.adj);
        assert.deepEqual(graph.nodes, base.nodes);
      }
      if (step === 0.5 && name !== "thick-wall") {
        // The extra geometry lies strictly between original side samples.
        for (const side of [-1, 1])
          for (const t of [-0.25, 0, 0.25])
            for (const gap of [0.05, 0.2]) {
              const point = d.center.map(
                (x, i) =>
                  x +
                  t * d.span * d.along[i] +
                  side * (d.depth / 2 + gap) * d.normal[i],
              );
              const hits = graph.meta.spaces.filter((s) =>
                s.floor.some((tri) => onTriangle(point, tri)),
              );
              assert.equal(hits.length, 1);
              assert.ok([1, 3].includes(hits[0].index));
            }
      }
    }
  }
});

test("metre and millimetre fixtures agree, unresolved project lengths stop routing", async () => {
  const mm = bytes.toString();
  const metres = mm
    .replaceAll(".MILLI.", "$")
    .split("\n")
    .map((line) =>
      /=(IFCCARTESIANPOINT|IFCRECTANGLEPROFILEDEF|IFCEXTRUDEDAREASOLID|IFCDOOR|IFCPROPERTYSINGLEVALUE|IFCQUANTITYAREA)\(/.test(
        line,
      )
        ? line.replace(/-?\d+\./g, (n) =>
            String(
              +n / (line.includes("IFCQUANTITYAREA") ? 1e6 : 1000),
            ).replace(/^(-?\d+)$/, "$1."),
          )
        : line,
    )
    .join("\n");

  const parse = (text) => extract(W, api, Buffer.from(text));
  const m = network(await parse(metres));
  assert.deepEqual(m.nodes, g.nodes);
  assert.deepEqual(
    m.meta.spaces.map((s) => s.area.value),
    [80, 60, 70],
  );
  assert.equal(m.meta.doors[0].clear.value, 0.82);
  for (const options of [
    { width: 0 },
    {},
    { fillMissing: true, useOverall: true },
    { doorEdits: { 1: 0.9 } },
  ]) {
    const actual = accessibleRoute(m, a, b, "all", {
      width: 0.9,
      door: 1.3,
      ...options,
    });
    assert.deepEqual(actual?.path, run(options)?.path);
    assert.equal(actual?.walk, run(options)?.walk);
  }
  for (const text of [mm, metres]) {
    const unknown = await parse(text.replace("(#5,#6)", "(#6)"));
    assert.equal(unknown[0].doors[0].clear, null);
    assert.throws(() => network(unknown), /length unit/);
  }
  const conflict = metres.replace(
    "#7=IFCUNITASSIGNMENT((#5,#6))",
    "#900=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);\n#7=IFCUNITASSIGNMENT((#5,#6,#900))",
  );
  const mixed = await parse(conflict);
  assert.throws(() => network(mixed), /length unit/);
  const noArea = network(await parse(metres.replace("(#5,#6)", "(#5)")));
  assert.equal(noArea.meta.spaces[0].area, null);
  assert.deepEqual(noArea.nodes, g.nodes);
});
