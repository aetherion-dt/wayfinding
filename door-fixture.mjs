// Deterministic synthetic IFC4 block model. No source project or author data.
import { writeFileSync } from "node:fs";
const records = [];
const add = (body) => {
  records.push(body);
  return "#" + records.length;
};
const gid = () => "'" + String(records.length + 1).padStart(22, "0") + "'";
const pt = (x, y, z) =>
  add("IFCCARTESIANPOINT((" + [x, y, z].map((v) => v + ".").join(",") + "))");
const axis = (x, y, z) => add("IFCAXIS2PLACEMENT3D(" + pt(x, y, z) + ",$,$)");
const variant = process.argv[2]?.slice(2) ?? "doors";
if (
  !["doors", "rotated", "thick-wall", "occluded", "overlap"].includes(variant)
)
  throw Error("Unknown fixture");
const rotated = variant !== "doors";
const origin = axis(0, 0, 0);
let local = add("IFCLOCALPLACEMENT($," + origin + ")");
function placement(parent, x, y, dx, dy) {
  const z = add("IFCDIRECTION((0.,0.,1.))");
  const direction = add("IFCDIRECTION((" + dx + ".," + dy + ".,0.))");
  const frame = add(
    "IFCAXIS2PLACEMENT3D(" + pt(x, y, 0) + "," + z + "," + direction + ")",
  );
  return add("IFCLOCALPLACEMENT(" + parent + "," + frame + ")");
}
if (rotated)
  local = placement(placement(local, 43000, -11000, 0, 1), 1700, 2400, 1, -1);
const ctx = add(
  "IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-5," + origin + ",$)",
);
const mm = add("IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.)");
const sq = add("IFCSIUNIT(*,.AREAUNIT.,.MILLI.,.SQUARE_METRE.)");
const units = add("IFCUNITASSIGNMENT((" + mm + "," + sq + "))");
const project = add(
  "IFCPROJECT(" +
    gid() +
    ",$,'Synthetic gates',$,$,$,$,(" +
    ctx +
    ")," +
    units +
    ")",
);
const b = add(
  "IFCBUILDING(" + gid() + ",$,'Lab',$,$," + local + ",$,$,.ELEMENT.,$,$,$)",
);
const f = add(
  "IFCBUILDINGSTOREY(" +
    gid() +
    ",$,'Level',$,$," +
    local +
    ",$,$,.ELEMENT.,0.)",
);
function group(parent, kids) {
  add("IFCRELAGGREGATES(" + gid() + ",$,$,$," + parent + ",(" + kids + "))");
}
group(project, [b]);
group(b, [f]);
const up = add("IFCDIRECTION((0.,0.,1.))"),
  zero = add("IFCCARTESIANPOINT((0.,0.))"),
  base = add("IFCAXIS2PLACEMENT2D(" + zero + ",$)");
const objects = [],
  spaces = [];
function box(type, name, x, z, w, d, h, suffix) {
  const nested = rotated && type === "DOOR";
  const objectPlacement = nested ? placement(local, x, 14000 - z, 1, 0) : local;
  const profile = add(
    "IFCRECTANGLEPROFILEDEF(.AREA.,$," + base + "," + w + ".," + d + ".)",
  );
  const shape = add(
    "IFCEXTRUDEDAREASOLID(" +
      profile +
      "," +
      (nested ? origin : axis(x, 14000 - z, type === "SLAB" ? -200 : 0)) +
      "," +
      up +
      "," +
      h +
      ".)",
  );
  const rep = add(
    "IFCSHAPEREPRESENTATION(" + ctx + ",'Body','SweptSolid',(" + shape + "))",
  );
  const body = add("IFCPRODUCTDEFINITIONSHAPE($,$,(" + rep + "))");
  const id = add(
    "IFC" +
      type +
      "(" +
      gid() +
      ",$,'" +
      name +
      "',$,$," +
      objectPlacement +
      "," +
      body +
      "," +
      suffix +
      ")",
  );
  (type === "SPACE" ? spaces : objects).push(id);
  return id;
}
function props(id, name, field, val) {
  const attr = add("IFCPROPERTYSINGLEVALUE('" + field + "',$," + val + ",$)");
  const set = add(
    "IFCPROPERTYSET(" + gid() + ",$,'" + name + "',$,(" + attr + "))",
  );
  add(
    "IFCRELDEFINESBYPROPERTIES(" + gid() + ",$,$,$,(" + id + ")," + set + ")",
  );
}
box("SLAB", "Floor", 10000, 7000, 20000, 14000, 200, "$,.FLOOR.");
for (const args of [
  [10000, 750, 200, 1500],
  [10000, 6500, 200, 6000],
  [10000, 12750, 200, 2500],
  [15000, 4500, 200, 9000],
  [1000, 6000, 2000, 200],
  [6900, 6000, 6200, 200],
])
  box("WALL", "Partition", ...args, 3000, "$,.NOTDEFINED.");
// Independent D1 controls. Keep the other two portals unchanged.
if (variant === "thick-wall")
  box("WALL", "Solid infill", 10000, 10500, 800, 2000, 3000, "$,.NOTDEFINED.");
if (variant === "occluded")
  box("COLUMN", "Screen", 10170, 10750, 40, 120, 3000, "$,.COLUMN.");
for (const [label, x, z, w, d, overall, clear] of [
  ["D1", 10000, 10500, 120, 2000, 1000, 820],
  ["D2", 10000, 2500, 120, 2000, 1400, null],
  ["D3", 2900, 6000, 1800, 120, null, null],
]) {
  const id = box(
    "DOOR",
    label,
    x,
    z,
    w,
    d,
    2100,
    "$,2100.," + (overall ? overall + "." : "$") + ",.DOOR.,.NOTDEFINED.,$",
  );
  if (clear)
    props(id, "Lab_Opening", "ClearWidth", "IFCLENGTHMEASURE(" + clear + ".)");
}
for (const [label, x, z, w, d, name, access] of [
  ["A", 5000, 10000, 10000, 8000, "Reception", true],
  ["B", 5000, 3000, 10000, 6000, "West corridor", null],
  ["C", 12500, 7000, 5000, 14000, "Service hall", true],
  ...(variant === "overlap"
    ? [["D", 10170, 10750, 40, 120, "Overlap", null]]
    : []),
]) {
  const id = box(
    "SPACE",
    label,
    x,
    z,
    w,
    d,
    2800,
    "'" + name + "',.ELEMENT.,.INTERNAL.,$",
  );
  if (access !== null)
    props(id, "Pset_SpaceCommon", "PubliclyAccessible", "IFCBOOLEAN(.T.)");
  const area = add("IFCQUANTITYAREA('NetFloorArea',$,$," + w * d + ".,$)");
  const q = add(
    "IFCELEMENTQUANTITY(" +
      gid() +
      ",$,'Qto_SpaceBaseQuantities',$,$,(" +
      area +
      "))",
  );
  add("IFCRELDEFINESBYPROPERTIES(" + gid() + ",$,$,$,(" + id + ")," + q + ")");
}
group(f, spaces);
add(
  "IFCRELCONTAINEDINSPATIALSTRUCTURE(" +
    gid() +
    ",$,$,$,(" +
    objects +
    ")," +
    f +
    ")",
);
const filename = variant + ".ifc";
writeFileSync(
  filename,
  `ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('Synthetic routing fixture'),'2;1');
FILE_NAME('${filename}','2026-01-01T00:00:00',('Aetherion'),('Aetherion'),'Aetherion','Wayfinding Lab','');
FILE_SCHEMA(('IFC4'));
ENDSEC;
DATA;
${records.map((s, i) => "#" + (i + 1) + "=" + s + ";").join("\n")}
ENDSEC;
END-ISO-10303-21;
`,
);
