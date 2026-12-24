import { doorValue, roomValue } from "./attributes.js";
import { blocked, length } from "./geometry.js";
import { onTriangle, route } from "./building-core.js";

// Width and sill values are scenario inputs, not regulatory thresholds or IFC door measurements.
function supported(p, floor, radius) {
  if (!floor.top) return true;
  for (let i = 0; i < 8; i++) {
    const point = [
      p[0] + radius * Math.cos((i * Math.PI) / 4),
      p[1] + radius * Math.sin((i * Math.PI) / 4),
    ];
    if (!floor.top.some((t) => onTriangle(point, t))) return false;
  }
  return true;
}
export function filterGraph(g, profile = {}) {
  const { width = 0, door = 1, sill = 0, outage = false, slope = 0 } = profile;
  const portals = g.meta?.doors ?? [];
  const spaces = g.meta?.spaces ?? [];
  const widths = portals.map((d) => doorValue(d, profile).value);
  const excluded = spaces.filter(
    (r) =>
      r.f != null &&
      (roomValue(r, profile) === false ||
        (profile.restrictUnknown && roomValue(r, profile) == null)),
  );
  if (!width && !outage && !excluded.length) return g;
  const radius = width / 2;
  const valid = g.nodes.map(
    ({ p, f }) =>
      !excluded.some(
        (r) => r.f === f && r.floor.some((t) => onTriangle(p, t)),
      ) &&
      (!width ||
        ((portals.length || door >= width) &&
          sill <= 20 &&
          slope <= 8 &&
          !blocked(p, p, g.levels[f].walls, radius) &&
          supported(p, g.levels[f], radius))),
  );
  const adj = g.adj.map((edges, i) =>
    !valid[i]
      ? []
      : edges.filter((e) => {
          if (!valid[e.to]) return false;
          if (e.kind === "stairs") return !width;
          if (e.kind === "lift") return !outage;
          const { p, f } = g.nodes[i],
            q = g.nodes[e.to].p,
            floor = g.levels[f];
          if (
            excluded.some(
              (r) =>
                r.f === f &&
                r.floor.some((t) =>
                  onTriangle([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], t),
                ),
            )
          )
            return false;
          if (!width) return true;
          if (
            e.doors?.some(
              (index) => widths[index - 1] == null || widths[index - 1] < width,
            )
          )
            return false;
          return (
            !blocked(p, q, floor.walls, radius) &&
            supported([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], floor, radius)
          );
        }),
  );
  return { ...g, adj };
}

// Split each restricted point into two independent axes. This allows
// straight passage, but prohibits turning or changing lifts without room.
export function accessibleRoute(g, first, last, policy, profile) {
  const clear = filterGraph(g, profile);
  if (!profile.width || !profile.turn) return route(clear, first, last, policy);

  const nodes = [...g.nodes],
    orig = nodes.map((_, i) => i),
    vertical = [];
  for (let i = 0; i < g.nodes.length; i++) {
    if (i === first || i === last || !clear.adj[i].length) continue;
    const floor = g.levels[g.nodes[i].f],
      p = g.nodes[i].p;
    if (
      !blocked(p, p, floor.walls, profile.turn / 2) &&
      supported(p, floor, profile.turn / 2)
    )
      continue;
    vertical[i] = nodes.length;
    nodes.push(nodes[i]);
    orig.push(i);
  }
  const adj = nodes.map(() => []);
  clear.adj.forEach((edges, i) => {
    for (const e of edges) {
      if (e.kind === "lift" && (vertical[i] != null || vertical[e.to] != null))
        continue;
      const ns = e.kind === "walk" && nodes[i].p[0] === nodes[e.to].p[0];
      adj[ns ? (vertical[i] ?? i) : i].push({
        ...e,
        to: ns ? (vertical[e.to] ?? e.to) : e.to,
      });
    }
  });
  const r = route({ ...clear, nodes, adj }, first, last, policy);
  if (!r) return null;
  r.path = r.path.map((i) => orig[i]);
  r.steps = r.steps.map((e) => ({ ...e, from: orig[e.from], to: orig[e.to] }));
  r.signs = r.signs.map((s) => ({ ...s, node: orig[s.node] }));
  return r;
}

export const transferKey = "wayfinding.trip.v2";
export function defaultDesk(result) {
  const i = result.steps.findIndex((e) => e.kind !== "walk");
  return i >= 0 && i + 1 < result.steps.length
    ? i + 1
    : Math.floor(result.steps.length / 2);
}
// Keep only stage lengths, level numbers and vertical deltas. No XY coordinates or source names.
export function itinerary(g, result, desk, profile, synthetic) {
  if (
    !result ||
    !Number.isInteger(desk) ||
    desk < 0 ||
    desk > result.steps.length
  )
    throw Error("접수 지점을 확인하세요.");
  const legs = [];
  for (const [i, e] of result.steps.entries()) {
    const a = g.nodes[e.from],
      b = g.nodes[e.to];
    const item = {
      kind: e.kind,
      from: a.f + 1,
      to: b.f + 1,
      metres: e.kind === "walk" ? g.step : 0,
      rise: e.kind === "walk" ? 0 : Math.abs(g.levels[a.f].y - g.levels[b.f].y),
      offset: e.kind === "walk" ? 0 : length(a.p, b.p),
      before: i < desk,
    };
    const prev = legs.at(-1);
    // A continuous lift ride through intermediate levels is one boarding.
    if (
      prev &&
      prev.kind === item.kind &&
      prev.before === item.before &&
      (item.kind === "walk" ||
        (prev.offset === 0 &&
          item.offset === 0 &&
          Math.sign(prev.to - prev.from) === Math.sign(item.to - item.from)))
    ) {
      prev.to = item.to;
      prev.rise += item.rise;
      prev.metres += item.metres;
    } else legs.push(item);
  }
  if (legs.length > 64)
    throw Error("구간이 64개를 넘습니다. 경로를 나눠 주세요.");
  return {
    version: 2,
    synthetic,
    profile,
    grid: g.step,
    walk: result.walk,
    legs,
  };
}
export function readTrip(raw) {
  const trip = JSON.parse(raw);
  if (
    trip?.version !== 2 ||
    ![0.5, 1, 2].includes(trip.grid) ||
    !Array.isArray(trip.legs) ||
    !trip.legs.length ||
    trip.legs.length > 64 ||
    typeof trip.synthetic !== "boolean"
  )
    return null;
  const p = trip.profile;
  if (
    !p ||
    ![0, 5, 10].includes(p.slope ?? 0) ||
    ![0, 1.5, 1.8].includes(p.turn ?? 0) ||
    ![0, 0.9, 1.2].includes(p.width) ||
    ![0.8, 0.95, 1.3].includes(p.door) ||
    ![0, 15, 35].includes(p.sill) ||
    typeof p.outage !== "boolean"
  )
    return null;
  let sum = 0;
  for (const [i, l] of trip.legs.entries()) {
    const prev = trip.legs[i - 1];
    if (
      !["walk", "stairs", "lift"].includes(l.kind) ||
      typeof l.before !== "boolean" ||
      ![l.from, l.to].every((n) => Number.isInteger(n) && n > 0 && n <= 12) ||
      ![l.metres, l.offset, l.rise].every(
        (n) => Number.isFinite(n) && n >= 0 && n <= 50000,
      ) ||
      (prev && (prev.to !== l.from || (!prev.before && l.before))) ||
      (l.kind === "walk"
        ? l.metres <= 0 || l.from !== l.to || l.rise || l.offset
        : l.metres || !l.rise || l.from === l.to) ||
      (l.kind === "stairs" && p.width) ||
      (l.kind === "lift" && p.outage)
    )
      return null;
    sum += l.metres;
  }
  return sum === trip.walk ? trip : null;
}
