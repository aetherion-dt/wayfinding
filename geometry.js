// All coordinates are local metres. +x east, +z south, y up in the renderer.
export const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const check = (ok, text) => {
  if (!ok) throw Error(text);
};
const point = (p) =>
  Array.isArray(p) &&
  p.length === 2 &&
  p.every((n) => Number.isFinite(n) && Math.abs(n) < 1e5);
export function readPlan(raw) {
  const { size, walls, pillars = [], start, goal, step = 2 } = raw;
  check(
    point(size) && size.every((v) => v >= 4 && v <= 500),
    "도면 폭과 깊이는 4~500 m 범위여야 합니다.",
  );
  const inside = (p) => point(p) && p.every((v, i) => v >= 0 && v <= size[i]);
  check(
    Array.isArray(walls) &&
      walls.length <= 1200 &&
      walls.every(
        (l) =>
          Array.isArray(l) &&
          l.length === 2 &&
          l.every(inside) &&
          length(...l) > 0.001,
      ),
    "벽 선분을 확인하세요. 최대 1,200개입니다.",
  );
  check(
    Array.isArray(pillars) &&
      pillars.length <= 250 &&
      pillars.every(
        (p) =>
          Array.isArray(p) &&
          p.length === 3 &&
          inside(p.slice(0, 2)) &&
          p[2] >= 0.1 &&
          p[2] <= 8 &&
          Number.isFinite(p[2]),
      ),
    "기둥의 위치 또는 폭이 잘못되었습니다.",
  );
  check(
    [start, goal].every((p) => p === undefined || inside(p)),
    "출발점과 도착점은 도면 안에 있어야 합니다.",
  );
  check(
    Number.isFinite(step) && step >= 0.5 && step <= 10,
    "격자 간격은 0.5~10 m입니다.",
  );
  return { size, walls, pillars, start, goal, step };
}
export function dxf(text, scale, layer, step) {
  check([1, 0.001, 0.01, 0.3048].includes(scale), "단위를 선택하세요.");
  const lines = text
    .trim()
    .split(/\r?\n/)
    .map((s) => s.trim());
  let active = false,
    e = [],
    segments = [],
    ignored = 0;
  const flush = () => {
    if (!active || !e.length) return;
    const val = (k) => e.find((p) => p[0] === k)?.[1];
    if (layer && val(8) !== layer) return;
    if (val(0) === "LINE")
      segments.push([
        [+val(10), +val(20)],
        [+val(11), +val(21)],
      ]);
    else if (val(0) === "LWPOLYLINE") {
      check(
        !e.some(([k, v]) => k === 42 && +v !== 0),
        "곡선은 CAD에서 직선으로 분할하세요.",
      );
      let pts = [];
      for (const [k, v] of e) {
        if (k === 10) pts.push([+v, NaN]);
        if (k === 20 && pts.length) pts.at(-1)[1] = +v;
      }
      if (+val(70) & 1) pts.push(pts[0]);
      for (let i = 1; i < pts.length; i++) segments.push([pts[i - 1], pts[i]]);
    } else ignored++;
  };
  for (let i = 0; i < lines.length - 1; i += 2) {
    let code = +lines[i],
      v = lines[i + 1];
    if (code === 0) {
      flush();
      e = [];
      if (v === "ENDSEC") active = false;
    }
    if (code === 2 && v === "ENTITIES") active = true;
    if (active && !(code === 2 && v === "ENTITIES")) e.push([code, v]);
  }
  check(
    segments.length && segments.length <= 1200,
    "도면의 ENTITIES, 벽 레이어와 선분 수를 확인하세요.",
  );
  const pts = segments.flat(),
    xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  check(
    pts.every((p) => p.every(Number.isFinite)),
    "좌표가 누락된 DXF입니다.",
  );
  const left = Math.min(...xs),
    top = Math.max(...ys);
  const size = [
    (Math.max(...xs) - left) * scale,
    (top - Math.min(...ys)) * scale,
  ];
  const walls = segments.map((s) =>
    s.map(([x, y]) => [(x - left) * scale, (top - y) * scale]),
  );
  return { plan: readPlan({ size, walls, step }), ignored };
}
const cross = (a, b, p) =>
  (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
function gap(p, a, b) {
  const u = b[0] - a[0],
    v = b[1] - a[1];
  const t = Math.max(
    0,
    Math.min(1, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / (u * u + v * v || 1)),
  );
  return Math.hypot(p[0] - a[0] - u * t, p[1] - a[1] - v * t);
}
export const inside = (p, lines) =>
  lines.reduce(
    (b, [[x, y], [u, v]]) =>
      b ^
      Number(
        y > p[1] !== v > p[1] && p[0] < x + ((u - x) * (p[1] - y)) / (v - y),
      ),
    0,
  );
export function blocked(a, b, walls, r = 0.38) {
  for (const [p, q] of walls) {
    if (
      Math.min(a[0], b[0]) > Math.max(p[0], q[0]) + r ||
      Math.max(a[0], b[0]) < Math.min(p[0], q[0]) - r ||
      Math.min(a[1], b[1]) > Math.max(p[1], q[1]) + r ||
      Math.max(a[1], b[1]) < Math.min(p[1], q[1]) - r
    )
      continue;
    if (
      cross(a, b, p) * cross(a, b, q) <= 0 &&
      cross(p, q, a) * cross(p, q, b) <= 0 &&
      Math.max(Math.min(a[0], b[0]), Math.min(p[0], q[0])) <=
        Math.min(Math.max(a[0], b[0]), Math.max(p[0], q[0])) &&
      Math.max(Math.min(a[1], b[1]), Math.min(p[1], q[1])) <=
        Math.min(Math.max(a[1], b[1]), Math.max(p[1], q[1]))
    )
      return true;
    if (Math.min(gap(a, p, q), gap(b, p, q), gap(p, a, b), gap(q, a, b)) <= r)
      return true;
  }
  return false;
}
export function build(raw) {
  const plan = readPlan(raw),
    {
      size: [w, h],
      step,
      pillars,
      walls,
    } = plan;
  const barriers = walls.slice();
  for (const [x, z, d] of pillars) {
    let r = d / 2,
      pts = [
        [x - r, z - r],
        [x + r, z - r],
        [x + r, z + r],
        [x - r, z + r],
      ];
    pts.forEach((p, i) => barriers.push([p, pts[(i + 1) % 4]]));
  }
  const nx = Math.floor((w - 0.8) / step) + 1,
    nz = Math.floor((h - 0.8) / step) + 1;
  check(
    nx * nz <= 3600 && nx * nz * barriers.length <= 1600000,
    "격자 간격을 늘리거나 벽 레이어를 줄이세요.",
  );
  const points = [],
    edges = [],
    ids = new Map();
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const p = [
        (w - (nx - 1) * step) / 2 + i * step,
        (h - (nz - 1) * step) / 2 + j * step,
      ];
      if (
        blocked(p, p, barriers) ||
        pillars.some(
          ([x, z, d]) =>
            Math.max(Math.abs(x - p[0]), Math.abs(z - p[1])) < d / 2,
        )
      )
        continue;
      const id = points.length;
      points.push(p);
      edges.push([]);
      ids.set(i + j * nx, id);
      for (const k of [i ? i + j * nx - 1 : -1, i + (j - 1) * nx]) {
        const other = ids.get(k);
        if (other != null && !blocked(points[other], p, barriers)) {
          edges[id].push(other);
          edges[other].push(id);
        }
      }
    }
  const groups = [],
    seen = new Set();
  points.forEach((p, i) => {
    if (seen.has(i)) return;
    let group = [i];
    seen.add(i);
    for (const n of group)
      for (const v of edges[n])
        if (!seen.has(v)) {
          group.push(v);
          seen.add(v);
        }
    groups.push(group);
  });
  groups.sort((a, b) => b.length - a.length);
  check(
    groups[0]?.length >= 6,
    "연결된 보행 지점이 부족합니다. 격자를 좁혀 보세요.",
  );
  const nearest = (p, pool) =>
    pool.reduce((a, i) =>
      length(points[i], p) < length(points[a], p) ? i : a,
    );
  const all = points.map((_, i) => i);
  const start = nearest(plan.start || [0, h], plan.start ? all : groups[0]);
  const pool = groups.find((g) => g.includes(start)),
    goal = nearest(plan.goal || [w, 0], plan.goal ? all : pool);
  check(
    pool.includes(goal) && start !== goal && pool.length >= 6,
    "출발점과 목적지가 같거나 연결되지 않았습니다.",
  );
  check(
    (!plan.start || length(points[start], plan.start) <= step) &&
      (!plan.goal || length(points[goal], plan.goal) <= step),
    "지정 지점 근처에 보행 격자가 없습니다.",
  );
  const dist = points.map(() => Infinity),
    next = [],
    queue = [goal];
  dist[goal] = 0;
  for (const i of queue)
    for (const j of edges[i])
      if (!Number.isFinite(dist[j])) {
        dist[j] = dist[i] + 1;
        next[j] = i;
        queue.push(j);
      }
  check(dist[start] <= 500, "최단 경로가 500칸을 넘습니다. 구역을 나누세요.");
  // A remote board only guides a straight, unobstructed shortest-path approach.
  const coverage = points.map((p, i) => [i]);
  for (const i of pool) {
    let j = i;
    for (let t = 1; t * step <= 8 && j !== goal; t++) {
      j = next[j];
      if (length(points[i], points[j]) < t * step - 0.0001) break;
      coverage[j].push(i);
    }
  }
  return {
    plan,
    points,
    edges,
    dist,
    next,
    coverage,
    start,
    goal,
    pool,
    nearest: (p) => nearest(p, all),
    barriers,
  };
}
export function simulate(m, signs, seed = 1000, count = 100) {
  const { start, goal, points, edges, dist, next, coverage, plan } = m;
  const guided = new Set(signs.flatMap((i) => coverage[i]));
  const limit = Math.ceil(dist[start] * 2.2) + 6;
  const paths = [],
    traffic = new Uint32Array(points.length);
  let wrong = 0,
    miss = 0,
    extra = 0;
  for (let t = 0; t < count; t++) {
    let state = ((seed + t + 1) * 2654435761) >>> 0;
    const path = [start];
    while (path.length <= limit && path.at(-1) !== goal) {
      const i = path.at(-1);
      let j = next[i];
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      if (!guided.has(i)) {
        const prev = path.at(-2),
          options = edges[i].filter((n) => n !== prev);
        const straight =
          prev == null
            ? undefined
            : options.find(
                (n) => length(points[n], points[prev]) > 1.9 * plan.step,
              );
        const f = state / 4294967296;
        j =
          straight != null && f < 0.65
            ? straight
            : (options[
                Math.floor(
                  (straight == null ? f : (f - 0.65) / 0.35) * options.length,
                )
              ] ?? prev);
      }
      if (dist[j] > dist[i]) wrong++;
      path.push(j);
    }
    if (path.at(-1) !== goal) miss++;
    else extra += (path.length - 1 - dist[start]) * plan.step;
    for (const i of path) traffic[i]++;
    paths.push(path);
  }
  return {
    miss,
    wrong: wrong / count,
    extra: miss === count ? null : extra / (count - miss),
    paths,
    traffic: Array.from(traffic),
    limit,
  };
}
export function arrange(m, budget) {
  const { pool, goal, dist, start, edges, coverage } = m;
  const candidates = pool.filter((i) => i !== goal).sort((a, b) => a - b);
  const k = Math.min(budget, candidates.length);
  const base = Array.from(
    { length: k },
    (_, i) => candidates[Math.floor(((i + 0.5) * candidates.length) / k)],
  );
  const chosen = [],
    covered = new Set();
  let traffic = simulate(m, [], 0, 32).traffic;
  while (chosen.length < k) {
    let best = -1,
      score = -1;
    for (const i of candidates) {
      if (chosen.includes(i)) continue;
      const gain = coverage[i].reduce(
        (acc, j) =>
          acc +
          (covered.has(j)
            ? 0
            : (traffic[j] + 1) * (edges[j].length - 1) * (j === start ? 2 : 1)),
        0,
      );
      if (gain > score) {
        score = gain;
        best = i;
      }
    }
    chosen.push(best);
    coverage[best].forEach((j) => covered.add(j));
    traffic = simulate(m, chosen, 0, 32).traffic;
  }
  return { base, chosen };
}
