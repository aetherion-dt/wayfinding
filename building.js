import {
  accessibleRoute,
  defaultDesk,
  itinerary,
  transferKey,
} from "./mobility.js";
import * as T from "./three.module.min.js";
import { network } from "./building-core.js";
import { length } from "./geometry.js";
const $ = (id) => document.getElementById(id),
  map = $("plan"),
  stack = $("stack");
let g,
  parts,
  first,
  last,
  result,
  tool = "start",
  pending = null,
  progress = 0,
  frame,
  drag,
  unproject,
  source;
let yaw = 0.57,
  expanded = false,
  loading = false;
const level = () => $("floor").selectedIndex;
const levelName = (f) => "L" + String(f + 1).padStart(2, "0");
const kind = (k) => (k === "lift" ? "EV" : "ST");
const message = (text) => ($("message").textContent = text);
const basename = (i) => levelName(g.nodes[i].f);
const coord = (i) => {
  const [x, z] = g.nodes[i].p;
  return [+(x - g.x0).toFixed(3), +(z - g.z0).toFixed(3)];
};
const scene = new T.Scene(),
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 3000);
const renderer = new T.WebGLRenderer({
  canvas: stack,
  antialias: true,
  alpha: true,
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
scene.add(new T.HemisphereLight(0xffffff, 0x8ca1ae, 1.9));
const sun = new T.DirectionalLight(0xffffff, 2.1);
sun.position.set(4, 12, 6);
scene.add(sun);
const world = new T.Group();
scene.add(world);
const ball = new T.SphereGeometry(1, 22, 12),
  tube = new T.CylinderGeometry(1, 1, 1, 10);
const mats = new Map();
function material(color, flat = false) {
  const k = color + ":" + flat;
  if (!mats.has(k))
    mats.set(
      k,
      flat
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshLambertMaterial({ color, side: T.DoubleSide }),
    );
  return mats.get(k);
}
let gap, scale, marker;
function xyz(i) {
  const {
    p: [x, z],
    f,
  } = g.nodes[i];
  return new T.Vector3(
    x - g.x0 - g.w / 2,
    gap * f + 0.52 * scale,
    z - g.z0 - g.h / 2,
  );
}
function dot(i, color, r) {
  const mesh = new T.Mesh(ball, material(color, true));
  mesh.position.copy(xyz(i));
  mesh.scale.setScalar(r * scale);
  world.add(mesh);
  return mesh;
}
function line(a, b, color, r) {
  const diff = b.clone().sub(a);
  const mesh = new T.Mesh(tube, material(color, true));
  mesh.scale.set(r * scale, diff.length(), r * scale);
  mesh.position.copy(a).lerp(b, 0.5);
  if (Math.abs(diff.y) > 0.01) {
    const key = "overlay" + color;
    if (!mats.has(key))
      mats.set(
        key,
        new T.MeshBasicMaterial({
          color,
          depthTest: false,
          depthWrite: false,
          transparent: true,
          opacity: 0.82,
        }),
      );
    mesh.material = mats.get(key);
    mesh.renderOrder = 5;
  }
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), diff.normalize());
  world.add(mesh);
}
function rebuild() {
  world.children.forEach((o) => {
    if (o.geometry !== ball && o.geometry !== tube) o.geometry.dispose();
  });
  world.clear();
  scale = Math.max(g.w, g.h) / 30;
  gap = scale * (expanded ? 17 : 11.7);
  const batches = new Map();
  function triangle(color, a, b, c) {
    if (!batches.has(color)) batches.set(color, []);
    batches.get(color).push(...a, ...b, ...c);
  }
  g.levels.forEach((floor, f) => {
    const v = ([x, z], dy = 0) => [
      x - g.x0 - g.w / 2,
      f * gap + dy * scale,
      z - g.z0 - g.h / 2,
    ];
    for (const t of floor.top)
      triangle(
        f === level() ? 0xc0e1df : 0x90acb9,
        ...t.map(([x, , z]) => v([x, z])),
      );
    for (const [a, b] of floor.walls) {
      const col = f === level() ? 0x4c8995 : 0x486577;
      triangle(col, v(a), v(b), v(a, 1.05));
      triangle(col, v(b), v(b, 1.05), v(a, 1.05));
      triangle(0xeafaf8, v(a, 1.05), v(b, 1.05), v(a, 1.15));
      triangle(0xeafaf8, v(b, 1.05), v(b, 1.15), v(a, 1.15));
    }
  });
  for (const [color, positions] of batches) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    world.add(new T.Mesh(geo, material(color)));
  }
  for (const { a, b, kind } of g.links) {
    const color = kind === "stairs" ? 0xffb55c : 0x87b9ff;
    line(xyz(a), xyz(b), color, 0.085);
    dot(a, color, 0.31);
    dot(b, color, 0.31);
  }
  if (result) {
    for (const e of result.steps) {
      const c = e.kind === "walk" ? 0x00725e : 0x04efbb;
      line(xyz(e.from), xyz(e.to), c, 0.185);
    }
    for (const s of result.signs) dot(s.node, 0x00ce9b, 0.3);
  }
  dot(first, 0x1b56dd, 0.47);
  dot(last, 0xf57449, 0.5);
  marker = dot(first, 0xffca46, 0.42);
  draw3();
}
function draw3() {
  const w = stack.clientWidth,
    h = stack.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  const mid = (gap * (g.levels.length - 1)) / 2;
  const pitch = g.levels.length > 1 ? 0.44 : 0.85;
  const width = Math.abs(Math.cos(yaw)) * g.w + Math.abs(Math.sin(yaw)) * g.h;
  const depth = Math.abs(Math.sin(yaw)) * g.w + Math.abs(Math.cos(yaw)) * g.h;
  const half =
    Math.max(
      ((width + 2 * scale) * h) / w,
      (mid * 2 + 2 * scale) * Math.cos(pitch) + depth * Math.sin(pitch),
    ) * 0.55;
  Object.assign(cam, {
    left: (-half * w) / h,
    right: (half * w) / h,
    top: half,
    bottom: -half,
  });
  cam.position.set(
    Math.sin(yaw) * Math.cos(pitch) * 1200,
    mid + Math.sin(pitch) * 1200,
    Math.cos(yaw) * Math.cos(pitch) * 1200,
  );
  cam.lookAt(0, mid, 0);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  marker.visible = !!result;
  if (result) {
    const [a, b, t] = cursor();
    marker.position.copy(xyz(a)).lerp(xyz(b), t);
  }
  const labels = $("levelLabels");
  if (labels.childElementCount !== g.levels.length)
    labels.replaceChildren(
      ...g.levels.map((_, i) => {
        const e = document.createElement("span");
        e.textContent = levelName(i);
        return e;
      }),
    );
  g.levels.forEach((_, i) => {
    const p = new T.Vector3(0, i * gap, 0).project(cam);
    const e = labels.children[i];
    e.style.top = ((1 - p.y) * h) / 2 - 11 + "px";
    e.className = i === level() ? "mint" : "";
  });
  renderer.render(scene, cam);
}
function cursor() {
  const path = result.path,
    v = progress * (path.length - 1),
    i = Math.floor(v);
  return [path[i], path[i + 1] ?? path[i], v - i];
}
function drawMap() {
  const f = level(),
    floor = g.levels[f],
    w = map.clientWidth,
    h = map.clientHeight,
    dpr = Math.min(devicePixelRatio, 2);
  const k = Math.min((w - 32) / g.w, (h - 36) / g.h),
    dx = (w - g.w * k) / 2 - g.x0 * k,
    dz = (h - g.h * k) / 2 - g.z0 * k;
  unproject = (x, y) => [(x - dx) / k, (y - dz) / k];
  const c = map.getContext("2d");
  map.width = w * dpr;
  map.height = h * dpr;
  c.scale(dpr, dpr);
  const screen = ([x, z]) => [x * k + dx, z * k + dz];
  function path(points, col, weight) {
    c.beginPath();
    points.forEach((p, i) =>
      i ? c.lineTo(...screen(p)) : c.moveTo(...screen(p)),
    );
    if (weight) {
      c.lineWidth = weight;
      c.strokeStyle = col;
      c.stroke();
    } else {
      c.fillStyle = col;
      c.fill();
    }
  }
  function mark(p, color, label, r) {
    const [x, y] = screen(p);
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fillStyle = color;
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = "white";
    c.stroke();
    c.fillStyle = "white";
    c.font = "bold 11px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(label, x, y + 0.5);
  }
  for (const t of floor.top)
    path(
      t.map(([x, , z]) => [x, z]),
      "white",
    );
  c.fillStyle = "#d3dee0";
  for (const i of floor.nodes) {
    const [x, y] = screen(g.nodes[i].p);
    c.fillRect(x - 1, y - 1, 2, 2);
  }
  for (const wall of floor.walls) path(wall, "#253e4c", 2.7);
  if (result) {
    for (const e of result.steps)
      if (e.kind === "walk" && g.nodes[e.from].f === f)
        path([g.nodes[e.from].p, g.nodes[e.to].p], "#00a783", 5);
    for (const s of result.signs)
      if (g.nodes[s.node].f === f && s.arrow.length === 1)
        mark(g.nodes[s.node].p, "#007762", s.arrow, 9);
  }
  for (const l of g.links)
    for (const i of [l.a, l.b])
      if (g.nodes[i].f === f)
        mark(
          g.nodes[i].p,
          l.kind === "lift" ? "#3669b3" : "#af6014",
          kind(l.kind),
          13,
        );
  const used = new Set(result?.steps.flatMap((e) => e.doors ?? []));
  for (const d of g.meta?.doors ?? [])
    if (d.f === f && d.mapped)
      mark(
        d.center,
        used.has(d.index) ? "#007762" : "#87521e",
        "D" + d.index,
        12,
      );
  for (const [i, col, label] of [
    [first, "#2153be", "S"],
    [last, "#e35a28", "E"],
  ])
    if (g.nodes[i].f === f) mark(g.nodes[i].p, col, label, 12);
  if (result && progress > 0 && progress < 1) {
    const [a, b, t] = cursor();
    if (g.nodes[a].f === f)
      mark(
        g.nodes[a].p.map((n, i) => n + (g.nodes[b].p[i] - n) * t),
        "#ed9d14",
        "",
        6,
      );
  }
}
function pause() {
  cancelAnimationFrame(frame);
  frame = null;
  $("play").textContent = "▶ 경로 재생";
}
import { renderAttributes } from "./attribute-panel.js";
let doorEdits = {},
  spaceEdits = {};
const flags = ["useOverall", "fillMissing", "restrictUnknown"];
for (const key of flags) $(key).onchange = () => update();
function profile() {
  return {
    doorEdits,
    spaceEdits,
    doorCount: g.meta?.doors.length ?? 0,
    ...Object.fromEntries(flags.map((key) => [key, $(key).checked])),
    width: +$("width").value,
    door: +$("door").value,
    sill: +$("sill").value,
    turn: +$("turn").value,
    slope: +$("slope").value,
    outage: $("outage").checked,
  };
}
function deskInfo() {
  const index = +$("desk").value;
  const before =
    result.steps.slice(0, index).filter((e) => e.kind === "walk").length *
    g.step;
  $("deskInfo").textContent =
    basename(result.path[index]) +
    " · 접수 전 " +
    before +
    "m / 후 " +
    (result.walk - before) +
    "m";
}
$("desk").oninput = () => {
  pause();
  deskInfo();
  seek(+$("desk").value / result.steps.length);
};
$("transfer").onclick = () => {
  if (!result || loading) return;
  try {
    const trip = itinerary(
      g,
      result,
      +$("desk").value,
      profile(),
      source.includes("합성"),
    );
    sessionStorage.setItem(transferKey, JSON.stringify(trip));
    location.assign("/arrival#ifc");
  } catch (e) {
    message(e.message);
  }
};
for (const id of ["width", "door", "sill", "turn", "slope", "outage"])
  $(id).onchange = () => {
    if (g && !loading) update();
  };
function update() {
  pause();
  progress = 0;
  $("move").value = 0;
  const rules = profile();
  result = accessibleRoute(g, first, last, $("policy").value, rules);
  renderAttributes(g.meta, rules, result, update);
  $("transfer").disabled = $("desk").disabled = !result;
  if (result) {
    $("desk").max = result.steps.length;
    $("desk").value = defaultDesk(result);
    deskInfo();
  } else $("deskInfo").textContent = "경로 없음 · 전송 불가";
  message(
    result
      ? ""
      : rules.width && !rules.doorCount && rules.door < rules.width
        ? "가정한 문폭이 필요한 통로 폭보다 좁습니다."
        : rules.width && rules.slope > 8
          ? "가정한 경사가 모형의 8% 한도를 초과합니다."
          : rules.width && rules.sill > 20
            ? "가정한 문턱이 모형의 20 mm 한도를 초과합니다."
            : "현재 격자와 조건에서 연결 경로가 없습니다. 층간 연결을 확인하거나 더 촘촘한 격자로 다시 계산하세요. 격자 변경 시 수동 편집이 초기화됩니다.",
  );
  $("play").disabled = $("move").disabled = $("save").disabled = !result;
  $("summary").innerHTML = [
    ["수평 보행", result ? result.walk + " m" : "—"],
    [
      "층간 이동",
      result
        ? result.steps.filter((e) => e.kind !== "walk").length + "회"
        : "—",
    ],
    ["경로 비용", result ? +result.cost.toFixed(1) : "—"],
  ]
    .map(
      ([k, v]) =>
        "<div><small>" + k + "</small><strong>" + v + "</strong></div>",
    )
    .join("");
  $("route").replaceChildren();
  for (const s of result?.signs ?? []) {
    const b = document.createElement("button");
    b.textContent =
      basename(s.node) +
      " " +
      s.arrow +
      (s.target === g.nodes[s.node].f ? "" : " → " + levelName(s.target));
    b.onclick = () => {
      pause();
      seek(s.i / (result.path.length - 1));
    };
    $("route").append(b);
  }
  $("position").textContent = basename(first) + " → " + basename(last);
  $("count").textContent = "층간 연결 검토 · " + g.links.length + "개";
  $("links").replaceChildren();
  for (const l of g.links) {
    const b = document.createElement("button");
    b.textContent =
      kind(l.kind) +
      " " +
      basename(l.a) +
      " ↔ " +
      basename(l.b) +
      " (" +
      coord(l.a).join(",") +
      ") 삭제";
    b.onclick = () => {
      g.links.splice(g.links.indexOf(l), 1);
      for (const [a, b] of [
        [l.a, l.b],
        [l.b, l.a],
      ])
        g.adj[a] = g.adj[a].filter((e) => e.to !== b || e.kind !== l.kind);
      update();
    };
    $("links").append(b);
  }
  rebuild();
  drawMap();
}
function seek(v) {
  progress = v;
  $("move").value = Math.round(v * 1000);
  const [a, b, t] = cursor();
  const f = g.nodes[t < 0.5 ? a : b].f;
  if (f !== level()) {
    $("floor").selectedIndex = f;
    rebuild();
  } else draw3();
  $("position").textContent = levelName(f) + " · " + Math.round(v * 100) + "%";
  drawMap();
}
function select(toolName) {
  pending = null;
  tool = toolName;
  document
    .querySelectorAll("[data-tool]")
    .forEach((b) => b.classList.toggle("on", b.dataset.tool === tool));
  $("info").textContent =
    tool === "start"
      ? "지도에서 출발 지점을 선택하세요."
      : tool === "end"
        ? "층을 바꾼 뒤 도착 지점을 선택하세요."
        : "연결할 두 층의 지점을 차례로 선택하세요.";
}
function reset(model, name, sample = false) {
  const graph = network(model, +$("grid").value);
  if (model !== parts) {
    doorEdits = {};
    spaceEdits = {};
    for (const key of flags)
      $(key).checked = sample && key !== "restrictUnknown";
    $("objects").open = true;
    if (sample) $("width").value = 0.9;
  }
  g = graph;
  parts = model;
  source = name;
  $("status").textContent =
    source +
    "　·　" +
    g.levels.length +
    "개 층　·　" +
    g.nodes.length.toLocaleString("en-US") +
    "개 보행 지점";
  $("floor").replaceChildren(
    ...g.levels.map(
      (l, i) =>
        new Option(
          levelName(i) + "　+" + (l.y - g.levels[0].y).toFixed(1) + " m",
          i,
        ),
    ),
  );
  first = g.nearest(0, [g.x0 + g.w * 0.08, g.z0 + g.h * 0.88]);
  last = g.nearest(g.levels.length - 1, [g.x0 + g.w * 0.92, g.z0 + g.h * 0.12]);
  select("start");
  $("policy").value = "all";
  update();
}
async function load(file, sample = false) {
  if (loading) return;
  loading = true;
  $("busy").hidden = false;
  $("accessPanel").inert = true;
  document.querySelector("article").inert = true;
  $("save").disabled = true;
  try {
    if (file && file.size > 20000000)
      throw Error("20 MB 이하의 IFC 파일을 선택하세요.");
    const bytes = new Uint8Array(
      await (file
        ? file.arrayBuffer()
        : fetch(sample ? "/doors.ifc" : "/example.ifc").then((r) =>
            r.arrayBuffer(),
          )),
    );
    if (!new TextDecoder().decode(bytes.slice(0, 100)).includes("ISO-10303-21"))
      throw Error("STEP 형식의 IFC 파일이 필요합니다.");
    const model = await new Promise((resolve, reject) => {
      const worker = new Worker("/ifc-worker.js", { type: "module" });
      const done = (error, data) => {
        clearTimeout(timer);
        worker.terminate();
        if (error) reject(Error(error));
        else resolve(data);
      };
      const timer = setTimeout(
        () => done("IFC 처리 시간이 초과되었습니다."),
        30000,
      );
      worker.onmessage = (e) => done(e.data.error, e.data.pieces);
      worker.onerror = () =>
        done("IFC 모듈을 불러오지 못했습니다. npm ci 설치를 확인하세요.");
      worker.postMessage(bytes, [bytes.buffer]);
    });
    reset(
      model,
      file
        ? "IFC · 로컬 도면"
        : sample
          ? "IFC4 · 문폭 합성 예시"
          : "IFC4 · 합성 예시",
      sample,
    );
  } catch (e) {
    message(e.message || "IFC 형식을 확인하세요.");
  } finally {
    loading = false;
    $("busy").hidden = true;
    $("accessPanel").inert = false;
    document.querySelector("article").inert = !g;
    $("save").disabled = !result;
    $("file").value = "";
  }
}
map.onclick = (e) => {
  const r = map.getBoundingClientRect(),
    p = unproject(e.clientX - r.left, e.clientY - r.top),
    i = g.nearest(level(), p);
  if (length(p, g.nodes[i].p) > g.step)
    return message("보행 지점 가까이 선택하세요.");
  if (tool === "start" || tool === "end") {
    if (i === (tool === "start" ? last : first))
      return message("다른 지점을 선택하세요.");
    if (tool === "start") {
      first = i;
      select("end");
    } else last = i;
  } else {
    if (pending === null) {
      pending = i;
      $("info").textContent = basename(i) + " 선택됨 · 다른 층을 선택하세요.";
      return;
    }
    try {
      g.connect(pending, i, tool);
    } catch (e) {
      return message(e.message);
    }
    select(tool);
  }
  update();
};
$("floor").onchange = () => {
  pause();
  drawMap();
  rebuild();
};
$("policy").onchange = update;
$("grid").onchange = () => {
  try {
    reset(parts, source);
  } catch (e) {
    $("grid").value = g.step;
    message(e.message);
  }
};
$("gates").onclick = () => example(true);
$("demo").onclick = () => example(false);
function example(sample) {
  $("width").value = 0;
  $("turn").value = 0;
  $("slope").value = 0;
  $("sill").value = 0;
  $("door").value = 1.3;
  $("outage").checked = false;
  $("grid").value = 1;
  load(null, sample);
}
$("file").onchange = (e) => {
  if (e.target.files[0]) load(e.target.files[0]);
};
document
  .querySelectorAll("[data-tool]")
  .forEach((b) => (b.onclick = () => select(b.dataset.tool)));
$("reset").onclick = () => {
  yaw = 0.57;
  expanded = false;
  $("spread").textContent = "층 펼치기";
  rebuild();
};
$("spread").onclick = () => {
  expanded = !expanded;
  $("spread").textContent = expanded ? "층 모으기" : "층 펼치기";
  rebuild();
};
stack.onpointerdown = (e) => {
  drag = [e.clientX, yaw];
  stack.setPointerCapture(e.pointerId);
};
stack.onpointermove = (e) => {
  if (drag) {
    yaw = drag[1] - (e.clientX - drag[0]) * 0.009;
    draw3();
  }
};
stack.onlostpointercapture = () => (drag = null);
$("move").oninput = (e) => {
  pause();
  seek(+e.target.value / 1000);
};
$("play").onclick = () => {
  if (frame) return pause();
  const offset = progress === 1 ? 0 : progress,
    start = performance.now();
  $("play").textContent = "Ⅱ 일시정지";
  function tick(now) {
    const n = Math.min(1, offset + (now - start) / 12000);
    seek(n);
    if (n < 1) frame = requestAnimationFrame(tick);
    else pause();
  }
  frame = requestAnimationFrame(tick);
};
$("save").onclick = () => {
  const out = {
    schema: "wayfinding-levels/1",
    modelOnly: true,
    units: "m",
    axis: "local x right, z down, level index",
    policy: $("policy").value,
    profile: profile(),
    deskStep: +$("desk").value,
    walk: result.walk,
    cost: result.cost,
    path: result.path.map((i) => [...coord(i), g.nodes[i].f + 1]),
    signs: result.signs.map((s) => ({
      step: s.i,
      arrow: s.arrow,
      toLevel: s.target + 1,
    })),
  };
  const a = document.createElement("a");
  a.download = "route.json";
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(out)], { type: "application/json" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
new ResizeObserver(() => {
  if (g) {
    drawMap();
    draw3();
  }
}).observe(stack);
load();
