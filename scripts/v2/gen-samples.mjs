// v2 결 샘플을 src/library/marks-v2/<id>.json 으로 쓴다. 도형 도우미로 좌표를 계산하고, 결과는 평범한 JSON 데이터.
// 쓰고 나서 검사(validateMarkV2)를 돌려 오류가 있으면 알려 줌. `node scripts/v2/gen-samples.mjs`
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { validateMarkV2 } from '../../src/engine/check-v2.ts'

const D = Math.PI / 180, r3 = (n) => +n.toFixed(3)
const pt = (cx, cy, r, a) => [r3(cx + r * Math.cos(a * D)), r3(cy + r * Math.sin(a * D))]
const poly = (p) => ({ start: p[0], ops: p.slice(1).map((q) => ['L', ...q]) })
const rect = (x, y, w, h) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]])
const circ = (cx, cy, r) => ({ start: pt(cx, cy, r, 0), ops: [['A', cx, cy, r, 0, 180], ['A', cx, cy, r, 180, 360]] })
/** 둥근 사각형. r = 숫자 또는 [왼위, 오른위, 오른아래, 왼아래] */
const rr = (x, y, w, h, r) => {
  const [a, b, c, d] = Array.isArray(r) ? r : [r, r, r, r], ops = []
  ops.push(['L', x + w - b, y]); if (b) ops.push(['A', x + w - b, y + b, b, -90, 0])
  ops.push(['L', x + w, y + h - c]); if (c) ops.push(['A', x + w - c, y + h - c, c, 0, 90])
  ops.push(['L', x + d, y + h]); if (d) ops.push(['A', x + d, y + h - d, d, 90, 180])
  ops.push(['L', x, y + a]); if (a) ops.push(['A', x + a, y + a, a, 180, 270])
  return { start: [x + a, y], ops }
}
/** 알약: 두 중심 (x1,y1)-(x2,y2), 반지름 r */
const capsule = (x1, y1, x2, y2, r) => {
  const f = Math.atan2(y2 - y1, x2 - x1) / D, n1 = f - 90, n2 = f + 90
  return { start: pt(x1, y1, r, n1), ops: [['L', ...pt(x2, y2, r, n1)], ['A', x2, y2, r, n1, n2], ['L', ...pt(x1, y1, r, n2)], ['A', x1, y1, r, n2, n2 + 180]] }
}
const pie = (cx, cy, r, a0, a1) => ({ start: [cx, cy], ops: [['L', ...pt(cx, cy, r, a0)], ['A', cx, cy, r, a0, a1]] })
const sector = (cx, cy, R, r, a0, a1) => ({ start: pt(cx, cy, R, a0), ops: [['A', cx, cy, R, a0, a1], ['L', ...pt(cx, cy, r, a1)], ['A', cx, cy, r, a1, a0]] })
/** 점들을 부드럽게 지나는 닫힌 곡선(Catmull-Rom -> 3차 곡선) */
const blob = (p, k = 1 / 6) => {
  const n = p.length, g = (i) => p[(i + n) % n], ops = []
  for (let i = 0; i < n; i++) {
    const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2)
    ops.push(['C', r3(b[0] + (c[0] - a[0]) * k), r3(b[1] + (c[1] - a[1]) * k), r3(c[0] - (d[0] - b[0]) * k), r3(c[1] - (d[1] - b[1]) * k), r3(c[0]), r3(c[1])])
  }
  return { start: p[0].map(r3), ops }
}
const ringPts = (cx, cy, radii, a0 = 0) => radii.map((r, i) => pt(cx, cy, r, a0 + (360 * i) / radii.length))
const starPts = (cx, cy, R, r, n, a0 = -90) => Array.from({ length: 2 * n }, (_, i) => pt(cx, cy, i % 2 ? r : R, a0 + (180 * i) / n))
const A = 'accent', P2 = 'secondary', INK = 'ink'
const S = []
const add = (id, reason, m) => S.push({ version: 2, id, reason, ...m })
const mod = (m, x, y, s, extra = {}) => ({ mod: m, at: [x, y], s, ...extra })
const rotPts = (p, deg, cx = 28, cy = 28) => p.map(([x, y]) => [r3(cx + (x - cx) * Math.cos(deg * D) - (y - cy) * Math.sin(deg * D)), r3(cy + (x - cx) * Math.sin(deg * D) + (y - cy) * Math.cos(deg * D))])

// ── 대칭 면 결(첫 레퍼런스): 거울·회전 대칭, 원에서 원 빼기, 합집합 ──
add('arch-star-window', '아치 창에 오목한 네 꼭지 별을 도려냄', { fills: [{ ...mod('arch', 8, 6, 40), minus: [mod('star4', 17, 15, 22)] }] })
add('crescent-pair', '초승달 둘이 거울처럼 마주 봄', { fills: [{ ...circ(19, 28, 15), minus: [circ(27, 28, 14)], mirror: 'x' }] })
add('crescent-dot', '마주 본 초승달 사이에 점 하나', { fills: [{ ...circ(19, 28, 15), minus: [circ(27, 28, 14)], mirror: 'x' }, { ...circ(28, 28, 6), ink: A }] })
add('clover-four', '원 넷의 합집합, 가운데는 메움', { fills: [{ ...circ(28, 14, 12), repeat: { n: 4 } }, circ(28, 28, 8)] })
add('clover-star-hole', '네 잎 덩어리 가운데를 별 모양으로 도려냄', { fills: [{ ...circ(28, 14, 12), repeat: { n: 4 }, minus: [mod('star4', 18, 18, 20)] }, circ(28, 28, 8)] })
add('ring-diamond', '고리 안에 오목한 네 꼭지 다이아', { fills: [{ ...circ(28, 28, 24), minus: [circ(28, 28, 19)] }, mod('star4', 15, 15, 26)] })
add('pinch-quad', '네 변이 오목하게 눌린 사각', { fills: [{ ...mod('square', 4, 4, 48), minus: [circ(28, -2, 16), circ(28, 58, 16), circ(-2, 28, 16), circ(58, 28, 16)] }] })
add('tulip-dot', '갈라진 어깨의 둥근 몸과 머리 점', { fills: [{ ...mod('arch', 12, 18, 32, { rot: 180 }), minus: [circ(28, 13, 12)] }, { ...circ(28, 8, 5.5), ink: A }] })
add('drop-hole', '물방울 덩어리에 동그란 구멍', { fills: [{ ...mod('drop', 8, 4, 40), minus: [circ(28, 32, 8)] }] })
add('leaf-wings', '잎 둘씩 거울로 펼친 날개', { fills: [mod('leaf', 4, 6, 24), { ...mod('leaf', 4, 30, 22), ink: P2 }], mirror: 'x' })
add('leaf-cross', '잎 넷이 네 방향으로 도는 꽃', { fills: [{ ...mod('leaf', 4, 4, 22), repeat: { n: 4 } }, { ...circ(28, 28, 5), ink: A }] })
add('bowtie-notch', '위아래로 쐐기를 파낸 둥근 사각', { fills: [{ ...rr(4, 12, 48, 32, 10), minus: [poly([[12, 6], [44, 6], [28, 26]]), poly([[12, 50], [44, 50], [28, 30]])] }] })
add('drop-bloom', '물방울 넷이 모여 핀 꽃', { fills: [{ ...mod('drop', 19, 2, 18), repeat: { n: 4 } }, { ...circ(28, 28, 9), ink: A }] })
add('leaf-lens', '잎 둘이 위아래로 거울, 가운데 점', { fills: [{ ...mod('leaf', 10, 4, 24, { rot: 45 }), mirror: 'y' }, { ...circ(28, 28, 5), ink: A }] })
add('hourglass-quarter', '잘린 원의 사분원 둘이 모서리로 맞닿음', { fills: [{ ...mod('quarter', 4, 4, 24), repeat: { n: 2, rot: 180 } }, { ...mod('quarter', 28, 4, 24, { rot: 90 }), repeat: { n: 2, rot: 180 }, ink: P2 }] })
add('seal-twelve', '열두 꼭지 도장에 구멍과 점', { fills: [{ ...poly(starPts(28, 28, 26, 19, 12)), minus: [circ(28, 28, 9)] }, { ...circ(28, 28, 4.5), ink: A }] })
add('square-moon', '네모에서 원을 빼 만든 둥근 홈', { fills: [{ ...mod('square', 4, 4, 48), minus: [circ(28, 28, 16)], holes: [] }, { ...circ(28, 28, 8), ink: A }] })
add('petal-fan', '잎 둘이 아래에서 위로 벌어진 부채', { fills: [{ ...mod('leaf', 6, 8, 22), mirror: 'x' }, { ...mod('arch', 20, 30, 16, { rot: 180 }), ink: P2 }] })

// ── 여러 색 모듈 결(둘째 레퍼런스) ──
add('quarter-mosaic', '사분원·원·삼각 모듈 넷을 맞닿게 붙임', { fills: [mod('quarter', 4, 4, 24, { rot: 90 }), { ...mod('leaf', 28, 4, 24), ink: P2 }, { ...mod('quarter', 4, 28, 24, { rot: 90 }), ink: A }, { ...mod('quarter', 28, 28, 24, { rot: 180 }), ink: INK }] })
add('pinwheel-tri', '삼각 넷이 바람개비로 돎', { fills: [{ ...mod('tri', 4, 4, 24), repeat: { n: 2, rot: 180 } }, { ...mod('tri', 28, 4, 24, { rot: 90 }), repeat: { n: 2, rot: 180 }, ink: P2 }] })
add('hex-frame', '육각 틀 안에 작은 육각과 점', { fills: [{ ...mod('hex', 4, 4, 48), minus: [mod('hex', 12, 12, 32)] }, { ...mod('hex', 17, 17, 22), ink: P2 }, { ...circ(28, 28, 4.5), ink: A }] })
add('circles-three', '원 셋이 투명하게 겹쳐 섞임', { fills: [{ ...circ(20, 21, 14), alpha: 0.85 }, { ...circ(36, 21, 14), ink: P2, alpha: 0.85 }, { ...circ(28, 35, 14), ink: A, alpha: 0.85 }] })
add('dots-four', '점 넷이 두 색으로 어긋남', { fills: [{ ...circ(17, 17, 11), repeat: { n: 2, rot: 180 } }, { ...circ(39, 17, 11), repeat: { n: 2, rot: 180 }, ink: P2 }] })
add('ribbon-fold', '띠가 두 번 접힌 Z 모양, 접힌 면은 다른 색', { fills: [rect(6, 6, 44, 12), { ...poly([[34, 18], [50, 18], [22, 38], [6, 38]]), ink: A }, { ...rect(6, 38, 44, 12), ink: P2 }] })
add('star-tile', '네모 타일 안의 네 꼭지 별과 점', { fills: [mod('square', 4, 4, 48), { ...mod('star4', 10, 10, 36), ink: P2 }, { ...circ(28, 28, 8), ink: INK }] })
add('split-disc', '원판이 둘로 갈려 서로 다른 색', { fills: [mod('semi', 4, 4, 48, { rot: 270 }), { ...mod('semi', 4, 4, 48, { rot: 90 }), ink: P2 }] })
add('arrow-facing', '삼각 둘이 마주 봄', { fills: [poly([[4, 6], [26, 28], [4, 50]]), { ...poly([[52, 6], [30, 28], [52, 50]]), ink: P2 }] })
add('quad-pie', '사분원 넷이 네 색으로 틈을 두고 모임', { fills: [mod('quarter', 4, 4, 22, { rot: 180 }), { ...mod('quarter', 30, 4, 22, { rot: 270 }), ink: P2 }, { ...mod('quarter', 30, 30, 22), ink: A }, { ...mod('quarter', 4, 30, 22, { rot: 90 }), ink: INK }] })
add('kite-burst-two', '연 날 여덟 개가 두 색으로 번갈아 뻗음', { fills: [{ ...poly([[28, 16], [25, 9], [28, 2], [31, 9]]), repeat: { n: 4, rot: 90 } }, { ...poly(rotPts([[28, 16], [25, 9], [28, 2], [31, 9]], 45)), repeat: { n: 4, rot: 90 }, ink: P2 }, { ...circ(28, 28, 7), ink: A }] })
add('corner-fold', '네모의 모서리가 접힌 듯 다른 색 삼각', { fills: [mod('square', 4, 4, 48), { ...mod('tri', 28, 4, 24, { rot: 90 }), ink: A }, { ...mod('tri', 4, 28, 24, { rot: 270 }), ink: P2 }] })
add('ring-trio-color', '고리를 세 토막으로 끊어 세 색으로', { fills: [sector(28, 28, 24, 12, -80, 20), { ...sector(28, 28, 24, 12, 40, 140), ink: P2 }, { ...sector(28, 28, 24, 12, 160, 260), ink: A }, { ...circ(28, 28, 6), ink: INK }] })
// ── 선 몇 개 ──
add('mono-s', '가늘게 시작해 굵게 끝나는 S 한 획', { strokes: [{ start: [42, 8], ops: [['C', 8, 4, 8, 26, 28, 28], ['C', 48, 30, 48, 52, 14, 48]], w: [5, 15], cap: 'round' }] })
add('mono-spiral', '굵은 데서 가는 데로 감기는 한 획', { strokes: [{ start: [6, 28], ops: [['A', 28, 28, 22, 180, 360], ['A', 36, 28, 14, 0, 180], ['A', 28, 28, 6, 180, 360]], w: [14, 5], cap: 'round' }] })
add('dot-tail', '점 하나와 꼬리 달린 곡선 하나', { fills: [{ ...circ(13, 43, 8), ink: A }], strokes: [{ start: [12, 12], ops: [['C', 34, 4, 54, 24, 46, 48]], w: [14, 5], cap: 'round' }] })

/** 위 필드는 한 줄씩, 요소는 한 줄에 하나 */
const fmt = (m) => {
  const { fills, strokes, ...head } = m
  const list = (k, a) => (a ? [`  "${k}": [\n${a.map((e) => '    ' + JSON.stringify(e)).join(',\n')}\n  ]`] : [])
  const parts = [...Object.entries(head).map(([k, v]) => `  "${k}": ${JSON.stringify(v)}`), ...list('fills', fills), ...list('strokes', strokes)]
  return `{\n${parts.join(',\n')}\n}\n`
}
rmSync('src/library/marks-v2', { recursive: true, force: true })
mkdirSync('src/library/marks-v2', { recursive: true })
let bad = 0
for (const m of S) {
  writeFileSync(`src/library/marks-v2/${m.id}.json`, fmt(m))
  const r = validateMarkV2(m)
  if (!r.ok) { bad++; console.log('x', m.id, r.errors.map((e) => e.message).join(' | ')) }
  else if (r.warnings.length) console.log('~', m.id, r.warnings.length, '경고')
}
console.log(`${S.length}개 쓰기, 오류 ${bad}개`)
