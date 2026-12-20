# IFC 다층 길찾기 / Multi-level routing

[로컬 앱 / Local app](http://127.0.0.1:8744/building) · [예시 도면 / Sample IFC4](example.ifc) · [설치 / Setup](README.md)

## 3개 층을 이동하는 경로 검토

1. 예시 모델에서 **엘리베이터만**과 **계단만**을 번갈아 선택한다. 두 경로의 수평 보행 거리, 층간 이동 횟수, 비용을 비교한다.
2. 왼쪽 모형을 드래그해 회전시킨다. 하단 안내판 후보를 누르면 해당 층과 지점으로 이동한다. 재생 버튼과 슬라이더로 동선을 따라간다.
3. 오른쪽 층 선택기로 출발 층을 선택하고 **출발점**을 누른 후 지도를 클릭한다. 도착 층을 선택하고 **목적지**를 지정한다.
4. **층간 연결 검토**에서 잘못 추정한 연결을 삭제한다. 계단이나 승강기 추가를 누르고 서로 다른 층의 두 지점을 선택한다. 자동 연결을 지우거나 수동으로 추가한 뒤 같은 조건으로 다시 비교한다.
5. **경로 JSON**은 로컬 좌표와 층 번호, 안내판 후보, 비용을 내보낸다. 원본 모델과 수동 연결을 복원하는 편집 파일은 아니다. 격자 변경 또는 새 모델 로딩 시 편집이 초기화된다.

![IFC4 예시의 계단과 엘리베이터 연결, 층별 지도 및 안내판 후보](building.png)

Choose a travel mode and rotate the exploded view. Pick an origin and destination on different floor maps. Check the inferred connections, remove incorrect ones and add missing landing pairs. Scrub the route or jump to a proposed sign. A route JSON export contains local [x, z, level] coordinates and sign steps. It cannot restore the full building or edits.

## 방문 시뮬레이션 연결 / Visit simulation

[무단차 경로와 출차 계산](ARRIVAL.md#flow)에서 조건, 전달 방식, 제약을 확인한다. 경로 JSON과 별도로 **마지막 300m에 적용**은 좌표를 제외한 구간 요약을 같은 탭으로 전달한다. 슬라이더로 접수 위치를 바꾸면 접수 전후 거리와 탑승 구간이 달라진다. 경로 조건을 바꾼 뒤에는 접수 위치를 다시 확인한다.

Use the reception slider to split the computed path. Send transfers a segment summary in the same tab. The separate route JSON still includes coordinates. Recheck the reception point after changing constraints.

## 해석 기준 / Model

- 로컬 브라우저에서 STEP 형식의 IFC를 처리한다. 파일 20 MB, 삼각형 30만 개, 수평 슬래브 높이 12개, 전체 격자 24,000칸 이내다. 복잡한 파일은 구역별로 나누고 단순화한다.
- Levels come from groups of non-roof IfcSlab top faces within 0.25 m. L01 is the lowest detected slab. Labels do not preserve original floor names. Horizontal surfaces are sampled at grid points and three intermediate points per edge. Thin openings can be missed.
- 수평 이동은 4방향 격자를 사용한다. 바닥 위 1 m에서 IfcWall과 IfcColumn 단면을 구하고 0.28 m 이내의 지점과 이동선을 제외한다. 문은 형상에 개구부가 있을 때만 반영된다. 가구, 경사로, 출입 권한과 잠금 상태는 판단하지 않는다.
- Automatic links are **estimates**. The vertical bounds of a single IfcStair, IfcStairFlight or elevator IfcTransportElement must span adjacent levels within 0.35 m. Nearest nodes within 2 m of the projected center are connected. Split flights and shaft openings often require manual corrections. The viewer exaggerates vertical spacing and simplifies walls.
- 경로 비용은 수평 이동 거리, 층간 연결 양 끝의 수평 이격 거리, 높이 차를 더한 값이다. 계단은 높이 차에 2배의 가중치를 둔다. 승강기 대기 시간은 제외한다. 이 값은 실제 이동 거리나 소요 시간이 아니다.
- Dijkstra minimizes modeled cost. For equal-cost paths a second pass favors fewer direction changes. Turn and transfer points suggest signs. This is separate from the placement simulation in the [single-floor studio](STUDIO.md). Neither tool validates accessibility or emergency egress.

## 재현 / Replication

The included model is an original synthetic IFC4 fixture. At 1 m spacing it yields three levels, 1,524 nodes and four vertical links. The default endpoints give cost 54 with elevators and 62 with stairs. This is a regression case for two route modes, not field evidence. Real project files have not been validated.

```sh
npm test
python3 check_building.py
```

Run the browser check after starting the local server and installing Playwright Chromium as described in the README. Use `python3 check_building.py --capture` with FFmpeg to refresh the screenshot and animated preview. Optional fixture regeneration uses `sample_ifc.py` and IfcOpenShell 0.8.3.post2. The included file needs no Python IFC library.

## 데이터와 라이선스 / Data and licenses

The parser runs in a dedicated browser worker. Source geometry stays in browser memory. Exported coordinates can reveal the floor layout. Use only plans you are authorized to process. Runtime library web-ifc uses MPL-2.0. Optional IfcOpenShell generation uses LGPL-3.0-or-later. No third-party binaries are included in the source archive.
