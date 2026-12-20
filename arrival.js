import { compare, defaults } from "./journey.js";
import { cutaway } from "./cutaway.js";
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
  $("length").textContent = cfg.distance + 180 + " m";
  $("timeline").replaceChildren();
  for (const [name, keys] of [
    ["보행", ["walk"]],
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
function recalc() {
  pause();
  fraction = 0;
  for (const key of ["rate", "deadline", "pace", "distance", "access"])
    cfg[key] = key === "access" ? $(key).value : +$(key).value;
  $("paceText").textContent = cfg.pace.toFixed(1) + " m/s";
  $("rateText").textContent = cfg.rate + "명/분";
  $("deadlineText").textContent = cfg.deadline + "분 이내";
  models = compare(cfg);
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

  draw = cutaway($("plan"), cfg.distance);
  $("policies").replaceChildren();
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
  cfg = { ...defaults };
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
          schema: "arrival/1",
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
reset();
