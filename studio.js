import { build, arrange, simulate, dxf, length } from "./geometry.js";
const $ = (id) => document.getElementById(id),
  map = $("map"),
  ctx = map.getContext("2d");
const pi = Math.PI,
  rad = pi / 180;
let m,
  base,
  signs,
  original,
  current,
  tool = "sign",
  selected,
  mode,
  history = [],
  trial = 0,
  heat = false;
let eye,
  at,
  pos,
  yaw,
  frame = 0,
  project,
  source,
  warning = "",
  drag;
const say = (text) => ($("notice").textContent = text);
const point = (i) => m.points[i];
const angle = (a, b) => Math.atan2(b[0] - a[0], a[1] - b[1]);
const turn = (t) => Math.atan2(Math.sin(t), Math.cos(t));
const dir = (a, b) =>
  ["↑", "→", "↓", "←"][(Math.round(angle(a, b) / (pi / 2)) + 4) % 4];
const meters = (n) => Number(n.toFixed(2)) + " m";
function setPlan(raw, name, warn = "") {
  const model = build(raw);
  stop();
  m = model;
  at = m.start;
  pos = point(at);
  yaw = 0;
  eye?.build(m);
  source = name;
  warning = warn;
  const n = Math.min(15, m.pool.length - 1),
    count = Math.min(n, +$("budget").value || 6);
  $("budget").replaceChildren(
    ...Array.from({ length: n }, (_, i) => new Option(i + 1, i + 1)),
  );
  $("budget").value = count;
  $("status").textContent = name + "　/　단층 모형 · 모의 보행";
  $("dimensions").textContent =
    m.plan.size.map((v) => +v.toFixed(2)).join(" × ") +
    " m　·　" +
    m.pool.length +
    " 지점";
  $("help").textContent = "표지를 누른 뒤 이동할 지점을 선택하세요.";
  choose("sign");
  auto();
  home();
  say(warn);
}
function auto() {
  stop();
  const layout = arrange(m, +$("budget").value);
  base = layout.base;
  original = simulate(m, base);
  history = [];
  trial = 0;
  apply(layout.chosen, "자동 배치", false);
}
function apply(ids, label, remember = true) {
  stop();
  choose("sign");
  say(warning);
  if (remember) history.push({ ids: signs, label: mode });
  if (history.length > 50) history.shift();
  signs = ids;
  selected = null;
  mode = label;
  current = simulate(m, ids);
  $("seek").value = 0;
  $("undo").disabled = !history.length;
  eye?.signs(ids);
  score();
  draw();
}
function score() {
  const stat = (label, key, unit, digits) => {
    const before = original[key],
      after = current[key];
    const value = (n) => (n == null ? "—" : n.toFixed(digits) + unit);
    let delta = "";
    if (before != null && after != null) {
      const d = +(after - before).toFixed(digits);
      delta =
        '<span class="' +
        (d > 0 ? "bad" : "") +
        '">' +
        (d > 0 ? "+" : "") +
        d +
        (key === "miss" ? "%p" : unit) +
        "</span>";
    }
    return (
      "<div><small>" +
      label +
      "</small><strong>" +
      value(after) +
      delta +
      "</strong><small>기준 " +
      value(before) +
      "</small></div>"
    );
  };
  $("score").innerHTML =
    '<div class="intro"><small>가상 방문 100회</small><strong>' +
    mode +
    "</strong><small>표지 " +
    signs.length +
    "개 · 기준 대비 증감</small></div>" +
    stat("미도달률", "miss", "%", 0) +
    stat("평균 오회전", "wrong", "회", 2) +
    stat("평균 추가 거리", "extra", " m", 1);
  $("note").textContent =
    "격자 " +
    meters(m.plan.step) +
    " · 최단 " +
    meters(m.dist[m.start] * m.plan.step) +
    " · " +
    current.limit +
    "회 이동 제한 · 거리 평균은 도착자만 집계 · 실측 아님";
}
function draw() {
  if (!m || !pos) return;
  const { width: w, height: h } = map.getBoundingClientRect(),
    dpr = Math.min(devicePixelRatio, 2);
  if (map.width !== Math.round(w * dpr) || map.height !== Math.round(h * dpr)) {
    map.width = Math.round(w * dpr);
    map.height = Math.round(h * dpr);
  }
  const [W, H] = m.plan.size,
    k = Math.min((w - 32) / W, (h - 30) / H),
    ox = (w - W * k) / 2,
    oz = (h - H * k) / 2;
  project = (x, y) => [(x - ox) / k, (y - oz) / k];
  const screen = ([x, z]) => [ox + x * k, oz + z * k];
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#fbfcf9";
  ctx.fillRect(ox, oz, W * k, H * k);
  ctx.strokeStyle = "#263e4a";
  ctx.lineWidth = 3;
  ctx.strokeRect(ox, oz, W * k, H * k);
  const line = (pts, color, width, dash = []) => {
    ctx.beginPath();
    pts.forEach((p, i) =>
      i ? ctx.lineTo(...screen(p)) : ctx.moveTo(...screen(p)),
    );
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const dot = (p, r, color, text = "", ink = "white") => {
    const [x, z] = screen(p);
    ctx.beginPath();
    ctx.arc(x, z, r, 0, 2 * pi);
    ctx.fillStyle = color;
    ctx.fill();
    if (text) {
      ctx.fillStyle = ink;
      ctx.font = "bold " + Math.max(10, r * 1.45) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, x, z + 0.5);
    }
  };
  for (const i of m.pool) {
    if (heat && current.traffic[i])
      dot(
        point(i),
        m.plan.step * k * 0.68,
        "rgba(255,134,37," + Math.min(0.76, current.traffic[i] / 100) + ")",
      );
    dot(point(i), 1.25, "#c8d5d7");
  }
  for (const wall of m.plan.walls) line(wall, "#314855", Math.max(3, 0.15 * k));
  for (const [x, z, d] of m.plan.pillars) {
    const [u, v] = screen([x, z]);
    ctx.fillStyle = "#395468";
    ctx.fillRect(u - (d * k) / 2, v - (d * k) / 2, d * k, d * k);
  }
  ctx.lineJoin = "round";
  line(current.paths[trial].map(point), "#009e87", 4);
  line(
    original.paths[trial].map((i) => point(i).map((n) => n - 2 / k)),
    "#da7336",
    2.5,
    [6, 4],
  );
  const radius = Math.max(6, Math.min(11, k * m.plan.step * 0.34));
  for (const i of signs) {
    dot(point(i), radius + 1.5, "white");
    dot(
      point(i),
      radius,
      selected === i ? "#e18b18" : "#153842",
      dir(point(i), point(m.next[i])),
    );
  }
  for (const [id, name] of [
    [m.start, "S"],
    [m.goal, "E"],
  ]) {
    const [x, z] = screen(point(id));
    ctx.fillStyle = "#0b5d50";
    ctx.font = "bold 12px monospace";
    ctx.textAlign = "center";
    ctx.fillText(name, x + 14, z > 34 ? z - 14 : z + 17);
    if (id === m.goal) dot(point(id), 7, "#008572", "E");
  }
  const [x, z] = screen(pos);
  ctx.save();
  ctx.translate(x, z);
  ctx.rotate(yaw);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, Math.min(56, k * 4), -pi * 0.69, -pi * 0.31);
  ctx.fillStyle = "#2974e336";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(8, 8);
  ctx.lineTo(0, 5);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fillStyle = "#205cd0";
  ctx.fill();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
  $("trial").textContent =
    trial +
    1 +
    " / 100 · " +
    (current.paths[trial].at(-1) === m.goal ? "도착" : "미도달");
  $("direction").textContent =
    ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
      ((Math.round(yaw / (pi / 4)) % 8) + 8) % 8
    ] +
    " · " +
    Math.round((((yaw / rad) % 360) + 360) % 360) +
    "°";
  $("loc").textContent = pos.map((n) => n.toFixed(1)).join(" , ") + " m";
  $("progress").textContent =
    meters(+$("seek").value * (current.paths[trial].length - 1) * m.plan.step) +
    " / " +
    meters((current.paths[trial].length - 1) * m.plan.step);
  const visible = signs.find((i) => m.coverage[i].includes(at));
  $("hud").textContent =
    at === m.goal
      ? "목적지 도착"
      : visible == null
        ? "모형상 안내 없음"
        : "모형상 안내 " + dir(point(at), point(m.next[at])) + " · 북쪽 기준";
  eye?.draw(pos, yaw);
}
function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  $("tour").textContent = "▶ 경로 투어";
  if (m && at != null && point(at)) pos = point(at);
}
function home() {
  stop();
  $("seek").value = 0;
  at = m.start;
  pos = point(at);
  yaw = angle(pos, point(m.next[at]));
  draw();
}
function choose(value) {
  tool = value;
  selected = null;
  document
    .querySelectorAll("[data-tool]")
    .forEach((b) => b.classList.toggle("on", b.dataset.tool === tool));
  $("help").textContent = {
    sign: "표지를 누른 뒤 이동할 지점을 선택하세요.",
    camera: "연결된 지점을 누르면 3D 카메라가 이동합니다.",
    start: "새 출발점을 선택하면 배치를 다시 계산합니다.",
    goal: "새 목적지를 선택하면 배치를 다시 계산합니다.",
  }[tool];
}
map.onclick = (e) => {
  const rect = map.getBoundingClientRect(),
    p = project(e.clientX - rect.left, e.clientY - rect.top),
    id = m.nearest(p);
  if (length(p, point(id)) > m.plan.step * 0.8)
    return say("보행 가능한 격자점을 선택하세요.");
  say(warning);
  stop();
  if (tool === "start" || tool === "goal") {
    try {
      setPlan(
        {
          ...m.plan,
          start: point(m.start),
          goal: point(m.goal),
          [tool]: point(id),
        },
        source,
        warning,
      );
    } catch (err) {
      say(err.message);
    }
    return;
  }
  if (!m.pool.includes(id)) return say("출발점에서 접근할 수 없습니다.");
  if (tool === "camera") {
    at = id;
    pos = point(id);
    draw();
    return;
  }
  if (signs.includes(id)) {
    selected = id;
    $("help").textContent =
      "이동할 빈 점을 선택하세요. · 표지 " + (signs.indexOf(id) + 1);
  } else if (selected != null && id !== m.goal) {
    apply(
      signs.map((n) => (n === selected ? id : n)),
      "수동 배치",
    );
    choose("sign");
  }
  draw();
};
function step(action) {
  stop();
  if (action === "left" || action === "right")
    yaw =
      ((Math.round(yaw / (pi / 2)) + (action === "left" ? -1 : 1)) * pi) / 2;
  else {
    const aim = yaw + (action === "down" ? pi : 0);
    const dest = m.edges[at].find(
      (i) => Math.abs(turn(angle(pos, point(i)) - aim)) <= pi / 4 + 0.0001,
    );
    if (dest == null) {
      draw();
      $("walk").textContent = "벽 또는 경계입니다. 다른 방향으로 돌아보세요.";
      return;
    }
    at = dest;
    pos = point(at);
  }
  $("walk").textContent = "천장 표지는 카메라 기준의 방향을 보여 줍니다.";
  draw();
}
function seek(fraction) {
  const path = current.paths[trial];
  const t = fraction * (path.length - 1);
  const i = Math.min(path.length - 2, Math.floor(t)),
    f = t - i;
  const a = point(path[i]),
    b = point(path[i + 1]);
  at = path[i + Math.round(f)];
  pos = a.map((v, j) => v + (b[j] - v) * f);
  const heading = angle(a, b),
    prev = i ? angle(point(path[i - 1]), a) : heading;
  yaw = prev + turn(heading - prev) * Math.min(1, f * 3);
  $("seek").value = fraction;
  draw();
}
function tour() {
  if (frame) {
    stop();
    seek(+$("seek").value);
    return;
  }
  const duration = (current.paths[trial].length - 1) * 640;
  const offset = +$("seek").value === 1 ? 0 : +$("seek").value;
  let start;
  $("tour").textContent = "Ⅱ 일시정지";
  function tick(now) {
    start ??= now;
    const f = Math.min(1, offset + (now - start) / duration);
    seek(f);
    if (f < 1) frame = requestAnimationFrame(tick);
    else {
      stop();
      draw();
    }
  }
  frame = requestAnimationFrame(tick);
}
function download(name, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
async function exportScene() {
  const button = $("glb");
  button.disabled = true;
  try {
    const buffer = await eye.exportModel(current.paths[trial].map(point));
    download(
      "wayfinding.glb",
      new Blob([buffer], { type: "model/gltf-binary" }),
    );
  } catch {
    say("3D 모델 생성 실패 · 설치 상태를 확인하세요.");
  } finally {
    button.disabled = false;
  }
}
function save() {
  const data = {
    ...m.plan,
    start: point(m.start),
    goal: point(m.goal),
    schema: "wayfinding/1",
    units: "m",
    simulation: true,
    axis: "x east, z south",
    signs: signs.map((i) => ({ position: point(i), to: point(m.next[i]) })),
    baseline: base.map(point),
    results: [original, current].map(({ miss, wrong, extra, limit }) => ({
      miss,
      wrong,
      extra,
      limit,
    })),
    trial: trial + 1,
    tour: current.paths[trial].map(point),
    visits: m.pool.map((i) => ({ point: point(i), count: current.traffic[i] })),
  };
  download(
    "wayfinding-plan.json",
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
}
async function load() {
  try {
    const file = $("file").files[0];
    if (!file || file.size > 2000000)
      throw Error("2 MB 이하의 DXF 또는 JSON을 선택하세요.");
    const raw = await file.text();
    if (/\.dxf$/i.test(file.name)) {
      const { plan, ignored } = dxf(
        raw,
        +$("units").value,
        $("layer").value.trim(),
        +$("grid").value,
      );
      setPlan(
        plan,
        "DXF 도면",
        "선분 " +
          plan.walls.length +
          "개 적용 · 미지원 객체 " +
          ignored +
          "개 제외 · 출발점과 목적지를 확인하세요.",
      );
    } else {
      const data = JSON.parse(raw);
      if (data.schema === "wayfinding/1") {
        const model = build(data);
        if (
          !Array.isArray(data.signs) ||
          !data.signs.length ||
          data.signs.length > 15
        )
          throw Error("표지 수를 확인하세요.");
        const ids = data.signs.map((s) => model.nearest(s.position));
        if (
          new Set(ids).size !== ids.length ||
          ids.some(
            (i, j) =>
              !model.pool.includes(i) ||
              i === model.goal ||
              length(model.points[i], data.signs[j].position) > 0.001,
          )
        )
          throw Error("저장된 표지 좌표가 도면과 다릅니다.");
        setPlan(data, "저장 도면");
        $("budget").value = ids.length;
        auto();
        trial =
          Number.isInteger(data.trial) && data.trial >= 1 && data.trial <= 100
            ? data.trial - 1
            : 0;
        apply(ids, "저장 배치");
      } else setPlan(data, "JSON 도면");
    }
    $("importer").open = false;
  } catch (err) {
    say(
      err instanceof SyntaxError || err instanceof TypeError
        ? "파일 형식을 확인하세요."
        : err.message,
    );
  }
}
let demo;
function sample() {
  setPlan(demo, "B1 · 합성 예시");
}
async function init() {
  try {
    eye = (await import("./space.js")).viewer($("eye"));
  } catch {
    $("walk").textContent =
      "WebGL 2 또는 렌더러가 없습니다. 평면도 모드로 실행합니다.";
  }
  if (eye) {
    $("glb").disabled = false;
    $("glb").onclick = exportScene;
  }
  demo = await (await fetch("/atrium.json")).json();
  sample();
  for (const [key, fn] of Object.entries({
    sample,
    save,
    load,
    open: () => {
      $("importer").open = true;
      $("file").focus();
    },
    auto,
    baseline: () => apply(base, "기준 배치"),
    undo: () => {
      let h = history.pop();
      if (h) apply(h.ids, h.label, false);
    },
    home,
    tour,
    heat: () => {
      heat = !heat;
      $("heat").classList.toggle("on", heat);
      draw();
    },
    prev: () => change((trial + 99) % 100),
    next: () => change((trial + 1) % 100),
    failure: () => {
      let i = current.paths.findIndex((p) => p.at(-1) !== m.goal);
      if (i < 0) say("현재 조건에서 미도달 사례가 없습니다.");
      else change(i);
    },
  }))
    $(key).onclick = fn;
  $("seek").oninput = () => {
    stop();
    seek(+$("seek").value);
  };
  function change(i) {
    $("seek").value = 0;
    stop();
    trial = i;
    draw();
  }
  $("budget").onchange = auto;
  for (const b of document.querySelectorAll("[data-tool]"))
    b.onclick = () => {
      choose(b.dataset.tool);
      draw();
    };
  for (const id of ["left", "right", "up"]) $(id).onclick = () => step(id);
  window.onkeydown = (e) => {
    if (!e.key.startsWith("Arrow") || e.target.matches("input,select")) return;
    e.preventDefault();
    step(e.key.slice(5).toLowerCase());
  };
  const canvas = $("eye");
  canvas.onpointerdown = (e) => {
    stop();
    drag = [e.clientX, yaw];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag) {
      yaw = drag[1] - (e.clientX - drag[0]) * 0.009;
      draw();
    }
  };
  canvas.onlostpointercapture = () => (drag = null);
  new ResizeObserver(() => draw()).observe(map);
}
init().catch(() =>
  say("도면을 준비하지 못했습니다. python serve.py로 실행하세요."),
);
