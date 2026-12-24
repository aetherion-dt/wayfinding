# Signs

![Six signs at the forks bring 86 of 100 visitors to the goal](signs.png)

On the [signs](../studio.html) page 100 synthetic visitors look for a goal. Drag a sign, the start or the goal and the result is counted again. The bars above the slider show how many arrive with 1, 2, 3 … signs. In the sample car park five signs are nearly useless and seven are enough for everyone, because a sign only helps when the next one is in sight.

| 6 signs | Lost, evenly | Lost, at forks |
|---|---:|---:|
| sample car park, 36 × 24 m | 89 | 14 |
| sample gallery, 24 × 16 m | 76 | 0 |

The same signs seen from other starting points: over 167 starts in the car park the mean falls from 86.4 to 47.7 lost, and in 2 of them “at forks” is worse. Over 75 starts in the gallery it falls from 58.3 to 0.3. `node benchmark.mjs` prints these numbers.

## Model

- Where a sign is in view, a visitor follows the shortest way: right under it, or up to 8 m straight ahead of it on that way.
- Without a sign, 65% go straight on and the rest pick any open way except back.
- Whoever has not arrived after 2.2 times the shortest way plus six steps is lost.
- “At forks” adds signs one by one where 32 practice visitors pass most and have a choice. The result counts 100 other visitors.

Reading, attention, crowds and emergencies are not modelled.

## Your plan

- **DXF**, ASCII, one floor. `LINE` and straight `LWPOLYLINE` become walls; unit and wall layer are read from the file and can be changed. The outside is closed by a rectangle. Leave gaps for doors, explode blocks, remove furniture and dimensions.
- **JSON** `wayfinding/1`: `size` [width, depth], `walls` as pairs of [x, z], `pillars` as [x, z, width], optional `start`, `goal` and `step`, all in metres with x to the east and z to the south. A saved placement opens again with its signs.
- **GLB** export: the geometry and one visitor's route in `scene.extras.tour`.

Limits: 2 MB, 4–500 m a side, 1,200 walls, 250 pillars, 3,600 points.

## Tested on 30 car parks

![Ten test car parks and three ways to place five signs](grid.png)

The [second page](../grid.html) asks whether a rule holds elsewhere. Each of 30 random grids gets five signs in three ways: spread evenly, at the five crossings with most aisles, and as solved by OR-Tools CP-SAT to cover as many forks as possible. The first 20 were used in the design. The last ten were not:

| Lost, mean of ten test car parks | Evenly | Largest forks | Solver |
|---|---:|---:|---:|
| default | 41.5% | 21.6% | 6.3% |
| one sign hidden | 49.7% | 29.1% | 16.6% |
| least used way first | 24.6% | 11.8% | 1.5% |

200 random placements lose 42.9% on average. The solver is not always best: in car park 23 it loses 38%, the largest forks only 2%.

To make the data again: `pip install -r requirements.txt`, then `python lab.py`. The page repeats all 27,000 walks in the browser and the tests compare them with Python.
