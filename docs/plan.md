# Plan check: from an IFC file to routes

![28 of 30 rooms can be reached with 0.90 m; two doors have no recorded width](plan-check.png)

Open an IFC file on the [plan check](../building.html) page, or start with one of the three samples. The file is read by [web-ifc](https://github.com/ThatOpen/engine_web-ifc) in a worker of your browser.

## What is read

| From the file | Used for |
|---|---|
| slabs that are not roofs | floors; tops within 0.25 m belong to one floor |
| walls and columns, cut 1 m above the floor | what blocks the way, with 0.28 m to spare |
| stairs and lifts | links between floors when they reach both within 0.35 m |
| doors: `ClearWidth`, `EffectiveClearWidth` or `ClearOpeningWidth` | the clear width of a passage |
| spaces: name, area, `PubliclyAccessible` | rooms, and who may enter |

Units written on a property win over the units of the project. A width whose unit cannot be resolved stays unknown.

## Plans drawn in Floorplan Engine

Routes, Plan check and Robots also open the JSON file that Floorplan Engine saves (`"schema": "floorplan/1"`): one floor of rectangles in millimetres, doors on the shared walls, furniture. [plan-file.js](../plan-file.js) turns it into the same shapes as an IFC file.

- A door keeps its clear width, step, slope and whether it is closed. A step or a slope above 8% stops wheels. A missing width stays unknown.
- Walls have no thickness in the file and are drawn 4 cm thick. Furniture blocks the way like a column.
- The grid is 0.5 m (1 m above 6,000 m²). Its lines are laid through the doors and narrow passages; a door between two lines moves along its wall to the nearest one, and the page says how many moved and how far. Passages that no line fits are missed, never the other way round.
- Distances are shorter than in Floorplan Engine for the same trip: there a way runs from the middle of a room to the middle of the other, here from edge to edge.
- Robots keep 1 m between their middles, as on the 1 m grid.
- A drawing with a fault is refused with the name of the room or the number of the door.

## Routes

The floor becomes a grid of 0.5, 1 or 2 m with moves in four directions. Dijkstra finds the cheapest route; among equals the one with fewer turns wins. The cost is the distance on the floor plus the height difference, which counts twice on stairs. Both ends run to the edge of a room, so a trip measures the same there and back.

With a width set, a route avoids stairs, passages narrower than the width, sills above 20 mm and slopes above 8%. A turning circle can be required at bends. These are example limits, not a standard.

The **door width** used is, in this order: what you typed, the clear width in the file, the overall width if you allow it, and a fallback if you set one. Otherwise it is unknown and blocks the route. The overall width can be larger than what is really free.

The **doors to look at first** are found by routing again with each barrier lifted: doors that close off the most rooms come first, then doors that only make the way longer.

| Two-point sample, `example.ifc` | Distance |
|---|---:|
| any way, 1 m grid | 46 m |
| 1.20 m wide | 58 m |
| 1.20 m wide with a 1.5 m turning circle | no route |
| the same on a 0.5 m grid | 48 m |

The last two rows show why “no route” is a result of the model and not proof that nobody can pass: try a finer grid.

## Which rooms a door joins

Six points on each side of a door, 5 and 20 cm from the wall, must all lie in one and the same room. If the door sits inside a thick wall, a column stands in front of it, or two rooms overlap there, the page says so and leaves the pair unknown. The files `rotated.ifc`, `thick-wall.ifc`, `occluded.ifc` and `overlap.ifc` hold one such case each.

## Files

- **CSV**: every room with its walking distance, the shortest way without barriers and the doors in the way.
- **JSON** `wayfinding-levels/1`: route points as [x, z, floor] in local metres, turns and possible signs.
- **To the arrivals page**: only lengths and floor changes, kept in the tab.

## Limits

Up to 20 MB, 300,000 triangles, 12 floors and 24,000 cells. Floors are numbered by height, not by their name in the file. A link between floors is an estimate; remove or add links under “Two points”. Openings smaller than the grid can be missed. Real project files have not been tried.
