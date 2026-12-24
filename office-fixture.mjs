// Deterministic synthetic IFC4 office. Three floors with named rooms, doors,
// stairs and one lift. Run `node office-fixture.mjs` to write office.ifc and
// office.json, the same model already read so pages can open without a parser.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { extract } from "./building-core.js";
import { pack } from "./model-file.js";

// One cell is 1 m. Cell i covers i + 0.25 m to i + 1.25 m, so its walking
// point at i + 0.75 m is shared by the 1 m and the 0.5 m grid.
const W = 36.5,
  H = 20.5,
  RISE = 4;
const line = (n) => n + 0.25,
  centre = (n) => n + 0.75;

// Rooms are lists of cell rectangles [x0, z0, x1, z1], end excluded.
const toilets = ["Toilets", true, [[8, 0, 11, 9]]];
const stairs = ["Stairs", true, [[11, 0, 15, 9]]];
const lift = ["Lift", true, [[21, 6, 24, 9]]];
const besideLift = [
  [21, 0, 28, 6],
  [24, 6, 28, 9],
];
const floors = [
  {
    rooms: [
      ["Meeting room 101", true, [[0, 0, 8, 9]]],
      toilets,
      stairs,
      ["Reception office", false, [[15, 0, 21, 9]]],
      lift,
      ["Parcel room", false, besideLift],
      ["Workshop", false, [[28, 0, 36, 9]]],
      ["Corridor", true, [[0, 9, 25, 12]]],
      ["Service corridor", false, [[25, 9, 36, 12]]],
      ["Cafe", true, [[0, 12, 10, 20]]],
      [
        "Lobby",
        true,
        [
          [10, 12, 22, 18],
          [10, 18, 13, 20],
          [18, 18, 22, 20],
        ],
      ],
      ["Main entrance", true, [[13, 18, 18, 20]]],
      ["Robot bay", false, [[22, 12, 26, 20]]],
      ["Goods in", false, [[26, 12, 36, 20]]],
    ],
    // [direction, line, from, to, openings]. An opening is
    // [cell, width, clear, overall]; clear null means no recorded clear width.
    walls: [
      [
        "h",
        9,
        0,
        11,
        [
          [5, 1, 0.95, 1],
          [9, 1, 0.9, 1],
        ],
      ],
      ["h", 9, 11, 15, [[12.5, 2]]],
      ["h", 9, 15, 21, [[17, 1, 0.95, 1]]],
      ["h", 9, 21, 24, [[22, 1.2]]],
      [
        "h",
        9,
        24,
        36,
        [
          [26, 1.2, 1.1, 1.2],
          [31, 1, 0.95, 1],
        ],
      ],
      ["h", 12, 0, 10, [[6, 1.4, 1.3, 1.4]]],
      [
        "h",
        12,
        22,
        36,
        [
          [23, 1.4, 1.3, 1.4],
          [30, 1.6, 1.5, 1.6],
        ],
      ],
      ["h", 18, 13, 18, [[15, 2, 1.8, 2]]],
      ["h", 6, 21, 24, []],
      ["v", 8, 0, 9, []],
      ["v", 11, 0, 9, []],
      ["v", 15, 0, 9, []],
      ["v", 21, 0, 9, []],
      ["v", 24, 6, 9, []],
      ["v", 28, 0, 9, []],
      ["v", 25, 9, 12, [[10, 1.8, 1.6, 1.8]]],
      ["v", 10, 12, 20, []],
      ["v", 13, 18, 20, []],
      ["v", 18, 18, 20, []],
      ["v", 22, 12, 20, []],
      ["v", 26, 12, 20, [[15, 1.4, 1.3, 1.4]]],
    ],
    columns: [
      [12, 14],
      [19, 14],
      [30, 16],
      [4, 16],
    ],
    outside: [
      ["s", 15, 2.4],
      ["e", 16, 3],
    ],
  },
  {
    rooms: [
      ["Meeting room 201", true, [[0, 0, 8, 9]]],
      toilets,
      stairs,
      ["Meeting room 202", true, [[15, 0, 21, 9]]],
      lift,
      ["Print room", false, besideLift],
      ["Server room", false, [[28, 0, 36, 9]]],
      ["Corridor", true, [[0, 9, 25, 12]]],
      ["East corridor", true, [[25, 9, 36, 12]]],
      ["Open office", false, [[0, 12, 13, 20]]],
      ["Meeting room 203", true, [[13, 12, 19, 20]]],
      ["Meeting room 204", true, [[19, 12, 25, 20]]],
      ["Kitchen", null, [[25, 12, 29, 20]]],
      ["Design studio", false, [[29, 12, 36, 20]]],
    ],
    walls: [
      [
        "h",
        9,
        0,
        11,
        [
          [5, 1, 0.95, 1],
          [9, 1, 0.9, 1],
        ],
      ],
      ["h", 9, 11, 15, [[12.5, 2]]],
      ["h", 9, 15, 21, [[17, 1, 0.95, 1]]],
      ["h", 9, 21, 24, [[22, 1.2]]],
      [
        "h",
        9,
        24,
        36,
        [
          [26, 1.2, 1.1, 1.2],
          [31, 1, 0.95, 1],
        ],
      ],
      ["h", 12, 0, 13, [[9, 1.4, 1.3, 1.4]]],
      [
        "h",
        12,
        13,
        25,
        [
          [15, 1, 0.95, 1],
          [21, 1, 0.95, 1],
        ],
      ],
      [
        "h",
        12,
        25,
        36,
        [
          [27, 1, null, null],
          [32, 1, 0.95, 1],
        ],
      ],
      ["h", 6, 21, 24, []],
      ["v", 8, 0, 9, []],
      ["v", 11, 0, 9, []],
      ["v", 15, 0, 9, []],
      ["v", 21, 0, 9, []],
      ["v", 24, 6, 9, []],
      ["v", 28, 0, 9, []],
      ["v", 25, 9, 12, [[10, 1.8, 1.6, 1.8]]],
      ["v", 13, 12, 20, []],
      ["v", 19, 12, 20, []],
      ["v", 25, 12, 20, []],
      ["v", 29, 12, 20, []],
    ],
    columns: [
      [4, 16],
      [9, 16],
      [32, 16],
    ],
    outside: [],
  },
  {
    rooms: [
      ["Boardroom", true, [[0, 0, 8, 9]]],
      toilets,
      stairs,
      ["Meeting room 301", true, [[15, 0, 21, 9]]],
      lift,
      ["Pantry", null, besideLift],
      ["Meeting room 302", true, [[28, 0, 36, 9]]],
      ["Foyer", true, [[0, 9, 4, 12]]],
      ["Corridor", true, [[4, 9, 25, 12]]],
      ["East corridor", true, [[25, 9, 36, 12]]],
      ["Open office", false, [[0, 12, 13, 20]]],
      ["Meeting room 303", true, [[13, 12, 19, 20]]],
      ["Meeting room 304", true, [[19, 12, 25, 20]]],
      ["Meeting room 305", true, [[25, 12, 31, 20]]],
      ["Store", false, [[31, 12, 36, 20]]],
    ],
    walls: [
      [
        "h",
        9,
        0,
        11,
        [
          [1, 1.2, 1.1, 1.2],
          [6, 0.9, 0.8, 0.9],
          [9, 1, 0.9, 1],
        ],
      ],
      ["h", 9, 11, 15, [[12.5, 2]]],
      ["h", 9, 15, 21, [[17, 1, 0.95, 1]]],
      ["h", 9, 21, 24, [[22, 1.2]]],
      [
        "h",
        9,
        24,
        36,
        [
          [26, 1.2, 1.1, 1.2],
          [31, 1, 0.95, 1],
        ],
      ],
      ["h", 12, 0, 13, [[9, 1.4, 1.3, 1.4]]],
      [
        "h",
        12,
        13,
        25,
        [
          [15, 1, 0.95, 1],
          [21, 1, 0.95, 1],
        ],
      ],
      [
        "h",
        12,
        25,
        36,
        [
          [27, 1, null, 1],
          [33, 1, 0.95, 1],
        ],
      ],
      ["h", 6, 21, 24, []],
      ["v", 4, 9, 12, [[10, 1.8, 1.6, 1.8]]],
      ["v", 8, 0, 9, []],
      ["v", 11, 0, 9, []],
      ["v", 15, 0, 9, []],
      ["v", 21, 0, 9, []],
      ["v", 24, 6, 9, []],
      ["v", 28, 0, 9, []],
      ["v", 25, 9, 12, [[10, 1.8, 1.6, 1.8]]],
      ["v", 13, 12, 20, []],
      ["v", 19, 12, 20, []],
      ["v", 25, 12, 20, []],
      ["v", 31, 12, 20, []],
    ],
    columns: [
      [4, 16],
      [9, 16],
    ],
    outside: [],
  },
];

const records = [];
const add = (body) => {
  records.push(body);
  return "#" + records.length;
};
const mm = (metres) => Math.round(metres * 1000) + ".";
const gid = () => "'" + String(records.length + 1).padStart(22, "0") + "'";
const point = (x, y, z = 0) =>
  add(`IFCCARTESIANPOINT((${mm(x)},${mm(y)},${mm(z)}))`);
const axis = (x, y, z = 0) => add(`IFCAXIS2PLACEMENT3D(${point(x, y, z)},$,$)`);
const origin = axis(0, 0);
const context = add(
  `IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-5,${origin},$)`,
);
const units = add(
  `IFCUNITASSIGNMENT((${add("IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.)")},${add("IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)")}))`,
);
const up = add("IFCDIRECTION((0.,0.,1.))"),
  flat = add(`IFCAXIS2PLACEMENT2D(${add("IFCCARTESIANPOINT((0.,0.))")},$)`);
const project = add(
  `IFCPROJECT(${gid()},$,'Synthetic office',$,$,$,$,(${context}),${units})`,
);
const ground = add(`IFCLOCALPLACEMENT($,${origin})`);
const building = add(
  `IFCBUILDING(${gid()},$,'Sample office',$,$,${ground},$,$,.ELEMENT.,$,$,$)`,
);
const group = (parent, children) =>
  add(`IFCRELAGGREGATES(${gid()},$,$,$,${parent},(${children}))`);
group(project, [building]);

const storeys = [];
floors.forEach((floor, f) => {
  const local = add(`IFCLOCALPLACEMENT($,${axis(0, 0, f * RISE)})`);
  const storey = add(
    `IFCBUILDINGSTOREY(${gid()},$,'${f + 1}F',$,$,${local},$,$,.ELEMENT.,${mm(f * RISE)})`,
  );
  storeys.push(storey);
  const parts = [],
    spaces = [];
  // Plan z runs south, IFC y runs north. x and z are box centres.
  const solid = (x, z, w, d, base, height) =>
    add(
      `IFCEXTRUDEDAREASOLID(${add(`IFCRECTANGLEPROFILEDEF(.AREA.,$,${flat},${mm(w)},${mm(d)})`)},${axis(x, H - z, base)},${up},${mm(height)})`,
    );
  function element(type, name, solids, suffix) {
    const shape = add(
      `IFCSHAPEREPRESENTATION(${context},'Body','SweptSolid',(${solids}))`,
    );
    const body = add(`IFCPRODUCTDEFINITIONSHAPE($,$,(${shape}))`);
    const id = add(
      `IFC${type}(${gid()},$,'${name}',$,$,${local},${body},${suffix})`,
    );
    (type === "SPACE" ? spaces : parts).push(id);
    return id;
  }
  const property = (id, set, name, value) =>
    add(
      `IFCRELDEFINESBYPROPERTIES(${gid()},$,$,$,(${id}),${add(
        `IFCPROPERTYSET(${gid()},$,'${set}',$,(${add(`IFCPROPERTYSINGLEVALUE('${name}',$,${value},$)`)}))`,
      )})`,
    );
  element(
    "SLAB",
    "Floor",
    [solid(W / 2, H / 2, W, H, -0.25, 0.25)],
    "$,.FLOOR.",
  );
  const wall = (x0, z0, x1, z1) =>
    element(
      "WALL",
      "Wall",
      [solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 0, 3.6)],
      "$,.NOTDEFINED.",
    );
  // Outer walls with gaps where people or goods come in.
  const gap = (side) => floor.outside.filter((o) => o[0] === side);
  for (const [side, x0, z0, x1, z1] of [
    ["n", 0, 0, W, 0.25],
    ["s", 0, H - 0.25, W, H],
    ["w", 0, 0.25, 0.25, H - 0.25],
    ["e", W - 0.25, 0.25, W, H - 0.25],
  ]) {
    const across = side === "n" || side === "s";
    let from = across ? x0 : z0;
    for (const [, cell, width] of gap(side)) {
      const a = centre(cell) - width / 2;
      if (across) wall(from, z0, a, z1);
      else wall(x0, from, x1, a);
      from = a + width;
    }
    if (across) wall(from, z0, x1, z1);
    else wall(x0, from, x1, z1);
  }
  const doors = [];
  for (const [way, at, a, b, openings] of floor.walls) {
    const T = 0.15,
      c = line(at);
    const run = (from, to) =>
      to - from > 0.01 &&
      (way === "h"
        ? wall(from, c - T / 2, to, c + T / 2)
        : wall(c - T / 2, from, c + T / 2, to));
    let from = line(a);
    for (const [cell, width, clear, overall] of openings) {
      const mid = centre(cell);
      run(from, mid - width / 2);
      from = mid + width / 2;
      if (clear !== undefined) doors.push([way, c, mid, width, clear, overall]);
    }
    run(from, line(b));
  }
  for (const [x, z] of floor.columns)
    element(
      "COLUMN",
      "Column",
      [solid(centre(x), centre(z), 0.5, 0.5, 0, 3.6)],
      "$,.COLUMN.",
    );
  for (const [way, c, mid, width, clear, overall] of doors) {
    const id = element(
      "DOOR",
      "Door",
      [
        way === "h"
          ? solid(mid, c, width, 0.1, 0, 2.1)
          : solid(c, mid, 0.1, width, 0, 2.1),
      ],
      `$,2100.,${overall ? mm(overall) : "$"},.DOOR.,.NOTDEFINED.,$`,
    );
    if (clear)
      property(
        id,
        "Lab_Opening",
        "ClearWidth",
        `IFCLENGTHMEASURE(${mm(clear)})`,
      );
  }
  if (f < floors.length - 1)
    element(
      "STAIR",
      "Stairs",
      [solid(centre(12.5), centre(4), 2.4, 5, 0, RISE)],
      "$,.STRAIGHT_RUN_STAIR.",
    );
  if (!f)
    element(
      "TRANSPORTELEMENT",
      "Lift",
      [
        solid(
          centre(22),
          centre(7),
          2.1,
          2.1,
          0,
          RISE * (floors.length - 1) + 2.4,
        ),
      ],
      "$,.ELEVATOR.",
    );
  for (const [n, [name, access, areas]] of floor.rooms.entries()) {
    let square = 0;
    const id = element(
      "SPACE",
      `${f + 1}${String(n + 1).padStart(2, "0")}`,
      areas.map(([x0, z0, x1, z1]) => {
        square += (x1 - x0) * (z1 - z0);
        return solid(
          (line(x0) + line(x1)) / 2,
          (line(z0) + line(z1)) / 2,
          x1 - x0,
          z1 - z0,
          0,
          2.8,
        );
      }),
      `'${name}',.ELEMENT.,.INTERNAL.,$`,
    );
    if (access !== null)
      property(
        id,
        "Pset_SpaceCommon",
        "PubliclyAccessible",
        `IFCBOOLEAN(.${access ? "T" : "F"}.)`,
      );
    add(
      `IFCRELDEFINESBYPROPERTIES(${gid()},$,$,$,(${id}),${add(
        `IFCELEMENTQUANTITY(${gid()},$,'Qto_SpaceBaseQuantities',$,$,(${add(`IFCQUANTITYAREA('NetFloorArea',$,$,${square}.,$)`)}))`,
      )})`,
    );
  }
  group(storey, spaces);
  add(`IFCRELCONTAINEDINSPATIALSTRUCTURE(${gid()},$,$,$,(${parts}),${storey})`);
});
group(building, storeys);

const text = `ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('Synthetic office for route checks'),'2;1');
FILE_NAME('office.ifc','2026-01-01T00:00:00',('Aetherion'),('Aetherion'),'Aetherion','Wayfinding Lab','');
FILE_SCHEMA(('IFC4'));
ENDSEC;
DATA;
${records.map((r, i) => `#${i + 1}=${r};`).join("\n")}
ENDSEC;
END-ISO-10303-21;
`;
writeFileSync("office.ifc", text);
const Ifc = createRequire(import.meta.url)("web-ifc");
const api = new Ifc.IfcAPI();
await api.Init();
const pieces = await extract(Ifc, api, readFileSync("office.ifc"));
writeFileSync("office.json", JSON.stringify(pack(pieces)) + "\n");
console.log(
  `office.ifc ${text.length} bytes, ${pieces.length - 1} shapes, office.json ready`,
);
