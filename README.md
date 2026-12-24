# Aetherion · Wayfinding Lab

실내 길찾기 실험 도구입니다. 층간 경로를 확인하고, 안내판을 옮겨 가상 방문자의 이동이 어떻게 바뀌는지 비교합니다.

Compare paths through a building, move signs and replay simulated walks. All examples are synthetic. **Local demo only.** No hosted instance or account is required.

## 마지막 300m / The last 300 metres

주차면을 떠난 뒤 접수와 승강기에서 얼마나 기다릴까? 같은 가상 방문자 240명에 대해 현장 접수, 사전 등록, 교차 운행을 비교한다. 기본 조건에서 교차 운행은 정시 도착을 205명에서 208명으로 늘리지만 210번 방문자는 45초 더 기다린다.

Compare three policies on the same synthetic arrivals. Follow the visitor who waits longer under staggered lift dispatch, inspect denied or expired visits and export every event. [Model, assumptions and replay instructions](ARRIVAL.md) · [Mobile screenshot](arrival-mobile.png)

[기본 방문 모형 전체 화면](arrival.png) · [IFC 입력과 접근성 설정](access.png)

## 문폭이 바꾸는 경로 / Door clearance and detours

[다층 길찾기](http://127.0.0.1:8744/building)에서 **문폭 합성 예시**를 누른다. D1 유효폭 820 mm는 0.9 m 조건을 만족하지 않는다. D2 전체 폭을 추정값으로 쓰고 D3 미상 폭을 수동으로 보완하면 42 m를 걷는다. D1에 1.1 m를 입력하고 **적용**하면 28 m 직행으로 바뀐다. **복원** 후 **공개 여부 미상 공간 차단**을 켜면 우회로도 끊긴다.

Try the [synthetic IFC](doors.ifc) with the viewer’s preset. The 42 m detour depends on two assumptions. Importing the file directly leaves both disabled. [Units and route rules](BUILDING.md#attributes) · [Synthetic aggregate example](observations.json) · [Calibration and limits](ARRIVAL.md#calibration)

![Synthetic door sources and space permissions with a 42 m detour](attributes.png)

[회전 합성 IFC](rotated.ifc)를 **IFC 열기**로 불러오면 문 양쪽의 인접 공간 추정과 미상값을 확인할 수 있다. [Nested placements, ambiguity and regression cases](BUILDING.md#rotation) · [두꺼운 벽·차폐·공간 중첩 검증](BUILDING.md#obstructions)

## IFC에서 출차까지 / From IFC to the exit queue

[다층 경로](http://127.0.0.1:8744/building)에서 경로 조건과 접수 위치를 고른 뒤 **마지막 300m에 적용**을 누른다. 실제로 계산된 구간이 합성 300 m 동선을 대체한다. 예시에서 폭 1.2 m를 선택하면 접수 전 31 m와 접수 후 27 m를 걷는다. 출차 화면에서 같은 차량에 차로를 하나 더 열었을 때를 비교한다.

Select a route and reception point in the IFC viewer, then transfer the segments to the visit simulator. Review step-free detours and the return queue. [Model assumptions, failure cases and reproduction](ARRIVAL.md#flow).

![Transferred synthetic IFC route and visitor simulation](connected.png)

![Departure queues from the default 300 m scenario](exit.png)

| 작업 / Task | 입력 / Input | 결과 / Output |
|---|---|---|
| [마지막 300m · Arrival](ARRIVAL.md) | 가상 방문자와 승강기 시간표 | 접수·대기·권한별 정시율과 실패 원인 |
| [다층 길찾기 · Levels](BUILDING.md) | IFC | 층간 경로, 계단과 승강기 비교, 안내판 후보 |
| [보행 검토 · Studio](STUDIO.md) | DXF, JSON | 배치 전후 100회 비교, 3D 투어, GLB |
| [합성 실험 · Grid](#grid) | Python 생성 도면 | 30개 도면, 3개 배치 방식, 3개 이동 조건 |

## 빠른 시작 / Quick start

Node.js 22+, npm, Python 3.9+ and a WebGL 2 browser. Run from the repository root.

```sh
npm ci --ignore-scripts
python3 serve.py
```

[마지막 300m 열기](http://127.0.0.1:8744/) · [다층 경로 열기](http://127.0.0.1:8744/building) · [3D 스튜디오 열기](http://127.0.0.1:8744/studio) · [합성 실험실 설정](#grid)

위 링크는 로컬 서버를 실행한 컴퓨터에서만 열립니다. 기본 예시는 실제 건물에서 측정한 자료가 아닙니다.

## IFC 다층 길찾기 / Multi-level routing

[3층 예시 모델](example.ifc)에서 엘리베이터와 계단 경로를 비교합니다. 안내판 후보를 누르면 해당 위치로 이동합니다. 자동으로 추정한 층간 연결은 지도에서 확인하고 수정할 수 있습니다.

![Three-floor IFC walkthrough with synchronized plan and route](building.gif)

[정적 화면 / Full still](building.png)

## 3D 스튜디오 / Floor plan studio

단층 DXF나 JSON 도면을 열고 표지 배치를 비교한 뒤 방문자 눈높이에서 경로를 따라가세요. [입력 형식과 실험 결과](STUDIO.md) · [로컬 스튜디오](http://127.0.0.1:8744/studio)

Import a floor plan, compare sign layouts, walk the simulated route and export GLB or JSON. [Setup, data formats and limitations](STUDIO.md). Synthetic examples only.

![Interactive plan and 3D walkthrough](studio.png)

<a id="grid"></a>

## 합성 실험실 / Grid experiment

안내판 다섯 개를 어디에 달아야 할까? 합성 주차장에서 원본 경로를 겹쳐 보고, 표지를 누른 뒤 빈 지점을 눌러 시야 변화를 확인한다. 직접 찾기 버튼은 지도를 숨긴다. 흰 원은 관찰자다. 북향 약식 투시도에서 EXIT 화살표는 현재 위치에서 이동할 방향이며 아래 번호는 접근할 표지 위치다. 표지를 옮기면 같은 난수 조건으로 100회를 즉시 재계산한다. 주황 점선은 선택한 원본, 민트 실선은 수정안이다. 증감은 수정안에서 원본을 뺀 값이다. 조건을 바꾸면 수정안을 유지하고, 초기화하거나 배치 또는 도면을 선택하면 편집을 지운다.

Where should five signs go? Compare paired paths in synthetic garages. Select a sign and a free node to preview visibility. The white ring marks the observer. In the schematic north-facing view the arrow indicates the next move and a number below EXIT identifies a sign ahead. Moving a sign reruns all 100 paired trials locally. Orange dashes show the selected baseline and mint shows the edit. Deltas are edited minus baseline. Switch rules to retain edits or select a layout or garage to discard them. 현재 배치 JSON exports the selected layout, sign list and paired runs. 전체 원본 downloads the full baseline dataset. Use 직접 찾기 to hide the map, 실패 경로 for a failed run and 초기화 to reset.

![P26 edited sign comparison](preview.png)

**합성 실험 전용** · 실제 사람이나 대피 성능을 예측하지 않는다. 검증용 주차장 비교를 펼치면 도면별 편차를 볼 수 있다. 회차 화살표로 같은 난수 조건의 경로를 비교하고 현재 배치 JSON으로 수정 전후 결과를 저장한다.

**Simulation only.** Expand the evaluation table for per-garage outcomes. Use the trial arrows to inspect paired routes. The illustration shows P26, moving sign 16 to 0 on trial 3. All calculations run locally.

## 실행 / Run

Python 3.9, FFmpeg with libx264, Korean system font. Run from repository root. No API keys. 실행 전 python lab.py로 데이터를 생성한다. Regenerate results with python lab.py after upgrading. The loopback server exposes only demo assets. The browser replays the high three bits of each Python random draw for the four-neighbor grid, including rejected draws.

```sh
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
mkdir -p output
python lab.py
python serve.py  # Skip if already running on 8744
```

[표지 실험 / Grid](http://127.0.0.1:8744/grid) · 새 터미널에서 검증 및 영상 생성 / Second terminal for tests and media

```sh
. .venv/bin/activate
pip install playwright==1.59.0
python -m playwright install chromium
npm test
python check_arrival.py
python check_flow.py
python verify.py
python check_building.py
python check_studio.py
node validate.mjs
python film.py
```

Local files / 로컬 결과물 — output/results.json, cover.png, preview.gif, short.mp4 (last three also under output/). Film captions assume the default seeds.

## 검증 / Evaluation

P01–20 개발, P21–30 검증. 배치마다 평면도별 100회, 총 27,000회. 동일 규칙을 각 도면에 새로 적용했다. 아래는 검증 10곳 합산이다. 각 칸은 미도달률(%), 평균 오회전 수, 도착자 평균 추가 거리(m) 순이다.

First 20 layouts for development, last 10 for evaluation. The same solver runs afresh on each graph. Each cell pools 1,000 runs on the last ten layouts and reports **miss % / mean wrong moves / mean excess metres among arrivals**. Arrival % equals 100 minus miss %. Console rows 0–8 follow table order, development first.

|조건 / Rule|등간격 / Regular|갈림길 / Degree|최적화 / CP-SAT|
|---|---|---|---|
|기본 / Default|41.5 / 5.76 / 43.51|21.6 / 3.53 / 27.12|6.3 / 1.57 / 16.85|
|한 장 가림 / One hidden|49.7 / 6.42 / 44.56|29.1 / 4.32 / 31.01|16.6 / 3.05 / 28.70|
|탐색 우선 / Least visited|24.6 / 4.44 / 44.14|11.8 / 2.66 / 26.32|1.5 / 1.05 / 14.80|

추가 대조군으로 P21–30에서 도면마다 출구를 제외한 29곳 중 5곳을 균등하게 비복원 추출했다. 배치 200개 × 100회에서 평균 미도달률은 42.925%였다. 같은 도면과 시드를 반복하므로 20,000명의 독립 관찰로 해석할 수 없다. 가중치나 동률 처리에 따라 순위가 달라질 수 있다.

Additional baseline — 20 uniform five-sign samples without replacement per evaluation garage (seed 100000 + zero-based index, default rule). Mean miss rate was 42.925% across 200 placements. Reused graphs and trial seeds mean these are paired simulations. The comparison is descriptive. The degree heuristic breaks ties by ID and the regular layout leaves the east edge uncovered. No claim of universal superiority follows.

P26은 개선 사례(63% → 6%)이고 P23은 반례(36% → 38%)다. 합성 실험이며 실제 방문객 행동이나 대피 안전을 입증하지 않는다. 단일 입출구, 단순 시야, 안내 완전 준수 가정과 도착자만의 거리 비교에 주의한다.

P26 is a selected improvement (63% → 6%). P23 regressed (36% → 38%). These are simulations with one origin and destination, perfect compliance and simplified visibility. Arrival-only distance compares different survivor groups. No evidence of human performance or evacuation safety.

## 모형 / Model

- 6×5 격자, 간선 8 m. 난수 시드 0–29. 기둥은 인접 표지의 원거리 가시성을 차단한다. Connected grids retain each edge with probability .78. Pillars at nodes (.30 probability) block advance reading there. Signs are readable locally and from adjacent nodes whose shortest-path arrow leads to that sign.
- 등간격은 정사각형 꼭짓점과 중심, 갈림길은 차수 상위 다섯 곳이다. Regular uses nodes 0,4,14,24,28. Degree ties favor lower IDs. CP-SAT maximizes covered weight (degree minus one, tripled at entry), a proxy for decision complexity. 경로 성공률 자체를 최적화하지 않는다.
- 표지가 보이면 최단 방향으로 가고, 없으면 직전 지점을 피하며 무작위로 이동한다. 출구까지 최단 거리가 늘어난 이동을 오회전으로 센다. From 24 to 5 within 24 moves, visible guidance follows BFS, otherwise choose uniformly avoiding immediate reversal when possible. Wrong moves increase graph distance. Exploration favors least visited options. Hidden sign cycles through list indices. Paired seeds use 1000 × layout index + trial.
- 입력 / Input — python lab.py sites.json accepts an array of 30 sites in the same grid format as results.json, keeping only graph (connected undirected adjacency lists), view (observer IDs per sign, consistent with BFS approach), pillars (node IDs). Output signs give node, next node, compass direction and text. rows follow table order. runs contain [path, wrong moves, extra metres], null distance indicates failure. 표지 방향은 이동 방향이며 설치면의 각도는 모델링하지 않았다.

## 출처와 라이선스 / Sources and licenses

 AUTOSIGN  — conceptual reference only. 자체 합성 그래프와 SVG / original synthetic graphs and SVG. No imported plans or study data.

- OR-Tools, absl-py, immutabledict, Playwright — Apache-2.0
- NumPy, pandas, protobuf, Chromium core — BSD family. python-dateutil — Apache-2.0 or BSD. pytz, six — MIT. tzdata — Apache-2.0 with public-domain timezone data.
- FFmpeg — LGPL/GPL depending on build, libx264 — GPL. Python — PSF. Browser and encoder binaries are not distributed.
- 저장소 자체의 공개 라이선스는 미지정 / No project redistribution license selected.
