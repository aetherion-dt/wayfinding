# Robots: several machines, one building

![Four robots, one lift](robots.png)

The [robots](../robots.html) page gives each robot a delivery, a cleaning area or patrol points on the same plan that people use. It compares two timetables:

- **Shortest routes only**: every robot goes as if it were alone. The sample then has 6 meetings, where two robots want the same cell or the same lift.
- **Giving way**: robots are planned one after the other in the order of the list. Each finds the earliest arrival that keeps clear of those above it. The sample ends without a meeting, 41 seconds later (3:28 instead of 2:47).

For every wait the page names the robot that caused it and the place. A job that cannot be done says why: a door too narrow, a closed door, no lift.

## Model

| Assumed, not measured | Value |
|---|---|
| moving | 1 m/s |
| lift | 1.5 m/s, plus 10 s to board, one robot at a time |
| loading, unloading | 20 s, 30 s |
| patrol point | 5 s |
| cleaning | 1 s for each cell of 1 m |

Robots keep one cell and one second apart. They wait on the floor, never inside a lift. A cleaning job crosses every cell of its area that the robot can reach, lane by lane.

Planning in order of priority is quick and easy to explain, but not the best possible: another order can finish earlier. Moving a job up the list changes who waits.

## Checks

The arrival times equal an exhaustive search on small random grids. Exported timetables are checked again in Python: no two robots share a cell, swap places or overlap in the lift.

## Limits

People, battery, blocked corridors, turning time and the shape of a robot other than its width are not modelled. Nothing here talks to a real robot or lift. The JSON `wayfinding-fleet/1` holds places and times for other tools to read.
