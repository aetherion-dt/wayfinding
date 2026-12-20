// Axonometric cutaway. The three horizontal spans are schematic, not to scale.
const P = (x, y) => [125 + x - y * 0.55, 72 + x * 0.08 + y * 0.62];
const polygon = (pts, fill, extra = "") =>
  `<polygon points="${pts.join(" ")}" fill="${fill}" ${extra}/>`;
function box(
  x,
  y,
  w,
  d,
  h,
  top = "#e0ebe9",
  front = "#9fb6c1",
  side = "#658295",
  lift = 0,
) {
  const v = [P(x, y), P(x + w, y), P(x + w, y + d), P(x, y + d)].map(
    ([u, z]) => [u, z - lift],
  );
  const t = v.map(([u, z]) => [u, z - h]);
  return (
    polygon([v[1], v[2], t[2], t[1]], side) +
    polygon([v[2], v[3], t[3], t[2]], front) +
    polygon(t, top)
  );
}
function text(x, y, s, c = "#e8f3fe", size = 14) {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${c}" font-weight="700">${s}</text>`;
}
const row = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
function plant(x, y) {
  const [u, v] = P(x, y);
  return (
    box(x - 6, y - 6, 12, 12, 13, "#536a6a", "#becac2") +
    `<ellipse cx="${u}" cy="${v - 22}" rx="10" ry="14" fill="#348b77"/><ellipse cx="${u - 3}" cy="${v - 20}" rx="5" ry="9" fill="#5bc493"/>`
  );
}
function lift(x, name) {
  const [u, v] = P(x, 28);
  return (
    box(x, 0, 54, 24, 66, "#b0c7d7", "#425f73", "#213945") +
    box(x + 6, 24, 42, 2, 48, "#b4c7cd", "#a1b5c2") +
    box(x + 26, 26, 2, 1, 48, "#5d7385", "#536c7d") +
    text(u + 13, v - 51, name, "#fff", 12)
  );
}
function car(x, c) {
  return (
    box(x, 6, 41, 49, 13, c, c, "#2c4355") +
    box(x + 4, 14, 33, 26, 11, c, "#344e62", "#172f43", 13) +
    box(x + 3, 52, 9, 3, 3, "#ffe5a8", "#fff1ce", "#efd797", 8) +
    box(x + 28, 52, 9, 3, 3, "#ffe5a8", "#fff1ce", "#efd797", 8)
  );
}
function floor(n) {
  const y = n * 177;
  let s = box(0, 0, 600, 125, 12, "#b2c8cf", "#638297", "#46667b", -12);
  s += box(0, 0, 600, 123, 1, n === 2 ? "#75909e" : "#c4d5d8");
  s += box(0, 0, 600, 4, 43, "#e1edf0", "#9bb6c5");
  if (n !== 2)
    s += row(13, (i) =>
      box(8 + i * 45, 4, 41, 2, 33, "#c5e2eb", "#5c839c", "#2c4a62", 5),
    );
  if (n === 2) {
    s += row(8, (i) => box(38 + i * 59, 3, 2, 54, 0.7, "#eff5ed"));
    s +=
      car(48, "#f9b14c") +
      car(107, "#aac3cd") +
      car(225, "#4d7da7") +
      car(342, "#e7eef1") +
      car(401, "#648798");
    s += row(6, (i) => box(86 + 68 * i, 108, 36, 3, 1, "#ffdc86"));
    for (const x of [10, 184, 305, 484])
      s +=
        box(x, 9, 16, 21, 60, "#e2e8e5", "#a5bac1") +
        box(x, 9, 16, 21, 10, "#ffcf72", "#ffb244", "#ec9031", 16);
  } else if (n === 1) {
    s +=
      box(226, 7, 148, 38, 24, "#e8e1cf", "#916853", "#774e36") +
      box(222, 5, 156, 42, 4, "#fff7e7", "#d5b691", "#b29474", 24);
    s +=
      box(260, 20, 28, 4, 19, "#5e7386", "#31495c", "#293a47", 28) +
      box(316, 20, 28, 4, 19, "#5e7386", "#31495c", "#293a47", 28);
    s += row(
      4,
      (i) =>
        box(118 + i * 18, 25, 6, 27, 20, "#e0e6ea", "#628397", "#8399a9") +
        box(118 + i * 18, 36, 6, 6, 2, "#50f6cc", "#63e6be", "#57d3b4", 21),
    );
    s += plant(200, 32) + plant(412, 33) + plant(479, 33);
  } else {
    for (const x of [124, 210, 296])
      s +=
        box(x, 9, 65, 28, 16, "#f0f2ed", "#a2aeb5") +
        box(x + 16, 15, 29, 5, 17, "#597383", "#354956", "#364958", 17) +
        box(x + 23, 42, 18, 11, 18, "#386a80", "#354d63");
    s += plant(388, 29) + box(426, 6, 165, 52, 2, "#91b6b4");
    s += row(4, (i) => box(446 + i * 34, 6, 17, 12, 19, "#254e64", "#456980"));
    s +=
      box(437, 16, 144, 27, 17, "#f6daac", "#a78869") +
      row(4, (i) => box(446 + i * 34, 45, 17, 12, 19, "#254e64", "#456980"));
    s +=
      box(414, 4, 3, 53, 46, "#c4e6e9", "#6493a7", "#729cab") + plant(586, 35);
  }
  if (n !== 0) s += lift(528, "A ↑");
  if (n !== 2) s += lift(42, "B ↑");
  s += `<g transform="translate(5 90)"><rect width="56" height="32" rx="7" fill="#253f52" stroke="#567486"/>${text(12, 22, ["08F", "01F", "B2"][n], "#ccdee6", 16)}</g>`;
  const [u, v] = P(n === 2 ? 48 : n === 1 ? 260 : 440, 5);
  s += `<g transform="translate(${u} ${v - 62})"><rect width="110" height="24" rx="5" fill="#0e212f"/>${text(9, 17, ["회의실　8A", "방문자 접수", "주차 구역"][n], "#f0f7f7", 13)}</g>`;
  return `<g transform="translate(0 ${y})">${s}</g>`;
}
const xy = (x, f) => {
  const [u, v] = P(x, 78);
  return [u, v + 177 * f];
};
export function cutaway(svg, distance) {
  const points = [
    xy(50 + (120 - distance) * 1.4, 2),
    xy(555, 2),
    xy(555, 1),
    xy(300, 1),
    xy(70, 1),
    xy(70, 0),
    xy(546, 0),
  ];
  const route = points.join(" ");
  svg.innerHTML = `<defs><pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r=".9" fill="#618098" opacity=".32"/></pattern></defs><rect width="100%" height="100%" fill="url(#dots)"/>${floor(0) + floor(1) + floor(2)}
 <polyline points="${route}" fill="none" stroke="#142a3a" stroke-width="9" opacity=".76" stroke-linejoin="round"/>
 <polyline points="${route}" fill="none" stroke="#d5edf0" stroke-width="3" stroke-dasharray="6 5"/>
 <polyline id="travel" fill="none" stroke="#2bf7c6" stroke-linejoin="round" stroke-width="5"/>
 ${points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="6" stroke="#fff" stroke-width="2" fill="#173e4c"/>`).join("")}
 <g id="visitor"><circle r="19" fill="#ffbd45" opacity=".38"/><circle r="10" fill="#ffb93d" stroke="white" stroke-width="3"/></g>`;
  const marker = svg.querySelector("#visitor"),
    travel = svg.querySelector("#travel");
  return (e, t) => {
    const a = points[e.from],
      b = points[e.to],
      f = Math.min(1, Math.max(0, (t - e.start) / (e.end - e.start || 1)));
    const p = a.map((x, i) => x + (b[i] - x) * f);
    travel.setAttribute(
      "points",
      points
        .slice(0, e.from + 1)
        .concat([p])
        .join(" "),
    );
    marker.setAttribute("transform", "translate(" + p.join(" ") + ")");
  };
}
