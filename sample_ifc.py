"""Generate a synthetic three-level IFC4 fixture using IfcOpenShell 0.8.3."""

from pathlib import Path
import ifcopenshell as ifc

f = ifc.file(schema="IFC4")
new = f.create_entity


def guid():
    return ifc.guid.compress(f"{len(list(f))+1:032x}")


def place(x=0.0, y=0.0, z=0.0):
    return new(
        "IfcAxis2Placement3D", new("IfcCartesianPoint", (float(x), float(y), float(z)))
    )


def local(z=0.0):
    return new("IfcLocalPlacement", None, place(z=z))


def root(kind, name, **kwargs):
    return new("Ifc" + kind, GlobalId=guid(), Name=name, **kwargs)


def group(parent, children):
    root("RelAggregates", "Parts", RelatingObject=parent, RelatedObjects=children)


ctx = new("IfcGeometricRepresentationContext", None, "Model", 3, 1e-5, place())
units = new("IfcUnitAssignment", [new("IfcSIUnit", None, "LENGTHUNIT", None, "METRE")])
project = root(
    "Project",
    "Synthetic circulation study",
    RepresentationContexts=[ctx],
    UnitsInContext=units,
)
building = root("Building", "Lab", ObjectPlacement=local(), CompositionType="ELEMENT")
group(project, [building])
up = new("IfcDirection", (0.0, 0.0, 1.0))
floors = []
for level in range(3):
    z = level * 4.0
    storey = root(
        "BuildingStorey",
        f"L{level+1}",
        Elevation=z,
        ObjectPlacement=local(z),
        CompositionType="ELEMENT",
    )
    floors.append(storey)
    parts = []

    def box(kind, x, y, w, d, base, height, **args):
        profile = new(
            "IfcRectangleProfileDef",
            "AREA",
            None,
            new("IfcAxis2Placement2D", new("IfcCartesianPoint", (0.0, 0.0))),
            float(w),
            float(d),
        )
        solid = new(
            "IfcExtrudedAreaSolid", profile, place(x, 18 - y, base), up, float(height)
        )
        shape = new("IfcShapeRepresentation", ctx, "Body", "SweptSolid", [solid])
        body = new("IfcProductDefinitionShape", None, None, [shape])
        parts.append(
            root(kind, kind, ObjectPlacement=local(z), Representation=body, **args)
        )

    box("Slab", 15, 9, 30, 18, -0.25, 0.25, PredefinedType="FLOOR")
    for x, y, w, d in [
        (15, 0.1, 30, 0.2),
        (15, 17.9, 30, 0.2),
        (0.1, 9, 0.2, 18),
        (29.9, 9, 0.2, 18),
        (8, 4, 0.2, 8),
        (8, 15, 0.2, 6),
        (13, 8, 10, 0.2),
        (18, 5, 0.2, 6),
        (18, 15, 0.2, 6),
        (24, 11, 8, 0.2),
        (22, 4, 0.2, 8),
    ]:
        box("Wall", x, y, w, d, 0, 3.65)
    for x in (4, 12, 16, 26):
        for y in (6, 14):
            box("Column", x, y, 0.75, 0.75, 0, 3.65)
    if level < 2:
        box("Stair", 5, 5, 2.5, 3, 0, 4, PredefinedType="STRAIGHT_RUN_STAIR")
    if not level:
        box("TransportElement", 25, 15, 2, 2, 0, 11.8, PredefinedType="ELEVATOR")
    root(
        "RelContainedInSpatialStructure",
        "Level",
        RelatedElements=parts,
        RelatingStructure=storey,
    )
group(building, floors)
header = f.header.file_name
header.name = "example.ifc"
header.time_stamp = "2026-01-01T00:00:00"
header.author = ("Aetherion Wayfinding Lab",)
header.organization = ("Aetherion",)
header.preprocessor_version = "Aetherion IFC fixture 1"
header.originating_system = "Wayfinding Lab"
Path("example.ifc").write_text(f.to_string())
