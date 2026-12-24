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
- 수평 이동은 4방향 격자를 사용한다. 바닥 위 1 m에서 IfcWall과 IfcColumn 단면을 구하고 0.28 m 이내의 지점과 이동선을 제외한다. 문 속성은 기존 개구부를 통과하는 격자 이동을 제한한다. 벽에 새 개구부를 만들지 않는다. 가구, 경사로, 출입 권한과 잠금 상태는 판단하지 않는다.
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

<a id="attributes"></a>
## 문과 공간 / Doors and spaces

합성 IFC4 [doors.ifc](doors.ifc)는 20 × 14 m 단층 실험실이다. 1 m 격자에서 D1을 지나는 일반 경로는 28 m다. 무단차 폭 0.9 m에서 D1은 0.82 m라 제외된다. **문폭 합성 예시**는 D2 전체 폭 1.4 m 추정과 D3 수동 대체 1.3 m를 켜므로 S2를 지나 42 m로 우회한다. S2 공개 여부는 미상이다. 미상 공간 차단 후 S2만 수동 허용하면 우회로가 복구된다. 파일을 직접 열면 두 폭 가정과 미상 공간 차단, 객체별 편집이 초기화된다. 문 객체가 하나도 없는 모델은 전 구간 수동 문폭을 쓴다.

- Width precedence is a positive manual edit in metres, then an instance property named `ClearWidth`, `EffectiveClearWidth` or `ClearOpeningWidth`, then optional `OverallWidth`, then an optional manual fallback. Unknown width blocks mapped crossings in step-free mode. Overall width can overstate usable clearance.
- The reader follows direct `IfcRelDefinesByProperties` links. It reads space names, `NetFloorArea` and boolean `PubliclyAccessible`. False blocks the space for every route unless overridden. Unknown remains visible and is allowed by default. Area is descriptive. A public flag cannot establish access rights.
- Explicit property units take precedence over project units. Supported metre prefixes include milli, centi, deci and kilo. Square prefixes are squared. Conversion-based units require a resolvable factor and matching dimension. Unresolved measurements stay unknown. Geometry already arrives in metres. The fixture converts 820 mm to 0.82 m and 80,000,000 mm² to 80 m².
- A door crossing uses the oriented centre segment of a thin rectangular footprint. Space bottom triangles exclude grid nodes and edge midpoints. Objects require a unique slab level within 0.45 m of the base. Unmapped objects are skipped. Check the floor plan before interpreting a result. Real building accuracy remains untested.

Regenerate the fixture with `node door-fixture.mjs`. Run `npm test` and, with the loopback server running, `python3 check_attributes.py`. The browser capture is written to `output/attributes.png`.

<a id="rotation"></a>
## 회전·중첩 좌표 / Nested placements

[회전 합성 IFC](rotated.ifc)를 **IFC 열기**로 불러오고 0.5 m 격자를 선택한다. +90° 부모 좌표계와 −45° 자식 좌표계에 각각 평행 이동을 적용하고 문마다 별도 로컬 원점을 사용했다. D1의 형상 길이는 2 m지만 유효폭은 속성값 0.82 m다. 형상 길이를 통행 가능 폭으로 쓰지 않는다. D1은 S1과 S3, D2는 S2와 S3, D3은 S1과 S2에 인접하는 것으로 추정한다. D3 유효폭은 미상이다.

The geometry reader composes local placements once. The longest projected vertical side sets the portal direction. The model requires four supported corners, at least a 2:1 aspect ratio and a side spanning at least 75% of the long dimension. It intersects grid edges with the finite door segment. Conflicting clearances, unsupported clear-width units and clearances above overall width require explicit per-door review. A manual edit cannot repair an unmapped shape.

Six samples per side cover the middle half of the door at 5 and 20 cm beyond each face. Every sample on a side must identify the same single space, with distinct spaces on opposite sides. Otherwise adjacency remains unknown. These labels describe geometry only. They do not create links or establish access rights. A missing space, overlapping zones, a thick wall, curved leaves, open swing geometry or a coarse lattice can prevent reliable identification.

Run `node door-fixture.mjs --rotated` to regenerate the rotated fixture. The regression selects nodes near points 2 m along each normal from D1, distinct from the default browser endpoints. At 0.5 m spacing with 0.9 m clearance, the strict case fails. Using D2 overall width and a 1.3 m fallback for D3 gives a 29 m detour. A manual 1.1 m D1 override gives 5 m. These distances depend on lattice orientation. The browser test writes `output/rotated.png`.

<a id="obstructions"></a>
## 인접 공간을 확정할 수 없는 경우 / Ambiguous adjacency

[회전 기준 파일](rotated.ifc)에서 D1의 인접 공간은 S1 ↔ S3으로 추정된다. 아래 합성 IFC는 같은 중첩 좌표계에서 한 가지 조건씩 바꾼 독립 파일이다. **IFC 열기**로 각각 불러와 D1의 **인접 공간 미상** 사유를 확인한다. 세 경우 모두 D1의 IFC 유효폭 0.82 m와 D2·D3의 인접 공간 쌍은 유지된다.

| 합성 파일 | D1 주변 변경 | 미상 사유 |
| --- | --- | --- |
| [thick-wall.ifc](thick-wall.ifc) | 개구부를 800 mm 두께 벽으로 채움 | 문 중심이 벽·기둥 내부 |
| [occluded.ifc](occluded.ifc) | 검사점 사이에 40 × 120 mm 기둥 배치 | 벽·기둥 차폐 |
| [overlap.ifc](overlap.ifc) | 같은 위치에 40 × 120 mm 공간 추가 | 공간 중첩 또는 경계 접촉 |

At 1 m above the slab, the model checks whether a solid contains the door centre and whether wall or column sections touch the central half of the opening out to 20 cm beyond both faces. Each side still requires six consistent samples. A competing space touching the band between 5 and 20 cm also invalidates that side, even between samples. The UI reports the first failed check. No space link is inferred when evidence is ambiguous.

인접 공간 추정은 보행 격자와 별개다. 벽으로 막힌 D1에는 통과 간선이 없다. 부분 차폐나 공간 중첩만으로 통행 전체를 금지하지 않는다. 실제 통행 가능성이나 안전성을 판정할 수 없다. 검사 높이와 범위 밖의 장애물, 누락된 형상, 공간 내부의 작은 빈틈은 놓칠 수 있다.

Regenerate with `node door-fixture.mjs --thick-wall`, `node door-fixture.mjs --occluded` and `node door-fixture.mjs --overlap`. Run `npm test` for 0.5, 1 and 2 m lattices. With the local server running, `python3 check_attributes.py` checks the three messages, then reloads the original rotated model to verify recovery. All dimensions and outcomes are synthetic.
