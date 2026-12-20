# 마지막 300m / The last 300 metres

[로컬 데모 열기](http://127.0.0.1:8744/) · [모바일 화면](arrival-mobile.png) · [구현](journey.js) · [테스트](arrival.test.js)

지하 2층 주차면에서 8층 회의실까지 한 방문자의 동선을 따라간다. 승강기 두 번과 접수 절차가 포함된다. 모든 방문자, 권한, 대기열과 건물은 합성이다. 실제 시설의 운영 결정을 위한 예측값이 아니다.

Follow one simulated visitor from a parking bay through two lift banks and lobby access control to a meeting room. No observed people, access records, floor plans or building telemetry are used. This experiment is independent of the IFC and signage screens.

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
node --test arrival.test.js
node --input-type=module -e 'import {compare} from "./journey.js"; for (const rate of [5,3]) console.table(compare({rate}).map(p=>({rate,policy:p.id,...p.summary})))'
python3 serve.py
```

In a second terminal with Playwright Chromium installed, run `python3 check_arrival.py`. Use `--capture` to refresh the desktop and mobile screenshots. The arrival screen itself requires no downloaded client library.

## 확장 계획 / Planned extensions

- **접근성** — 단차, 경사, 문 폭과 회전 공간을 경로 제약으로 추가한다. 휠체어와 동반자의 탑승 면적, 승강기 고장 시 대체 경로를 시험한다. 연결된 경로가 없을 때는 불가능으로 표시한다. 보행 속도 조절만으로 접근성을 판정하지 않는다.
- **출차 정체** — 회의 종료 시각 분포, 주차 정산 처리율, 차로별 대기와 램프의 대기 공간을 추가한다. 출차 시간 P90과 대기열이 통행로까지 늘어나는 횟수를 비교한다.
- **Future work** includes step-free routing with explicit clearances, lift capacity by occupied space and return-trip vehicle queues with spillback. Neither is included in the current estimates.
