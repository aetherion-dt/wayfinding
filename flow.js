import { exitDefaults, exitStudy } from "./return-trip.js";
const $ = (id) => document.getElementById(id);
const time = (n) =>
  Math.floor(Math.round(n) / 60) +
  ":" +
  String(Math.round(n) % 60).padStart(2, "0");
const level = (n) => "L" + String(n).padStart(2, "0");
export function tripGraphic(svg, trip) {
  const { legs } = trip,
    gate = legs.filter((e) => e.before).length;
  const name = (l) =>
    l.kind === "walk"
      ? level(l.from) + " 보행"
      : level(l.from) + " → " + level(l.to);
  const size = (l) =>
    l.kind === "walk"
      ? l.metres + " m"
      : (l.kind === "stairs" ? "계단" : "승강기") +
        " · 높이 " +
        Number(l.rise.toFixed(2)) +
        " m";
  svg.setAttribute("aria-label", "IFC에서 계산한 이동 구간과 접수 위치");
  let page = -1;
  function paint(index) {
    const count = Math.min(6, legs.length),
      base = Math.min(index * 6, legs.length - count);
    const dy = 392 / count;
    const nodes = Array.from({ length: count + 1 }, (_, i) => [
      140 + ((i + base) % 2) * 150,
      94 + i * dy,
    ]);
    const labels = nodes
      .map(([x, y], i) => {
        const j = base + i,
          l = legs[j],
          terminal = j === legs.length;
        const label = [
          j === 0 ? "주차면" : "",
          j === gate ? "접수" : "",
          terminal ? "회의실" : "",
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          `<circle cx="${x}" cy="${y}" r="${label ? 10 : 6}" fill="${j === gate ? "#ffbf67" : "#7ff0d9"}" stroke="#edf9f8" stroke-width="2"/>
    <text x="${x - 22}" y="${y + 7}" fill="#e0f4f9" text-anchor="end" font-size="19">${label || String(j).padStart(2, "0")}</text>` +
          (i < count
            ? `<g transform="translate(366 ${y + dy / 2})"><rect y="-27" rx="10" width="365" height="54" fill="#203e52"/>
    <text x="14" y="7" font-size="19" fill="#e5faff">${name(l)}</text><text x="350" y="7" text-anchor="end" font-size="19" font-weight="bold" fill="#6cedd1">${size(l)}</text></g>`
            : "")
        );
      })
      .join("");
    svg.innerHTML = `<defs><pattern id="ticks" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#89bacf" opacity=".22"/></pattern></defs>
   <rect width="760" height="580" fill="url(#ticks)"/>
   <text x="33" y="39" fill="#65efd5" font-size="18" font-weight="bold" letter-spacing="2">IFC　/　ROUTE　${base + 1}–${base + count} OF ${legs.length}</text>
   <text x="725" y="42" text-anchor="end" fill="white" font-size="29" font-weight="bold">${trip.walk} m</text>
   <polyline points="${nodes.join(" ")}" fill="none" stroke="#536e80" stroke-width="8" stroke-linejoin="round"/>
   <polyline id="done" fill="none" stroke="#49e9c6" stroke-width="6" stroke-linejoin="round"/>
   ${labels}<g id="dot"><circle r="21" fill="#ffbb49" opacity=".3"/><circle r="11" fill="#ffb940" stroke="white" stroke-width="3"/></g>
   <text x="32" y="553" font-size="18" fill="#c1d6df">수평 보행 ${legs.slice(0, gate).reduce((a, b) => a + b.metres, 0)} m　→　접수　→　${legs.slice(gate).reduce((a, b) => a + b.metres, 0)} m</text>`;
    return { base, nodes };
  }
  let chart;
  return (e, t) => {
    const index = Math.floor(Math.min(e.from, legs.length - 1) / 6);
    if (page !== index) {
      chart = paint(index);
      page = index;
    }
    const { nodes, base } = chart;
    const a = nodes[e.from - base],
      b = nodes[e.to - base],
      frac = (t - e.start) / (e.end - e.start || 1);
    const pos = a.map((v, i) => v + (b[i] - v) * frac);
    $("dot").setAttribute("transform", "translate(" + pos.join(" ") + ")");
    $("done").setAttribute(
      "points",
      nodes
        .slice(0, e.from - base + 1)
        .concat([pos])
        .join(" "),
    );
  };
}
export function resetExit() {
  for (const [k, v] of Object.entries(exitDefaults)) $(k).value = v;
}
export function renderExit(model, cfg, visitor) {
  const opts = Object.fromEntries(
    Object.keys(exitDefaults).map((k) => [k, +$(k).value]),
  );
  const { selected, extra } = exitStudy(model, cfg, opts);
  $("exitTitle").textContent =
    model.title + " · " + selected.vehicles.length + "대";
  const cap = opts.ramp,
    top = Math.ceil(
      Math.max(cap * 1.22, selected.peak * 1.1, extra.peak * 1.1, 5),
    );
  const end = Math.max(selected.end, extra.end, 1);
  const x = (t) => 54 + (t / end) * 795,
    y = (n) => 222 - (194 * n) / top;
  function curve(series, color, fill) {
    const d = series
      .map(([t, n], i) =>
        i ? "H" + x(t) + "V" + y(n) : "M" + x(t) + " " + y(n),
      )
      .join("");
    return (
      '<path d="' +
      d +
      '" stroke="' +
      color +
      '" stroke-width="2.8" fill="' +
      fill +
      '"/>'
    );
  }
  const axes = [0, 0.25, 0.5, 0.75, 1]
    .map(
      (t) =>
        `<path d="M${x(t * end)} 25V222" stroke="#dce6e8"/><text x="${x(t * end)}" y="248" text-anchor="middle">${Math.round((t * end) / 60)}분</text>`,
    )
    .join("");
  $("queueChart").innerHTML = `<g fill="#506572" font-size="19">${axes}
 <rect x="54" width="795" y="20" height="${y(cap) - 20}" fill="#fae8de" opacity=".65"/>
 <text x="47" y="21" text-anchor="end">${Math.ceil(top)}대</text>
 <text x="47" y="225" text-anchor="end">0</text>
 ${curve(selected.series, "#0a7666", "#008a721f")}${curve(extra.series, "#3469b2", "none")}
 <path d="M54 ${y(cap)}H849" stroke="#b45428" stroke-width="2" stroke-dasharray="7 5"/>
 <text x="47" y="${y(cap) - 4}" text-anchor="end" fill="#b45428">${cap}</text>
 <line id="cursor" x1="54" x2="54" y1="18" y2="223" stroke="#172d39" stroke-width="2"/>
 </g>`;
  $("queues").innerHTML = [selected, extra]
    .map(
      (r, i) =>
        `<tr class="${i ? "" : "sel"}"><td>${r.lanes}차로</td><td>${r.peak}대</td><td>${time(r.p90)}</td><td>${r.episodes}회</td><td>${time(r.overflow)}</td></tr>`,
    )
    .join("");
  const car = selected.vehicles.find((v) => v.id === visitor);
  $("returnCase").textContent =
    "#" +
    String(visitor + 1).padStart(3, "0") +
    "　" +
    (car.early ? "접수에서 복귀" : "회의 후 복귀") +
    " · 주차면까지 " +
    time(car.ready - car.release) +
    " · 출차 대기 " +
    time(car.wait) +
    " · 정산 " +
    opts.service +
    "초";
  function inspect() {
    const t = (end * +$("probe").value) / 1000;
    const queue = (r) => r.series.reduce((n, [s, v]) => (s <= t ? v : n), 0);
    $("cursor").setAttribute("x1", x(t));
    $("cursor").setAttribute("x2", x(t));
    $("qRead").textContent =
      "시작 후 " +
      time(t) +
      "　·　현재 " +
      queue(selected) +
      "대　/　증설 " +
      queue(extra) +
      "대　·　램프 초과 " +
      Math.max(0, queue(selected) - cap) +
      "대";
  }
  const peakAt = selected.series.find(([t, n]) => n === selected.peak)[0];
  $("probe").value = (1000 * Math.min(end, peakAt + 0.000001)) / end;
  $("probe").oninput = inspect;
  inspect();
  return { settings: opts, policy: model.id, selected, extra };
}
