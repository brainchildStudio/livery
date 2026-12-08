// 가짜 AI 가 돌려주는 손으로 쓴 획 JSON 6안. 56 격자, 선 굵기 6. 마지막 안은 검사에서 떨어지게 일부러 촘촘하게 썼음
import type { AnyMark, ShapesSrc } from '../engine/mark.ts'
import type { Mark } from '../engine/stroke.ts'

export const FIXED_MARKS: Mark[] = [
  {
    id: 'stairs', reason: '한 줄이 계단처럼 올라감. 앞으로 나아가는 느낌',
    strokes: [{ start: [4, 52], ops: [['L', 4, 40], ['L', 18, 40], ['L', 18, 28], ['L', 32, 28], ['L', 32, 16], ['L', 46, 16], ['L', 46, 4]] }],
  },
  {
    id: 'arch', reason: '바깥 문과 안쪽 문. 안으로 들어가는 입구',
    strokes: [
      { start: [8, 50], ops: [['L', 8, 28], ['A', 28, 28, 20, 180, 360], ['L', 48, 50]] },
      { start: [20, 50], ops: [['L', 20, 28], ['A', 28, 28, 8, 180, 360], ['L', 36, 50]], lit: [20, 50, 36, 50] },
    ],
  },
  {
    id: 'wave', reason: '두 줄의 물결. 일정한 박자로 이어짐',
    strokes: [
      { start: [4, 14], ops: [['A', 12, 14, 8, 180, 360], ['A', 28, 14, 8, 180, 0], ['A', 44, 14, 8, 180, 360]] },
      { start: [4, 42], ops: [['A', 12, 42, 8, 180, 360], ['A', 28, 42, 8, 180, 0], ['A', 44, 42, 8, 180, 360]], lit: [4, 42, 52, 42] },
    ],
  },
  {
    id: 'square-spiral', reason: '네모난 말림. 바깥에서 안으로 모이는 집중',
    strokes: [{ start: [4, 4], ops: [['L', 52, 4], ['L', 52, 52], ['L', 4, 52], ['L', 4, 16], ['L', 40, 16], ['L', 40, 40], ['L', 16, 40], ['L', 16, 28]], lit: [16, 40, 16, 28] }],
  },
  {
    id: 'open-ring', reason: '열린 고리와 가운데 막대. 하나로 묶이되 닫히지 않음',
    strokes: [
      { start: [45.32, 38], ops: [['A', 28, 28, 20, 30, 330]] },
      { start: [28, 20], ops: [['L', 28, 36]], lit: [28, 20, 28, 36] },
    ],
  },
  {
    id: 'rings-tight', reason: '겹겹의 아치. 안쪽으로 깊어지는 층',
    strokes: [
      { start: [7, 50], ops: [['L', 7, 28], ['A', 28, 28, 21, 180, 360], ['L', 49, 50]] },
      { start: [14, 50], ops: [['L', 14, 28], ['A', 28, 28, 14, 180, 360], ['L', 42, 50]] },
      { start: [21, 50], ops: [['L', 21, 28], ['A', 28, 28, 7, 180, 360], ['L', 35, 50]] },
    ],
  },
]

/** 면(v2) 안 셋. 예시 라이브러리(src/library/marks-v2)의 것을 옮김 */
export const FIXED_V2: ShapesSrc[] = [
  {
    kind: 'shapes', version: 2, id: 'leaf-cross', reason: '잎 넷이 네 방향으로 도는 꽃',
    fills: [{ mod: 'leaf', at: [4, 4], s: 22, repeat: { n: 4 } }, { start: [33, 28], ops: [['A', 28, 28, 5, 0, 180], ['A', 28, 28, 5, 180, 360]], ink: 'accent' }],
  },
  {
    kind: 'shapes', version: 2, id: 'quad-pie', reason: '사분원 넷이 네 색으로 틈을 두고 모임',
    fills: [
      { mod: 'quarter', at: [4, 4], s: 22, rot: 180 }, { mod: 'quarter', at: [30, 4], s: 22, rot: 270, ink: 'secondary' },
      { mod: 'quarter', at: [30, 30], s: 22, ink: 'accent' }, { mod: 'quarter', at: [4, 30], s: 22, rot: 90, ink: 'ink' },
    ],
  },
  {
    kind: 'shapes', version: 2, id: 'split-disc', reason: '원판이 둘로 갈려 서로 다른 색',
    fills: [{ mod: 'semi', at: [4, 4], s: 48, rot: 270 }, { mod: 'semi', at: [4, 4], s: 48, rot: 90, ink: 'secondary' }],
  },
]

/** 가짜 AI 가 한 번에 돌려주는 6안: 면 셋과 획 셋을 섞음(첫 안은 획이라 변형·AI 고치기 흐름이 그대로 이어짐). 마지막 안만 검사에서 떨어짐(자리 0~4 는 통과) */
export const FIXED_PROPOSALS: AnyMark[] = [FIXED_MARKS[0], FIXED_V2[0], FIXED_MARKS[1], FIXED_V2[1], FIXED_V2[2], FIXED_MARKS[5]]
