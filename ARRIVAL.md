# 마지막 300m / The last 300 metres

[로컬 데모 열기](http://127.0.0.1:8744/) · [모바일 화면](arrival-mobile.png) · [구현](journey.js) · [테스트](arrival.test.js)

지하 2층 주차면에서 8층 회의실까지 한 방문자의 동선을 따라간다. 승강기 두 번과 접수 절차가 포함된다. 모든 방문자, 권한, 대기열과 건물은 합성이다. 실제 시설의 운영 결정을 위한 예측값이 아니다.

Follow one simulated visitor from a parking bay through two lift banks and lobby access control to a meeting room. The default journey is synthetic. The optional IFC transfer replaces its geometry. People, access decisions, schedules and vehicle demand remain simulated in both modes.

## 비교하기 / Try it

1. **정책별 정시 도착률**에서 정책을 바꾼다. 방문자 번호는 유지된다. 재생은 선택한 사례의 전체 시간을 15초로 압축한다. 시간 막대나 구간 단추로 대기를 건너뛸 수 있다.
2. **교차 운행 지연 사례**를 누른다. 기본값에서 210번 방문자는 사전 등록만 적용하면 6분 40초, 승강기를 교차 운행하면 7분 25초가 걸린다. 총수송량은 같아도 한 번에 타는 인원이 줄어 다음 차를 기다릴 수 있다.
3. **권한 거절** 또는 **승인 만료** 사례를 고른다. 로비에서 경로가 끝난다. 거절을 지각으로 집계하지 않는다. 전원 거절일 때 도착자 통계는 빈값이다.
4. 유입을 분당 3명으로 바꾸거나 정시 기준을 변경하고 결과를 저장한다. JSON에는 설정, 합성 일련번호, 방문자별 시간표와 세 정책의 집계가 들어 있다.

Select a policy to keep the same visitor in view. Use the counterexample button to inspect a slower staggered trip. The case selector filters by final status. The playback length is normalized per case. Compare the times shown in the cards, not the animation speed. Exported JSON contains the inputs and all 720 trajectories, including failures.

## 기본 시나리오 / Default scenario

고정 시드 300, 240명, 분당 평균 5명, 기준 속도 1.2 m/s, 10분 이내 도착이다. 아래 시간은 분과 초로 표시한다.

| 정책 / Policy | 정시 / 240 | 지각 | 거절 | 만료 | 중앙값 | P90 | 평균 승강기 대기 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 현장 접수 / Desk | 43 | 167 | 15 | 15 | 15:31 | 21:50 | 1:13 |
| 사전 등록 / Pass | 205 | 5 | 15 | 15 | 6:41 | 8:39 | 1:19 |
| 등록 + 교차 운행 / Staggered | 208 | 2 | 15 | 15 | 6:14 | 8:14 | 0:53 |

기본 조건의 접수 수요는 창구 3곳의 평균 처리 능력인 분당 약 3.91명을 초과한다. 현장 접수의 긴 대기는 이 가정에 민감하다. 분당 평균 3명으로 줄이면 정시 인원은 각각 203명, 207명, 209명으로 차이가 줄어든다. 사전 등록이 접수 대기를 줄여도 기본 조건의 승강기 평균 대기는 73초에서 79초로 늘어난다.

At the default rate, demand exceeds expected desk capacity (3 × 60 / 46 ≈ 3.91 visitors per minute). Lowering the rate to three brings on-time counts to 203, 207 and 209. This is a finite, initially empty queue with one paired random seed. The difference is sensitive to load, start time, registration mix and the assumed processing times. No uncertainty intervals or real-world performance claims are implied.

## 계산 규칙 / Event model

- 한 번 생성한 방문자들을 세 정책에 그대로 사용한다. 도착 간격은 지수분포, 보행 속도는 기준의 85–115% 균등분포다. 300 m는 주차장 120 m, 로비 32 + 32 m, 사무층 116 m다. 주차면 변경 시 첫 구간만 60 또는 160 m로 바뀐다.
- Parking bank A departs at second 15, then every 60 seconds with eight seats. The ride takes 18 seconds. Lobby bank B starts at second 30. Two cars each carry six people in a 90-second cycle. Paired dispatch offers 12 places every 90 seconds. Staggered dispatch offers six every 45 seconds. The ride takes 35 seconds. First come, first served, with ties resolved by serial number. Arriving exactly at departure permits boarding if a seat is free.
- 혼합 조건의 확률은 사전 승인 70%, 담당자 확인 24%, 거절 6%다. 기본 정책에서 3개 창구가 도착 순으로 32–60초씩 응대한다. 나머지 정책에서 승인자는 대기 없는 8초 QR 확인을 이용한다. 담당자 확인은 창구를 떠난 뒤 25–235초가 걸리며 180초를 초과하면 만료된다. 실제 권한 시스템이나 인증 정보와 연결하지 않는다.
- On-time share includes the entire cohort in the denominator. The median and 90th percentile use the nearest rank among completed journeys. Mean lift wait sums both queues per completed journey. The time origin for each visitor is departure from their bay. A rejection or timeout ends the trace at reception. No arrivals means null time statistics. Time values are in seconds in JSON.

## 재현 / Reproduce

```sh
npm ci --ignore-scripts
node --test arrival.test.js flow.test.js
node --input-type=module -e 'import {compare} from "./journey.js"; for (const rate of [5,3]) console.table(compare({rate}).map(p=>({rate,policy:p.id,...p.summary})))'
python3 serve.py
```

In a second terminal with Playwright Chromium installed, run `python3 check_arrival.py`. Use `--capture` to refresh the desktop and mobile screenshots. The arrival screen itself requires no downloaded client library.

<a id="flow"></a>

## IFC 경로와 접근성 / IFC routing and access

1. [다층 경로](http://127.0.0.1:8744/building)에서 예시 IFC 또는 로컬 도면을 연다. 계단, 승강기, 출발점과 목적지를 확인한다. **무단차 · 폭 1.2 m**를 선택하고 접수 위치를 조정한다.
2. **마지막 300m에 적용**을 누른다. 경로를 찾지 못하면 전송할 수 없다. 기본 접수 위치는 첫 층간 이동 직후이며, 마지막 지점에 도착한 경우나 같은 층 내에서는 경로 단계의 중간이다. 이 위치는 이용자가 정하는 가정이다.
3. 같은 탭의 방문 모형은 수평 보행, 계단, 승강기 구간과 접수 전후를 구분한다. 주차 위치 메뉴는 잠긴다. **IFC 해제**는 탭의 전달 데이터를 삭제하고 기본 모형으로 돌아간다. 초기화는 전달 경로를 유지한다.
4. **승강기 점유 모형**에서 1칸, 휠체어 2칸, 동반자 포함 3칸을 비교한다. 무단차 선택 시 초기 속도는 0.9 m/s이고 2칸으로 시작한다. 240팀이 모두 같은 칸을 쓰는 부하 시험이며, 실제 이용자 구성이나 능력을 뜻하지 않는다. 일반 IFC 경로에서 휠체어를 시험하려면 먼저 무단차 조건으로 다시 계산한다.

![Step-free profile and reception point on the synthetic model](access.png)

| 예시 설정 / Synthetic example | 수평 거리 / Horizontal travel |
|---|---:|
| 1 m 격자, 일반 | 46 m |
| 1 m 격자, 폭 1.2 m, 회전 지름 추가 검사 없음 | 58 m |
| 1 m 격자, 폭 1.2 m, 회전 지름 1.5 m | 경로 없음 / No path |
| 0.5 m 격자, 폭 1.2 m, 회전 지름 1.5 m | 48 m |

접수 전 31 m와 후 27 m인 58 m 예시에서는 권한 거절 및 승인 만료 팀이 31 m만 이동하고 복귀한다. 격자를 바꾸면 출발·도착 지점이 새 격자에 맞춰지며 수동 연결도 초기화된다. 경로 없음은 이산 모형의 결과다. 실제 통행 불가로 단정할 수 없다.

**Geometry.** The step-free profile removes stairs and tests wall and column clearance along edges using half the requested width. Eight radial samples at nodes and midpoints approximate slab support. Optional turning disks restrict bends and lift transfers at intermediate nodes. Straight passage remains possible. Sill and slope are shared assumptions. [Mapped doors](BUILDING.md#attributes) use individual widths when available. A door narrower than the requested width, sill above 20 mm or slope above 8% blocks the step-free scenario. These are illustrative thresholds. They are neither measurements nor a compliance assessment. Lift outage removes all lift links. No crowd interactions or wheelchair maneuvering dynamics are modeled.

**Transfer.** Only level indices, distances, rise, connector offset, grid and scenario settings go through browser session storage. No filename or XY geometry is transferred. A tab can retain this summary until cleared. At most 64 compressed legs are supported. Consecutive collinear vertical transfers of the same type and direction with zero horizontal offset are combined unless interrupted by reception. A lift ride takes 10 s plus absolute rise divided by 1.5 m/s. Stairs take absolute rise divided by 0.32 m/s. Any connector offset adds offset divided by walking speed. Horizontal travel shown excludes those offsets. Each boarding uses the assumed A or B schedule according to its position before or after reception. Separate boardings have independent queues. The slot budget per car is rounded down before combining simultaneous departures. Pressing Apply does not import a real lift schedule or access log.

## 출차 정체 / Departure queues

방문팀당 차량 한 대가 같은 경로로 돌아간다. 접수 실패 팀은 즉시 복귀한다. 나머지는 모의 시작 후 공통 종료 시각에 가상 팀별 지연을 더한 시각과 실제 도착 시각 중 늦은 시각에 출발한다. 기본값은 60분 후부터 8분간 분산이다. 귀환 승강기는 별도 대기열이다. 주차면 복귀 직후 정산 대기열에 합류한다.

The selected policy feeds a return simulation. Cars share one first-come, first-served queue across identical lanes. Compare the same ready times with one additional lane. The fixed service time includes payment and barrier processing. P90 measures time from car readiness to clearance, including queueing and service, excluding the return walk and lift. Queue length excludes vehicles in service. Above-capacity vehicles wait upstream without blocking other traffic. A spill episode starts on a transition from at or below capacity to strictly above it. Occupancy changes at the same instant are combined. No vehicle physics, intersection conflicts or opposing lift traffic are included.

기본 300 m 합성 조건에서 등록 + 교차 운행, 정산 16초, 램프 12대일 때의 결과다. IFC 경로를 전달하면 다시 계산한다.

| 차로 | 최대 대기 | 출차 P90 | 초과 횟수 | 초과 누적 시간 |
|---|---:|---:|---:|---:|
| 1 | 112대 | 26분 35초 | 3회 | 50분 00초 |
| 2 | 17대 | 2분 02초 | 10회 | 4분 41초 |

증설 후 용량 근처에서 짧은 초과가 반복되어 횟수는 늘었지만 누적 시간은 줄었다. 초과 횟수만으로 혼잡을 판단하면 결론이 달라진다. 실측 자료가 아닌 예시다.

Run `python3 check_flow.py` alongside the local server for the IFC handoff, accessible detour, failure, queue and mobile checks. Add `--capture` to refresh the synthetic screenshots. The arrival/2 export includes simulation settings, all policy rows and the selected policy’s two exit cases. Distances and level transitions may reveal aspects of a private plan. Review exports before sharing.

<a id="calibration"></a>
## 합성 집계 보정 / Synthetic aggregate calibration

기본 [마지막 300m](http://127.0.0.1:8744/arrival)에서 **예제 적용**을 누르거나 [observations.json](observations.json)을 선택한다. 가상의 120건에서 총 보행 거리 12,000 m를 총 보행 시간 12,000초로 나누고, 순수 창구 처리 시간 4,080초를 건수로 나눈다. 평균 속도 1.00 m/s와 창구 평균 34초를 적용한다. **보정 해제**는 수동 속도와 창구 평균 46초를 복원한다. 기본 240팀의 현장 접수 정시 도착은 43팀에서 159팀으로 변한다. 두 입력을 함께 바꾼 합성 민감도 실험이며 현장 효과 추정치는 아니다.

The local JSON reader accepts only the six example fields, schema `synthetic-aggregate/1`, literal `synthetic: true`, integer count ≥ 20 and positive numeric totals. File limit is 4,096 bytes. Derived speed must be 0.6–1.8 m/s and desk service 5–180 s. The model scales each seeded desk duration by the new mean divided by 46 and retains the original speed variation, QR service and visitor sequence. The comparison holds other settings fixed. The export includes derived settings only for calibration. The flag cannot verify provenance or guarantee anonymity. Use generated totals only. Never submit individual records.
