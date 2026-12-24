import { doorValue, roomValue } from "./attributes.js";
const reasons = {
  "inside-solid": "문 중심이 벽·기둥 내부",
  occluded: "벽·기둥 차폐",
  overlap: "공간 중첩 또는 경계 접촉",
  "missing-space": "공간 근거 부족",
  inconsistent: "한쪽에 서로 다른 공간",
  "same-space": "양쪽이 같은 공간",
  "no-geometry": "문 형상 없음",
  level: "층 판정 불가",
  orientation: "문 방향 불명확",
};
const sources = {
  manual: "수동",
  conflict: "IFC 값 충돌",
  assumed: "수동 대체",
  unknown: "미상",
};
const el = (id) => document.getElementById(id);
const fmt = (n) => +n.toFixed(4);
function measure(m, unit) {
  return m
    ? (m.factor === 1 ? "" : m.raw + " × " + m.factor + " → ") +
        fmt(m.value) +
        unit
    : "미상";
}
export function renderAttributes(meta, p, result, refresh) {
  const box = el("objects"),
    rows = el("objectRows");
  rows.replaceChildren();
  box.hidden = !meta || !(meta.doors.length + meta.spaces.length);
  if (box.hidden) return;
  const crossed = new Set(result?.steps.flatMap((e) => e.doors ?? []));
  el("objectTitle").textContent =
    "IFC 속성　/　문 " +
    meta.doors.length +
    " · 공간 " +
    meta.spaces.length +
    "　/　" +
    (result ? fmt(result.walk) + " m" : "경로 없음");
  function row(title, note) {
    const r = document.createElement("div"),
      t = document.createElement("strong"),
      n = document.createElement("small");
    t.textContent = title;
    n.textContent = note;
    r.append(t, n);
    rows.append(r);
    return r;
  }
  for (const d of meta.doors) {
    const i = d.index,
      v = doorValue(d, p);
    const state = !d.mapped
      ? d.f == null
        ? "위치·방향 미상"
        : "격자 미연결"
      : crossed.has(i)
        ? "경로 통과"
        : p.width && (v.value ?? 0) < p.width
          ? "폭 조건 차단"
          : "경로 밖";
    const r = row(
      "D" +
        i +
        " · " +
        state +
        "　" +
        (sources[v.source] ?? v.source) +
        (v.value == null ? "" : " " + fmt(v.value) + " m"),
      "유효폭 " +
        measure(d.clear, " m") +
        " · 전체 폭 " +
        measure(d.overall, " m") +
        " · 인접 공간 " +
        (d.adjacent
          ? d.adjacent.map((n) => "S" + n).join(" ↔ ") + " (추정)"
          : "미상 · " + reasons[d.reason]),
    );
    const input = document.createElement("input");
    input.type = "number";
    input.min = 0.01;
    input.max = 20;
    input.step = "any";
    input.placeholder = "수동 m";
    input.value = p.doorEdits[i] ?? "";
    input.setAttribute("aria-label", "D" + i + " 수동 문폭 m");
    const apply = document.createElement("button");
    apply.textContent = "적용";
    apply.onclick = () => {
      if (!input.reportValidity()) return;
      if (input.value) p.doorEdits[i] = input.valueAsNumber;
      else delete p.doorEdits[i];
      refresh();
    };
    const clear = document.createElement("button");
    clear.textContent = "복원";
    clear.onclick = () => {
      delete p.doorEdits[i];
      refresh();
    };
    r.append(input, apply, clear);
  }
  for (const s of meta.spaces) {
    const i = s.index,
      value = roomValue(s, p);
    const r = row(
      "S" +
        i +
        " · " +
        (s.description || s.name || "이름 없음") +
        "　" +
        (s.f == null
          ? "위치 미상"
          : value === false || (value == null && p.restrictUnknown)
            ? "차단"
            : "허용"),
      "순면적 " +
        measure(s.area, " m²") +
        " · IFC 공개 여부 " +
        (s.public == null ? "미상" : s.public ? "예" : "아니요"),
    );
    const select = document.createElement("select");
    select.setAttribute("aria-label", "S" + i + " 공간 통행");
    for (const [v, label] of [
      ["", "IFC 기준"],
      ["true", "수동 허용"],
      ["false", "수동 차단"],
    ])
      select.add(new Option(label, v));
    select.value = String(p.spaceEdits[i] ?? "");
    select.onchange = () => {
      if (select.value) p.spaceEdits[i] = select.value === "true";
      else delete p.spaceEdits[i];
      refresh();
    };
    r.append(select);
  }
}
