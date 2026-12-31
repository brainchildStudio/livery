// 글자·올린 SVG 심볼 점검(LOGO-CARD 4-5). 획 종류는 stroke.ts 의 validateMark
// 32px 두께는 화면에 그리지 않고 JS 로 칠해 거리 변환으로 잼(휴리스틱). 조각 크기는 path 끝점·제어점 상자로 어림함(변환 속성은 안 봄)
import { inkOf } from './glyph.ts'
import { type MarkSrc } from './mark.ts'
import { validateMark } from './stroke.ts'
import { validateMarkV2 } from './check-v2.ts'
import { svgParts } from './svg-clean.ts'

export const MIN_STEM_PX = 1.5
export const MIN_PIECE = 0.02
const NUM = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi

type Pt = [number, number]
/** 절대 좌표 M L Q C Z 로 된 윤곽선을 다각형 목록으로 */
function polygons(d: string): Pt[][] {
  const polys: Pt[][] = []
  let cur: Pt[] = [], p: Pt = [0, 0]
  for (const m of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const v = (m[2].match(NUM) ?? []).map(Number)
    if (m[1] === 'M') { if (cur.length > 2) polys.push(cur); p = [v[0], v[1]]; cur = [p] }
    else if (m[1] === 'L') { p = [v[0], v[1]]; cur.push(p) }
    else if (m[1] === 'Q') { for (let i = 1; i <= 6; i++) { const t = i / 6, u = 1 - t; cur.push([u * u * p[0] + 2 * u * t * v[0] + t * t * v[2], u * u * p[1] + 2 * u * t * v[1] + t * t * v[3]]) } p = [v[2], v[3]] }
    else if (m[1] === 'C') { for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; cur.push([u ** 3 * p[0] + 3 * u * u * t * v[0] + 3 * u * t * t * v[2] + t ** 3 * v[4], u ** 3 * p[1] + 3 * u * u * t * v[1] + 3 * u * t * t * v[3] + t ** 3 * v[5]]) } p = [v[4], v[5]] }
  }
  if (cur.length > 2) polys.push(cur)
  return polys
}

/** 윤곽선을 n x n 칸에 채우고(nonzero) 가장 가는 곳의 두께(칸 단위)를 어림해 돌려줌. 칠한 곳이 없으면 null */
export function thinnest(d: string, box: [number, number, number, number], side: number, n: number): number | null {
  const polys = polygons(d), k = n / side, ox = (box[0] + box[2]) / 2 - side / 2, oy = (box[1] + box[3]) / 2 - side / 2
  const inside = new Uint8Array(n * n)
  for (let y = 0; y < n; y++) {
    const py = (y + 0.5) / k + oy, xs: { x: number; w: number }[] = []
    for (const poly of polys) for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length]
      if ((a[1] <= py) !== (b[1] <= py)) xs.push({ x: a[0] + ((py - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), w: b[1] > a[1] ? 1 : -1 })
    }
    xs.sort((p, q) => p.x - q.x)
    let w = 0
    for (let i = 0; i < xs.length - 1; i++) {
      w += xs[i].w
      if (w !== 0) for (let x = Math.ceil((xs[i].x - ox) * k - 0.5); x < (xs[i + 1].x - ox) * k - 0.5; x++) if (x >= 0 && x < n) inside[y * n + x] = 1
    }
  }
  // 칠한 칸마다 가로·세로로 이어진 길이 중 짧은 쪽을 그 칸의 두께로 봄(비스듬한 획은 조금 크게 나와 경고가 덜 나는 쪽으로 틀림)
  const run = new Float32Array(n * n).fill(1e6)
  for (let y = 0; y < n; y++) for (let x = 0, a = 0; x <= n; x++) {
    if (x < n && inside[y * n + x]) continue
    for (let q = a; q < x; q++) run[y * n + q] = Math.min(run[y * n + q], x - a)
    a = x + 1
  }
  for (let x = 0; x < n; x++) for (let y = 0, a = 0; y <= n; y++) {
    if (y < n && inside[y * n + x]) continue
    for (let q = a; q < y; q++) run[q * n + x] = Math.min(run[q * n + x], y - a)
    a = y + 1
  }
  const th: number[] = []
  for (let i = 0; i < n * n; i++) if (inside[i]) th.push(run[i])
  if (!th.length) return null
  th.sort((p, q) => p - q)
  return th[Math.floor(th.length * 0.1)]
}

/** path d 의 끝점·제어점 상자(상대 좌표 포함, 변환 속성·호의 둥근 부분은 안 봄) */
function boxOfPathD(d: string): [number, number, number, number] | null {
  let x = 0, y = 0, sx = 0, sy = 0
  const pts: Pt[] = []
  for (const m of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const c = m[1], rel = c === c.toLowerCase(), v = (m[2].match(NUM) ?? []).map(Number), C = c.toUpperCase()
    const add = (px: number, py: number) => pts.push([px, py])
    if (C === 'Z') { x = sx; y = sy; continue }
    const step = C === 'H' || C === 'V' ? 1 : C === 'M' || C === 'L' || C === 'T' ? 2 : C === 'S' || C === 'Q' ? 4 : C === 'C' ? 6 : 7
    for (let i = 0; i + step <= v.length; i += step) {
      const o = rel ? [x, y] : [0, 0]
      if (C === 'H') { x = v[i] + (rel ? x : 0) }
      else if (C === 'V') { y = v[i] + (rel ? y : 0) }
      else {
        for (let j = 0; j + 1 < step - (C === 'A' ? 3 : 0) + (C === 'A' ? 0 : 0); j += 2) if (C !== 'A') add(v[i + j] + o[0], v[i + j + 1] + o[1])
        const ex = v[i + step - 2] + o[0], ey = v[i + step - 1] + o[1]
        x = ex; y = ey
        if (C === 'M') { sx = x; sy = y }
      }
      add(x, y)
    }
  }
  if (!pts.length) return null
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

/** 올린 SVG 의 작은 조각 수(상자가 전체 그림 상자의 2% 미만) */
export function tinyPieces(svg: string): number {
  const { vb, inner } = svgParts(svg), total = vb[2] * vb[3]
  let n = 0
  for (const m of inner.matchAll(/<(path|rect|circle|ellipse|polygon|polyline)\b([^>]*)\/>/g)) {
    const a: Record<string, string> = {}
    for (const q of m[2].matchAll(/([\w-]+)="([^"]*)"/g)) a[q[1]] = q[2]
    let w = 0, h = 0
    if (m[1] === 'rect') { w = +a.width || 0; h = +a.height || 0 }
    else if (m[1] === 'circle') w = h = 2 * (+a.r || 0)
    else if (m[1] === 'ellipse') { w = 2 * (+a.rx || 0); h = 2 * (+a.ry || 0) }
    else {
      const b = m[1] === 'path' ? boxOfPathD(a.d ?? '') : (() => { const v = (a.points ?? '').match(NUM)?.map(Number) ?? [], xs = v.filter((_, i) => i % 2 === 0), ys = v.filter((_, i) => i % 2 === 1); return xs.length ? ([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as [number, number, number, number]) : null })()
      if (b) { w = b[2] - b[0]; h = b[3] - b[1] }
    }
    if (w > 0 && h > 0 && w * h < MIN_PIECE * total) n++
  }
  return n
}

export interface MarkReport { errors: string[]; warnings: string[]; notes: string[] }

/** 종류별 점검. 글자 종류는 글꼴이 먼저 들어가 있어야 함 */
export function markReport(m: MarkSrc): MarkReport {
  const r: MarkReport = { errors: [], warnings: [], notes: [] }
  if (m.kind === 'strokes') {
    const v = validateMark(m.strokes)
    r.errors = v.errors.map((e) => e.message); r.warnings = v.warnings.map((w) => w.message)
    return r
  }
  if (m.kind === 'shapes') {
    const v = validateMarkV2(m)
    r.errors = v.errors.map((e) => e.message); r.warnings = v.warnings.map((w) => w.message)
    return r
  }
  if (m.kind === 'svg') {
    const n = tinyPieces(m.svg)
    if (n) r.warnings.push(`조각 ${n}개가 16px 에서 사라질 수 있음`)
    return r
  }
  if (m.kind !== 'monogram') r.notes.push('파비콘은 첫 글자 모노그램으로 바뀜')
  const ink = inkOf(m)
  if (!ink.paths.some((p) => !p.d.includes('A'))) r.errors.push('심볼에 그릴 수 있는 글자가 없음') // 고리만 남은 엠블럼 포함
  const side = Math.max(ink.box[2] - ink.box[0], ink.box[3] - ink.box[1]) + 8
  let min: number | null = null
  for (const p of ink.paths) {
    if (p.d.includes('A')) continue // 고리는 글자 굵기 점검에서 뺌
    const t = thinnest(p.d, ink.box, side, 128) // 128 칸 = 32px 의 4배
    if (t !== null) min = min === null ? t : Math.min(min, t)
  }
  if (min !== null && min / 4 < MIN_STEM_PX) r.warnings.push(`32px 에서 가장 가는 곳이 ${(min / 4).toFixed(1)}px (1.5px 미만)`)
  return r
}
