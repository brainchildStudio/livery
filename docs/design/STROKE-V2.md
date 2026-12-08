# 획 JSON v2

v1(선 중심, 굵기 6 고정)을 건드리지 않고 더한 형식. 중심은 채운 면이다. 56 격자, y 아래쪽, `version: 2`.
코드: `src/engine/stroke-v2.ts`(타입·펼치기) · `resolve-v2.ts`(불리언·판) · `check-v2.ts`(검사) · `stroke-v2-svg.ts`(평면·파비콘 소형) · `scene3d-v2.ts`(3D 조각).

## 형식

```
{ version: 2, id, reason, fills?: Fill[], strokes?: Stroke[], repeat?, mirror? }
```

- 경로 연산: `['L', x, y]` · `['A', cx, cy, r, 시작도, 끝도]` · `['C', x1, y1, x2, y2, x, y]`(3차 곡선, v2 신규).
- 면(Fill): 닫힌 경로 `{start, ops}` 또는 모듈 `{mod, at:[x,y], s, rot?}`. 선택 필드 `ink`(역할) `alpha` `repeat` `mirror`.
  - 불리언: `plus`(더하기) `and`(겹친 곳만) `minus`/`holes`(빼기). 이 순서로 계산.
  - 같은 역할·투명도의 면은 하나로 합쳐진다. 역할이 다르면 겹쳐 그린다.
- 선(Stroke): `w` 숫자 또는 `[시작, 끝]`(가변 굵기, 4~20), `cap` butt/round/square, `ink`, `alpha`.
- 복제 `repeat {n, cx?, cy?, rot?, dx?, dy?}`: 회전(기본 360/n)·이동 복제. 거울 `mirror 'x'|'y'|'xy'`: 격자 가운데(28) 기준. 요소와 마크 전체 어디든 쓴다.
- 색 역할 `primary | secondary | accent | ink`. hex 를 직접 쓰지 않고 브랜드 팔레트에서 채운다.
- 모듈 `circle square quarter semi tri hex leaf diamond star4 arch drop`: 셀 `[x, y, s, s]` 안에 놓이고 `rot` 도만큼 셀 가운데에서 돈다.
  quarter 는 직각이 왼쪽 위, semi 는 셀 위쪽 절반, leaf 는 오른쪽 위와 왼쪽 아래 모서리를 잇는 렌즈.

## 자동으로 나오는 것

- 외곽선 판: 같은 정의에서 면을 안쪽으로 두께 t 의 띠로(`resolveMark(m, {plate: t})`, `symbolSVGv2(..., {plate})`).
- 단색 판: `mono` 색 하나에 역할을 농도로(primary·ink 1, accent 0.7, secondary 0.45).
- 파비콘 16·32px: `faviconSmallSVGv2`. 꼭짓점 16개 이하 면은 정수 px 에 붙이고, 선은 2px 이상.
- 3D: `v2Pieces`(Shape 목록, 역할별 두께 primary·ink 0.56 / secondary 0.62 / accent 0.68, 겹치는 조각은 z 를 조금 밀어 깜박임 방지) + `extrudeSoftV2`(둥근 베벨 압출).

## 검사(`validateMarkV2`)

오류: 개수(작성 24·펼친 뒤 64 초과) · 격자 밖 · 스스로 교차 · 32px 뭉개짐(틈 3.5 미만, 맞닿은 곳 제외) · 선 굵기 범위 · 호 연속.
경고: 서로 다른 역할이 겹침 · 16px 에서 막힐 구멍. 불리언과 복제 뒤의 최종 형태에서 검사한다.

## AI 프롬프트 초안 (ai-prompt.ts 는 아직 안 고침)

> 마크는 채운 면으로 만든다. 선(strokes)은 전체의 일부(한두 획)로만 쓴다.
> 1. 큰 덩어리 하나를 `fills` 로 잡는다. 모듈(원·사분원·잎·아치…)이나 닫힌 경로.
> 2. 반복과 대칭은 `repeat`·`mirror` 로 쓰고 좌표를 복사하지 않는다.
> 3. 오목한 모양은 `minus`, 합친 덩어리는 `plus`, 겹친 곳만은 `and` 로 만든다.
> 4. 색은 hex 가 아니라 역할(primary·secondary·accent·ink). accent 는 한 군데, 작게.
> 5. 맞닿는 모듈은 직선 모서리끼리 붙이거나 1 이상 겹친다. 틈은 3.5 이상이거나 0.
> 6. 32px 에서 읽히게 구멍은 폭 3.5 이상, 덩어리는 5개 이하.
> 7. 선이 필요하면 `C` 곡선과 `w:[가는, 굵은]` 로 한 획만, 끝은 round.

## 병합할 때 할 일

- `Brand.mark` 타입에 `MarkV2` 를 합치고 `svg.ts` 의 심볼 그리는 곳에서 `isMarkV2` 면 `symbolSVGv2`·`faviconSmallSVGv2` 로 위임.
- `scene3d.ts` 가 `v2Pieces`·`extrudeSoftV2` 를 쓰도록 연결(재질은 scene3d 쪽).
- `ai-prompt.ts` 에 위 초안 반영, `polygon-clipping` 의존성(이 브랜치 package.json 에 추가됨).

## 알려진 한계

- 둥근 모듈끼리 모서리만 맞닿으면 쐐기 틈이 생겨 뭉개짐 오류가 난다. 직선 모서리끼리 붙이거나 겹친다.
- 외곽선 판은 좁은 부분이 많은 면(네 잎 클로버 등)에서 속이 차 보일 수 있다.
