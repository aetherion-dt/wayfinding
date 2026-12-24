import { compare, defaults } from "./journey.js";
import { cutaway } from "./cutaway.js";
import { readTrip, transferKey } from "./mobility.js";
import { tripGraphic, renderExit, resetExit } from "./flow.js";
let trip = null,
  exitReport;
const $ = (id) => document.getElementById(id);
const results = {
  ontime: "정시 도착",
  late: "지각",
  denied: "권한 거절",
  timeout: "승인 만료",
};
const colors = ["#008370", "#e6a33d", "#c6635b", "#8399ad"];
const clock = (value) =>
  value == null
    ? "—"
    : Math.floor(Math.round(value) / 60) +
      ":" +
      String(Math.round(value) % 60).padStart(2, "0");
let cfg,
  models,
  policy = 2,
  visitor = 0,
  draw,
  frame,
  fraction = 0;
const active = () => models[policy].rows[visitor];
function pause() {
  cancelAnimationFrame(frame);
  frame = null;
  $("play").textContent = "▶ 재생";
}
function seek(f) {
  fraction = f;
  const v = active(),
    t = v.elapsed * f;
  const e = v.events.find((item) => t < item.end) ?? v.events.at(-1);
  draw(e, t);
  $("elapsed").textContent = clock(t) + " / " + clock(v.elapsed);
  $("scrub").value = Math.round(f * 1000);
  $("event").textContent =
    f < 1
      ? e.label
      : (["ontime", "late"].includes(v.outcome) ? "회의실 도착" : "접수 종료") +
        " · " +
        results[v.outcome];
  [...$("timeline").children].forEach((b) =>
    b.classList.toggle("active", b.dataset.keys.split(",").includes(e.key)),
  );
}
function show() {
  pause();
  const v = active();
  $("pair").innerHTML = models
    .map((m) => {
      const r = m.rows[visitor];
      return (
        "<div><small>" +
        m.title +
        "</small><b>" +
        clock(r.elapsed) +
        "</b><small>" +
        results[r.outcome] +
        "</small></div>"
      );
    })
    .join("");
  $("matched").textContent =
    "동일 방문자 #" + String(visitor + 1).padStart(3, "0") + " · 종료 시간";
  $("person").textContent = "#" + String(visitor + 1).padStart(3, "0");
  $("result").textContent = results[v.outcome];
  $("result").className = v.outcome === "ontime" ? "" : "bad";
  $("current").textContent = models[policy].title;
  $("length").textContent = (trip ? trip.walk : cfg.distance + 180) + " m";
  exitReport = renderExit(models[policy], cfg, visitor);
  $("timeline").replaceChildren();
  for (const [name, keys] of [
    ["보행", ["walk", "stairs"]],
    ["승강기 대기", ["liftWait"]],
    ["탑승", ["ride"]],
    ["창구 대기", ["deskWait"]],
    ["권한 확인", ["check", "reply"]],
  ]) {
    const events = v.events.filter((e) => keys.includes(e.key)),
      b = document.createElement("button");
    const seconds = events.reduce((s, e) => s + e.end - e.start, 0);
    b.innerHTML =
      name + "<strong>" + (events.length ? clock(seconds) : "—") + "</strong>";
    b.dataset.keys = keys.join(",");
    b.disabled = !seconds;
    b.onclick = () => {
      pause();
      const event =
        events.find(
          (e) => e.start > fraction * v.elapsed + 0.01 && e.end > e.start,
        ) ?? events.find((e) => e.end > e.start);
      seek((event.start + 0.001) / v.elapsed);
    };
    $("timeline").append(b);
  }
  for (const o of $("cases").options) {
    const n = o.value === "all" ? cfg.count : models[policy].summary[o.value];
    o.disabled = !n;
    o.textContent = (results[o.value] || "전체 사례") + " " + n;
  }
  seek(fraction);
}
function select(k) {
  policy = k;
  $("cases").value = "all";
  $("policies")
    .querySelectorAll("button")
    .forEach((b, i) => b.setAttribute("aria-pressed", String(k === i)));
  [...$("data").children].forEach((tr, i) =>
    tr.classList.toggle("sel", i === k),
  );
  const stats = models[k].summary,
    ref = models[0].summary;
  const delta = (x, u) =>
    x > 0 ? x + u + " 증가" : x < 0 ? Math.abs(x) + u + " 감소" : "변화 없음";
  $("delta").textContent =
    stats.median === null
      ? "도착자가 없습니다. 방문 권한과 승인 조건을 확인하세요."
      : !k
        ? "현장 접수 기준으로 " +
          stats.ontime +
          "명이 정시 도착했습니다. 도착자 90%는 " +
          clock(stats.p90) +
          " 안에 도착했습니다."
        : "현장 접수 대비 정시 도착 " +
          delta(stats.ontime - ref.ontime, "명") +
          " · 승강기 평균 대기 " +
          delta(Math.round(stats.liftMean - ref.liftMean), "초") +
          ".";
  show();
}
import { calibrate } from "./calibration.js";
let revision = 0;
async function applyStats(file) {
  const id = ++revision;
  try {
    if (file?.size > 4096) throw Error();
    const data = calibrate(
      file
        ? JSON.parse(await file.text())
        : await (await fetch("/observations.json")).json(),
    );
    if (revision !== id) return;
    cfg.calibration = data;
    recalc();
  } catch {
    if (revision === id)
      $("statsNote").textContent =
        "입력 거부 · 합성 형식과 범위를 확인하세요. 기존 설정 유지.";
  }
}
$("stats").onchange = (e) => {
  const file = e.target.files[0];
  if (file) applyStats(file);
  e.target.value = "";
};
$("sampleStats").onclick = () => applyStats();
$("clearStats").onclick = () => {
  revision++;
  delete cfg.calibration;
  recalc();
};
function recalc() {
  pause();
  fraction = 0;
  for (const key of ["rate", "deadline", "pace", "distance", "access"])
    cfg[key] = key === "access" ? $(key).value : +$(key).value;
  $("pace").disabled = !!cfg.calibration;
  const manual = cfg.pace;
  if (cfg.calibration) cfg.pace = cfg.calibration.pace;
  $("paceText").textContent =
    cfg.pace.toFixed(cfg.calibration ? 2 : 1) + " m/s";
  $("rateText").textContent = cfg.rate + "명/분";
  $("deadlineText").textContent = cfg.deadline + "분 이내";
  cfg.units = +$("units").value;
  if (trip) {
    cfg.trip = trip;
    delete cfg.distance;
  }
  models = compare(cfg);
  $("statsNote").textContent = cfg.calibration
    ? "합성 보정 · " +
      cfg.pace.toFixed(2) +
      " m/s · 창구 평균 " +
      cfg.calibration.deskMean.toFixed(1) +
      "초 · 현장 접수 정시 도착 " +
      compare({ ...cfg, calibration: null, pace: manual })[0].summary.ontime +
      " → " +
      models[0].summary.ontime +
      "명"
    : "기본 창구 평균 46초 · 수동 보행 속도";
  const slower = models[2].rows.find(
    (r, i) => r.elapsed > models[1].rows[i].elapsed + 0.001,
  );
  $("exception").disabled = !slower;
  $("exception").textContent = slower
    ? "교차 운행 지연 사례 ↗"
    : "교차 운행 지연 없음";
  $("exception").onclick = () => {
    if (!slower) return;
    visitor = slower.id;
    fraction = 1;
    select(2);
  };

  draw = trip ? tripGraphic($("plan"), trip) : cutaway($("plan"), cfg.distance);
  $("policies").replaceChildren();
  const hasB = !trip || trip.legs.some((l) => !l.before && l.kind === "lift");
  $("data").replaceChildren();
  models.forEach(({ title, detail, summary: s }, k) => {
    const b = document.createElement("button");
    b.innerHTML =
      '<div class="row"><b>' +
      title +
      "</b><strong>" +
      s.onTimePct.toFixed(1) +
      '%</strong></div><div class="bar">' +
      Object.keys(results)
        .map(
          (key, i) =>
            '<i style="width:' +
            (s[key] * 100) / s.total +
            "%;background:" +
            colors[i] +
            '"></i>',
        )
        .join("") +
      "</div><small>" +
      detail +
      "</small>";
    if (!hasB)
      b.querySelector("small").textContent =
        k === 0 ? "전원 창구 확인" : "승인자 QR 확인 · 접수 후 승강기 없음";
    b.onclick = () => select(k);
    $("policies").append(b);
    const tr = document.createElement("tr");
    tr.innerHTML = [
      title,
      clock(s.median),
      clock(s.p90),
      clock(s.liftMean),
      s.late,
      s.denied,
      s.timeout,
    ]
      .map((x) => "<td>" + x + "</td>")
      .join("");
    $("data").append(tr);
  });
  select(policy);
}
function reset() {
  revision++;
  cfg = { ...defaults };
  resetExit();
  $("units").value = trip?.profile.width ? 2 : 1;
  if (trip?.profile.width) cfg.pace = 0.9;
  if (trip) {
    const p = trip.profile;
    $("distance").disabled = true;
    $("distance").replaceChildren(
      new Option("IFC · " + trip.walk + " m", defaults.distance),
    );
    $("distance").parentElement.firstChild.textContent = "수평 거리";
    $("plan").setAttribute("aria-label", "IFC 전달 구간 이동");
    $("subtitle").textContent =
      "선택한 IFC 이동 구간과 가상 방문 조건을 결합합니다.";
    $("routeSource").hidden = false;
    $("routeSource").innerHTML =
      (trip.synthetic ? "합성 IFC" : "로컬 IFC") +
      " · 격자 " +
      trip.grid +
      " m · 수평 " +
      trip.walk +
      " m · 승강기 " +
      trip.legs.filter((l) => l.kind === "lift").length +
      "회 · 계단 " +
      trip.legs.filter((l) => l.kind === "stairs").length +
      "회 · " +
      (p.width ? "무단차 모형 " + p.width + " m" : "일반 경로") +
      '　<a id="clearTrip" href="/">IFC 해제</a>';
    $("clearTrip").onclick = () => sessionStorage.removeItem(transferKey);
    if (!p.width) {
      $("units").disabled = true;
      $("mobilityNote").textContent =
        "휠체어 모형은 IFC 화면에서 무단차 경로를 먼저 선택하세요.";
    } else
      $("mobilityNote").textContent =
        (p.doorCount
          ? "무단차 경로 · 개별 문폭 조건"
          : "무단차 경로 · 최소 문폭 가정 " + p.door + " m") +
        " · 문턱 " +
        p.sill +
        " mm · 경사 " +
        p.slope +
        "% · 회전 지름 " +
        (p.turn ? p.turn + " m" : "미검사") +
        " · 적합 판정 아님";
  }
  policy = 2;
  visitor = 0;
  for (const key of ["rate", "deadline", "pace", "distance", "access"])
    $(key).value = cfg[key];
  recalc();
}
function browse(n) {
  const group = models[policy].rows.filter(
    (r) => $("cases").value === "all" || r.outcome === $("cases").value,
  );
  const i = group.findIndex((r) => r.id === visitor);
  visitor = group[n === 0 ? 0 : (i + n + group.length) % group.length].id;
  fraction = 0;
  show();
}
$("cases").onchange = () => browse(0);
$("next").onclick = () => browse(1);
$("prev").onclick = () => browse(-1);
$("scrub").oninput = (e) => {
  pause();
  seek(+e.target.value / 1000);
};
$("play").onclick = () => {
  if (frame) {
    pause();
    return;
  }
  const start = performance.now(),
    offset = fraction >= 1 ? 0 : fraction;
  $("play").textContent = "Ⅱ 정지";
  const tick = (t) => {
    const v = Math.min(1, Math.max(0, offset + (t - start) / 15000));
    seek(v);
    if (v === 1) pause();
    else frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
};
$("save").onclick = () => {
  const a = document.createElement("a");
  a.download = "arrival-comparison.json";
  a.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify({
          schema: "arrival/2",
          departure: exitReport,
          synthetic: true,
          units: "seconds, metres",
          settings: cfg,
          models,
        }),
      ],
      { type: "application/json" },
    ),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
};
$("reset").onclick = reset;
for (const el of document.querySelectorAll("#inputs select,#sliders input"))
  el.oninput = recalc;
if (location.hash === "#ifc") {
  try {
    trip = readTrip(sessionStorage.getItem(transferKey));
  } catch {}
  if (!trip) {
    $("routeSource").hidden = false;
    $("routeSource").textContent =
      "전달받은 IFC 경로가 없어 기본 합성 경로를 표시합니다. IFC 화면에서 다시 적용하세요.";
  }
}
$("units").onchange = recalc;
for (const el of document.querySelectorAll("#exitInputs select"))
  el.onchange = () => {
    exitReport = renderExit(models[policy], cfg, visitor);
  };
reset();
