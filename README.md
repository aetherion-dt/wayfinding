# Aetherion Wayfinding

**Can this person, or this robot, reach that room? If not, which door is in the way?**

Pick two rooms in a sample office and get the way step by step, on foot or in a wheelchair. When the short way is closed, the page names the door, its clear width and the width that is needed. The same plan then answers questions a facility manager has: which rooms nobody can reach, how several robots share one lift, where visitors queue and where signs help.

While walking through a route, match the numbered circle at the end of the highlighted leg to **Next point**. Check the floor and the room label at the turn, then select the instruction to advance. If the surroundings differ, compare the floor and posted signs. Ambiguous or unnamed locations show only the floor. The marker previews a planned turn or floor change and does not track your position.

지도에서 강조된 길 끝의 번호를 **다음 지점**과 맞춰 보세요. 예시에서는 1층 108 복도에서 왼쪽으로 꺾습니다. 주변이 다르면 층과 현장 표지판을 확인하세요. 공간 이름이 없거나 여러 공간이 겹치면 층만 표시합니다. 안내를 누르면 다음 단계로 넘어갑니다. 번호는 계획된 경로의 지점을 표시하며 현재 위치를 추적하지 않습니다.

歩行区間の終点にある丸数字と **次の地点** を照らし合わせ、階数と場所を確認してから案内を押します。周囲の様子が違うときは階数と案内表示を確認してください。場所の名前がない場合や複数の空間が重なる場合は階数だけを表示します。番号は予定経路上の目印で、現在地は追跡しません。

![The way to a boardroom in a wheelchair. Door D24 is 0.80 m wide, so the route is 5 m longer.](docs/route.png)

방문자가 방을 고르면 길을 한 단계씩 보여 주고, 휠체어로 못 가면 막는 문과 필요한 폭을 알려 줍니다. 시설 담당자는 같은 도면으로 갈 수 없는 방, 로봇끼리 비키는 순서, 접수와 승강기 대기, 안내판 위치를 확인할 수 있습니다. 화면은 한국어·영어·일본어로 볼 수 있습니다. 예시 건물과 방문자, 로봇은 모두 합성입니다.

部屋を選ぶと道順を一歩ずつ示し、車いすで通れないときは妨げているドアと必要な幅を示します。同じ図面で、行けない部屋、ロボット同士の譲り合い、受付とエレベーターの待ち、案内板の位置も確認できます。画面は日本語・韓国語・英語に対応しています。サンプルの建物、来客、ロボットはすべて合成です。

## Quick start

Node.js 22 or later, npm and Python 3.9 or later.

```sh
npm ci --ignore-scripts
python3 serve.py
```

Open <http://127.0.0.1:8744>. The first page needs no file and no account.

For a static host, `npm run build` copies the listed files and the licences of the bundled libraries into `dist/`. It works from any folder of a site and needs no special headers. The IFC reader (7 MB) is loaded only when somebody opens an IFC file, the 3D library only on the signs page.

## What each page answers

| Page | Question | You give | You get |
|---|---|---|---|
| Routes | How do I get there, and what stops me? | two rooms, or your own plan (IFC, or a file saved in [Floorplan Engine](https://github.com/aetherion-dt/floorplan-engine)) | steps, metres, the doors in the way |
| [Plan check](docs/plan.md) | Which rooms can nobody reach? | IFC, a width | all rooms, the doors to measure or widen first, CSV and JSON |
| [Robots](docs/robots.md) | Who waits for whom? | delivery, cleaning and patrol jobs | a timetable without meetings, delays with their cause, JSON |
| [Arrivals](docs/arrivals.md) | Will everyone be on time? | arrivals, desk, lifts, exit lanes | where 240 visitors wait, the queue at the exit, JSON |
| [Signs](docs/signs.md) | Where do signs help? | a DXF or the sample | who gets lost with each placement, a 3D walk, JSON and GLB |

**Blind crossing** · Open the crossing above the robot timetable in [Robots](robots.html?lang=en). Scrub to 2 s, remove the wall, then compare either priority with independent movement. Both robots start 5 m away at 1 m/s. The source is a synthetic 1 m grid in `fleet.js` using the existing scheduler and `geometry.js` segment test. Sight is sampled every 0.5 s and touching the wall counts as blocked. With the wall, first sight is at 2.5 s. Without priority both reach the centre at 5 s. Reserving the cell leaves one empty tick, so the second robot waits 2 s and crosses at 7 s. Visibility does not trigger braking or dispatch. This example is independent of the loaded building, has no sensor input and cannot establish real-world safety.

**가려진 교차로** · 로봇 시간표 위의 교차로를 펼치고 2초에서 벽을 없애 보세요. 벽이 있으면 2.5초에 처음 서로 보입니다. 각자 이동하면 5초에 동시에 진입합니다. 순서를 미리 정하면 한 대가 2초 기다리고 7초에 통과합니다. 별도 합성 예시로, 시야에 따른 제동이나 실제 안전성을 평가하지 않습니다.

**見通しの悪い交差点** · 運行表の上の交差点を開き、2秒の時点で壁を外してみてください。壁があると初めて互いに見えるのは2.5秒です。個別に進むと5秒で同時進入し、優先順を決めると後続は2秒待って7秒で通過します。独立した模擬例で、視認後の制動や実際の安全性は評価しません。

Run `node --test fleet.test.js` and `python3 check_corner.py` to check the timing and controls.

**Inspect a blocked crossing** · Close D7 and open **D7 detour** for patrol robot 3. Tap 1, D7 or 2 to locate the split, blocked crossing and rejoin. The inset follows the planned grid edges between shared nodes (6 m dashed before, 22 m solid after). The door marker is the midpoint of the crossed grid edge. It is a schematic, not a surveyed door coordinate. The first crossing must match a walk on the same floor with the same endpoints. Missing routes, repeated nodes or reversed joins suppress the inset.

**D7 갈림길** · D7을 차단하고 3번 순찰에서 1, D7, 2를 눌러 갈림점과 막힌 문, 합류점을 확인하세요. 점선 6m와 실선 22m는 해당 구간만 비교한 값입니다. 문 표시는 통과하던 격자 변의 중앙입니다.

**D7 分岐** · D7を閉じ、3番の巡回で1、D7、2を押すと分岐、閉鎖扉、合流を確認できます。破線6mと実線22mはこの区間だけの距離です。扉の印は経路が扉を横切る格子辺の中点です。

**3D detour comparison** · In the [coordinated robot example](https://labs.atrn.ai/demo/wayfinding/robots.html?lang=en), close D7 and switch between robots. The planner recomputes all jobs from departure. A follows the previous path and the numbered marker follows the new one on the same clock. Positions jumps to the largest sampled 3D separation (one-second samples, coarser for runs over 5,000 seconds). The columns compare horizontal distance, total waiting, arrival at the final work stop and return to the bay. A dash means the job could not be scheduled. The comparison lasts until the next plan change. Lift links use the current plan only.

**3D 우회 비교** · 서로 양보 모드에서 D7을 닫으면 출발부터 다시 계산합니다. A는 이전 위치, 번호는 변경 후 위치입니다. 위치 비교를 누르면 두 위치가 가장 멀어진 표본 시각으로 이동합니다. 예시 순찰의 마지막 작업지 도착은 2:06에서 3:35로 늦어집니다. 수치는 합성 모의 결과입니다.

**3D迂回比較** · 譲り合うモードでD7を閉じると、出発時点から全経路を再計算します。Aは元の位置、番号は変更後の位置です。位置比較で両者が最も離れたサンプル時刻を確認できます。模擬巡回の最終作業地点への到着は2:06から3:35に変わります。

**Shared lift** · Choose the 1:15 delivery in the sample timetable. Robot 2 waits at the landing from 1:10, boards at 1:15 and exits at 1:32. Use the four time buttons to inspect the robot, then follow the Elevator Lab link. The simulation includes boarding and exit in the 17-second ride. The 5-second wait excludes work and delays elsewhere. Only language, job type, floors and whole-second durations travel to the hosted demo. An incomplete or unsupported trip has no link. Try [cleaning on floor 2](https://labs.atrn.ai/demo/wayfinding/robots.html?lang=en&jobs=c204) for a ride without a wait.

**공유 승강기** · 예시에서 1:15 배송을 고르세요. 2번 로봇은 1:10부터 승강장에 5초 대기하고 1:15에 탑승해 1:32에 내립니다. 네 시점으로 이동하거나 승강기 상세 재생을 열 수 있습니다. 모의 운행 17초에는 승하차가 포함됩니다. 값이 불완전하면 링크를 제공하지 않습니다.

**共用エレベーター** · 例の 1:15 の配送を選びます。2番のロボットは 1:10 から乗り場で5秒待ち、1:15 に乗り、1:32 に降ります。4つの時点を確認したり、詳細再生を開いたりできます。模擬運行の17秒には乗降を含みます。値が不足する場合はリンクを表示しません。

[Step through the robot timetable](https://labs.atrn.ai/demo/wayfinding/robots.html?lang=en). Use the arrows above the tracks to visit a wait or a meeting. Outlines identify the affected robots at that time. Switching between giving way and taking the shortest routes keeps the same elapsed time.

![The highlighted lane shows robot 2 waiting on the first floor](docs/robots.png)

## Reading the results

- A **width that the plan does not record** is shown as unknown. It blocks a wheelchair route until someone enters a value; it is never filled in.
- Distances follow a grid of 1 m over the plan. They are longer than a straight line and were not measured on site.
- Visitors, approvals, lift timetables and robots are simulated. Two placements or policies are always compared with the same visitors.

## How it was checked

- `npm test` compares routes with an independent search, measures every pair of rooms there and back, checks robots' arrival times against an exhaustive search on small grids, repeats 27,000 sign trials of the Python original and adds up every queue by hand-calculated cases.
- `npm run check` opens each page in a browser and uses it: drags, taps, keys, files, exports, three languages and widths from 320 to 1440 px. It needs `pip install playwright` and `python3 -m playwright install chromium`. `ENGINE=webkit` uses another engine, `SITE=dist` tests the static build.
- Not checked: a real building. The IFC reader was tried only on the synthetic files in this repository.

## Limits

- Not a survey, an accessibility certificate, an evacuation plan or a robot controller.
- IFC up to 20 MB, 12 floors and 24,000 cells. Walls and columns are cut 1 m above the floor; furniture, ramps and locks are ignored.
- What you set on a sample is kept in the page address, so a reload or a link brings it back. An opened file never goes there. Routes, Plan check and Robots keep it in the browser tab until you close it, but a reload resets what you set on it; Signs forgets it, so save the JSON there to keep a plan with its signs. Files stay in the browser. Exports contain room names and coordinates of the plan, so check them before sharing.

## Data and licences

All plans and people are made for this project: `office.ifc` by [office-fixture.mjs](office-fixture.mjs), `doors.ifc` and its variants by [door-fixture.mjs](door-fixture.mjs), `example.ifc` by [sample_ifc.py](sample_ifc.py), `clinic.json` with Floorplan Engine, the 30 car parks by [lab.py](lab.py). No measured or third-party data is included.

Libraries: [three.js](https://github.com/mrdoob/three.js) (MIT) and [web-ifc](https://github.com/ThatOpen/engine_web-ifc) (MPL-2.0), both unchanged; glTF Validator (Apache-2.0) for tests; OR-Tools (Apache-2.0) only to regenerate the car parks.

The code and the sample plans of this repository are under the [MIT licence](LICENSE).
