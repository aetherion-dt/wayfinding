# 도면과 3D 보행 검토 / Floor plan studio

## 로컬 실행 / Run locally

Node.js 22+, npm, Python 3.9+ and a WebGL 2 browser. Run in this folder. npm downloads the pinned libraries once. The studio does not require the Python solver or a cloud service.

```sh
npm ci --ignore-scripts
python3 serve.py
```

[3D 스튜디오 열기](http://127.0.0.1:8744/studio) · [합성 실험실](http://127.0.0.1:8744/grid)

1. **도면 열기**에서 [gallery.dxf](gallery.dxf)를 선택한다. 단위 mm, 레이어 WALL, 격자 2 m로 적용하면 24 × 16 m가 표시된다. 도면 폭, 문 틈, 출입 동선부터 점검한다.
2. **출발점**과 **목적지**를 누르고 지도를 선택한다. 자동 배치는 이 두 지점에 맞춰 다시 계산된다. 표지 수를 바꾸면 수동 편집이 초기화된다.
3. **표지 이동**으로 안내판을 선택한 뒤 빈 점을 누른다. 주황 점선은 기준, 초록 실선은 현재 배치다. 미도달률과 오회전, 추가 거리가 바뀐다. **실패 사례**로 실패 경로를 재생할 수 있다.
4. **시점**으로 위치를 고르고 3D 화면을 좌우로 드래그한다. 화살표 키로 이동한다. **경로 투어** 또는 슬라이더로 선택한 방문자의 경로를 검토한다. 천장 표지는 보기 편하도록 카메라 방향에 맞춰 회전한다. 하단의 모형 안내는 북쪽 기준이다.
5. **결과 JSON**으로 저장한 뒤 다시 불러오면 표지와 조건이 복원된다. **3D 모델**로 내보낸 GLB는 외부 뷰어용이다. 형상과 모의 경로가 포함되므로 실내 도면을 공유하기 전 권한을 확인한다.

Choose a file and apply scale and layer. Set the start and goal on the map. Choose the budget, move a sign by selecting it and a vacant point, then compare the orange dashed baseline with the green current path. Drag to look around, use arrow keys to move, or scrub a simulated walk. The GLB contains geometry and one path. Reopen the JSON to edit the plan. Input is processed in browser memory. Exports can disclose building geometry.

## 도면 조건 / Geometry contract

- 단층 ASCII DXF의 ENTITIES에서 LINE과 직선 LWPOLYLINE만 읽는다. 레이어는 정확히 일치해야 한다. CAD의 단위를 직접 선택한다. 블록은 분해하고 호는 직선으로 변환한다. DWG, IFC, PDF, 곡선, 높이, 계단, 경사, 자동 문 인식은 지원하지 않는다.
- **Use a rectangular floor envelope.** DXF units are manual. Extents of selected lines become a closed rectangle. X is shifted by the minimum X. Z is maximum Y minus Y. Strip annotations, explode blocks, convert curves to lines and leave door gaps. Unsupported entities are skipped with a count. A nonrectangular footprint or interior void may leave false walkable areas. Check the map before using any metric.
- [atrium.json](atrium.json) uses metres. `size` is [width, depth], `walls` contains pairs of [x,z] endpoints, `pillars` contains [x,z,square width]. Optional `start`, `goal` and `step` specify anchors and spacing. X east, Z south. Elevation Y points up in 3D. Each wall is rendered 0.15 m thick. Ceiling height 3.8 m and eye level 1.58 m are illustrative.
- 최대 2 MB, 폭과 깊이 4–500 m, 선분 1,200개, 정사각 기둥 250개, 격자 간격 0.5–10 m, 후보 격자 3,600개, 최단 경로 500칸. 격자 수와 장벽 수의 곱은 160만 이하로 제한한다. 좁은 문이 사라지면 격자를 줄이고 도면을 구역별로 나눈다.
- Four-neighbor lattice edges reject a 0.38 m clearance violation against wall centerlines or pillar edges. The largest component supplies default endpoints. Explicit anchors snap to nearby points. Blocked or disconnected endpoint pairs fail validation. Hidden spaces, locked doors, accessibility and legal egress requirements are outside the model.

## 모형과 재현 / Model and replication

The reference distributes signs evenly through the row-ordered connected points except the destination. Automatic placement greedily covers decision points weighted by visits from 32 training walks, degree minus one and double weight at the start. It recomputes traffic after each addition. This is a heuristic, separate from the CP-SAT experiment on the legacy grid.

A sign guides its node and a straight shortest-path approach up to 8 m away. The simulator assumes visitors can look around. Rendering uses depth occlusion, while the decision rule ignores gaze, optical readability and text comprehension. Unguided walkers avoid immediate reversal when possible. If straight travel is available they take it with probability 0.65 and otherwise sample all available choices uniformly, including straight. The generator advances once per step even under guidance. Each placement gets the same 100 evaluation seeds starting at 1000. The move cap is ceil(2.2 × shortest steps) + 6. Wrong moves increase shortest distance. Excess distance excludes failures.

| 예시 / synthetic plan | 기준 미도달 | 자동 미도달 | 자동 오회전 | 자동 추가 거리 |
|---|---:|---:|---:|---:|
| Atrium · 36 × 24 m | 89% | 14% | 5.02 | 11.02 m |
| Gallery · 24 × 16 m | 76% | 0% | 0.57 | 2.28 m |

표지 6개, 기본 출발점별 100회다. **두 도면은 직접 만든 합성 예시다.** 실제 건물이나 사람의 행동을 측정하지 않았다. 배치를 고정하고 출구에서 6칸 이상 떨어진 출발점으로 바꾸면 Atrium 167곳 중 2곳에서 미도달률이 악화된다. 예를 들어 [25,15]에서는 68%에서 70%로 올랐다.

The sensitivity run fixes both layouts and varies origins six or more grid steps from the exit. Across 167 Atrium origins the mean miss rate changes from 86.41% to 47.67%. Across 75 Gallery origins it changes from 58.31% to 0.29%. The 242 origins reuse only two floor geometries. These comparisons do not establish field performance. The 100 trials per origin share evaluation seeds across placements, starting at 5000 + 100 × origin index.

## 교환 형식 / Interchange

- `wayfinding/1` JSON contains the plan, sign position and next point, baseline positions, two result summaries, selected simulated tour and cell visit counts. Counts include revisits. No raw footage, person IDs or camera calibration is needed.
- GLB 2.0 contains static geometry in metres and north-referenced panels. Read `scene.extras.tour` for [x,1.58,z] samples and `node.extras.targetXZ` for the exit direction. Animation and viewer-relative panels remain in the studio. No external textures are required.
- 카메라 경로와 방문 집계는 별도 디지털 트윈 프로젝트와 연결하기 위한 교환 지점이다. 다른 프로젝트의 고유 형식과 자동 연동하거나 실제 CCTV 데이터를 처리하지 않는다.

## 검사 / Tests

With the server running and Playwright Chromium installed as in the README, run in a second terminal.

```sh
npm test
node benchmark.mjs
python3 check_studio.py
node validate.mjs
python3 tour.py
```

The browser test writes output/studio.png and output/wayfinding.glb. Run it before the GLB validator. The optional tour uses FFmpeg with libx264 and generates output/tour.mp4. Three.js and GLTFExporter use MIT. Khronos glTF Validator uses Apache-2.0. Project licensing remains undecided.
