// 심볼 획 JSON(plan 7절): 56 격자, 선 굵기 6, 직각 끝. 어제 pen 문법(L·A·lit)을 TS 로 옮김
export type Pt = [number, number]
export type LineOp = ['L', number, number]
export type ArcOp = ['A', number, number, number, number, number] // 중심 x, y, 반지름, 시작각, 끝각(도, y 아래쪽 기준)
export type Op = LineOp | ArcOp
export interface Stroke {
  start: Pt
  ops: Op[]
  lit?: [number, number, number, number] // 이 두 점 사이에서 몸체 색이 강조색으로 바뀜
}
export interface Mark {
  id: string
  reason: string
  strokes: Stroke[]
}

export const GRID = 56
export const SW = 6
const D = Math.PI / 180
const f3 = (n: number) => +n.toFixed(3)

/** 획 하나를 점 목록으로(원호는 4도 간격) */
export function strokePoints(s: Stroke): Pt[] {
  const pts: Pt[] = [[...s.start]]
  for (const op of s.ops) {
    if (op[0] === 'L') pts.push([op[1], op[2]])
    else {
      const [, cx, cy, r, a0, a1] = op
      const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 4))
      for (let i = 1; i <= n; i++) {
        const a = (a0 + ((a1 - a0) * i) / n) * D
        pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
      }
    }
  }
  return pts
}

/** SVG path d. 원호 끝점은 각도로 계산하고 연결선은 시작점과 이어 붙임 */
export function strokePath(s: Stroke): string {
  let d = `M${s.start[0]} ${s.start[1]}`
  for (const op of s.ops) {
    if (op[0] === 'L') d += `L${op[1]} ${op[2]}`
    else {
      const [, cx, cy, r, a0, a1] = op
      const e = a1 * D
      d += `A${r} ${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${a1 > a0 ? 1 : 0} ${f3(cx + r * Math.cos(e))} ${f3(cy + r * Math.sin(e))}`
    }
  }
  return d
}

/** 중심선 경계 상자 [x0, y0, x1, y1] */
export function markBox(strokes: Stroke[]): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const s of strokes) for (const [x, y] of strokePoints(s)) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y)
  }
  return [x0, y0, x1, y1]
}

export interface Issue { code: 'count' | 'range' | 'shape' | 'cross' | 'squish' | 'touch'; message: string }
export interface Report { ok: boolean; errors: Issue[]; warnings: Issue[] }

type Seg = [Pt, Pt]
const orient = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
function segCross([a, b]: Seg, [c, d]: Seg): boolean {
  const o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b)
  return o1 * o2 < -1e-9 && o3 * o4 < -1e-9
}
const segs = (pts: Pt[]): Seg[] => pts.slice(1).map((p, i) => [pts[i], p] as Seg)

/** 점을 약 1 간격으로 촘촘히 뽑고 시작부터의 호 길이를 함께 돌려줌 */
function dense(pts: Pt[]): { p: Pt; s: number }[] {
  const out: { p: Pt; s: number }[] = []
  let s = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(len))
    for (let k = 0; k < n; k++) out.push({ p: [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], s: s + (len * k) / n })
    s += len
  }
  out.push({ p: pts[pts.length - 1], s })
  return out
}

/** 32px 에서 획 사이가 2px 미만(격자 3.5 미만)으로 좁아 뭉개지는 곳이 있는지 */
export const SQUISH_GAP = 3.5
const SAME_PATH_SKIP = 20 // 같은 획에서 이 호 길이 안쪽은 모서리 근처라 봄

export function validateMark(strokes: Stroke[]): Report {
  const errors: Issue[] = [], warnings: Issue[] = []
  if (strokes.length < 1 || strokes.length > 4) errors.push({ code: 'count', message: `획은 1~4개여야 함 (지금 ${strokes.length}개)` })
  const E = 1e-6
  const lists = strokes.map(strokePoints)
  strokes.forEach((s, i) => {
    if (!s.ops.length) errors.push({ code: 'shape', message: `획 ${i + 1}: 이어 그릴 선이 없음` })
    for (const op of s.ops) if (op[0] === 'A' && !(op[3] > 0)) errors.push({ code: 'shape', message: `획 ${i + 1}: 반지름이 0 이하` })
  })
  strokes.forEach((s, i) => {
    let cur: Pt = s.start
    for (const op of s.ops) {
      if (op[0] === 'L') cur = [op[1], op[2]]
      else {
        const [, cx, cy, r, a0, a1] = op
        if (Math.hypot(cur[0] - (cx + r * Math.cos(a0 * D)), cur[1] - (cy + r * Math.sin(a0 * D))) > 0.05)
          errors.push({ code: 'shape', message: `획 ${i + 1}: 원호 시작이 앞 점과 이어지지 않음` })
        cur = [cx + r * Math.cos(a1 * D), cy + r * Math.sin(a1 * D)]
      }
    }
  })
  lists.forEach((pts, i) => {
    if (pts.some(([x, y]) => x < -E || y < -E || x > GRID + E || y > GRID + E || !Number.isFinite(x + y)))
      errors.push({ code: 'range', message: `획 ${i + 1}: 격자 0~${GRID} 밖으로 나감` })
  })
  // 자기 교차(같은 획 안, 이웃하지 않은 선분끼리). 다른 획과 겹치는 곳은 경고
  lists.forEach((pts, i) => {
    const S = segs(pts)
    for (let a = 0; a < S.length; a++) for (let b = a + 2; b < S.length; b++)
      if (segCross(S[a], S[b])) { errors.push({ code: 'cross', message: `획 ${i + 1}: 스스로 교차함` }); return }
  })
  for (let i = 0; i < lists.length; i++) for (let j = i + 1; j < lists.length; j++) {
    const A = segs(lists[i]), B = segs(lists[j])
    if (A.some((a) => B.some((b) => segCross(a, b)))) warnings.push({ code: 'touch', message: `획 ${i + 1}과 ${j + 1}이 교차함` })
  }
  // 뭉개짐: 끝과 끝 사이 거리(중심선) - 선 굵기 = 틈
  const D2 = lists.map(dense)
  // 두 획이 끝점에서 이어지는 곳(이음매) 근처는 뭉개짐 검사에서 뺌
  const ends = lists.map((l) => [l[0], l[l.length - 1]])
  const joints = lists.map((_, i) => lists.map((_, j) => ends[i].filter((p) => ends[j].some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.5))))
  let squish = false
  for (let i = 0; i < D2.length && !squish; i++) for (let j = i; j < D2.length && !squish; j++)
    for (const u of D2[i]) { if (squish) break
      for (const v of D2[j]) {
        if (i === j && Math.abs(u.s - v.s) < SAME_PATH_SKIP) continue
        if (i !== j && joints[i][j].some((q) => Math.hypot(u.p[0] - q[0], u.p[1] - q[1]) < SAME_PATH_SKIP && Math.hypot(v.p[0] - q[0], v.p[1] - q[1]) < SAME_PATH_SKIP)) continue
        const gap = Math.hypot(u.p[0] - v.p[0], u.p[1] - v.p[1]) - SW
        if (gap > 0.3 && gap < SQUISH_GAP) { squish = true; errors.push({ code: 'squish', message: `32px 에서 뭉개질 수 있음 (획 사이 틈 ${gap.toFixed(1)} < ${SQUISH_GAP})` }); break }
      } }
  return { ok: errors.length === 0, errors, warnings }
}

/** 외부에서 받은 JSON 의 모양만 확인(타입 가드) */
export function parseMark(raw: unknown): Mark | null {
  const m = raw as Mark
  if (!m || typeof m.id !== 'string' || !Array.isArray(m.strokes)) return null
  const ok = m.strokes.every((s) => Array.isArray(s.start) && s.start.length === 2 && Array.isArray(s.ops) &&
    s.ops.every((o) => (o[0] === 'L' && o.length === 3) || (o[0] === 'A' && o.length === 6)))
  return ok ? { id: m.id, reason: String(m.reason ?? ''), strokes: m.strokes } : null
}

export interface SvgOpts {
  color: string
  accent?: string
  ink?: string // v2 면 마크의 ink 역할 색(없으면 color)
  tone?: string // v2 면 마크의 accent 역할 색(없으면 accent)
  width?: number
  cap?: 'butt' | 'round'
  join?: 'miter' | 'round'
  pad?: number
  size?: number // 지정하면 width·height 속성을 붙임
  bg?: string // 지정하면 둥근 사각 판을 깔고 가운데에 놓음
  bgRadius?: number
  gid?: string
  fit?: number // bg 판 안에서 심볼 한 변이 차지하는 비율
}

/** 평면 심볼 SVG. viewBox 는 정사각형, 중심선 상자의 가운데에 맞춤 */
export function symbolSVG(strokes: Stroke[], o: SvgOpts): string {
  const w = o.width ?? SW, cap = o.cap ?? 'butt', join = o.join ?? 'miter', gid = o.gid ?? 'lit'
  const [x0, y0, x1, y1] = markBox(strokes)
  const side = Math.max(x1 - x0, y1 - y0) + w + 2 * (o.pad ?? 4)
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  let vb: [number, number, number], bgEl = ''
  let body: string
  const defs: string[] = [], paths: string[] = []
  strokes.forEach((s, i) => {
    let stroke = o.color
    if (s.lit && o.accent) {
      const id = `${gid}${i}`
      const [a, b, c, d] = s.lit
      defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${a}" y1="${b}" x2="${c}" y2="${d}"><stop offset="0" stop-color="${o.color}"/><stop offset="1" stop-color="${o.accent}"/></linearGradient>`)
      stroke = `url(#${id})`
    }
    paths.push(`<path d="${strokePath(s)}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="${join}"/>`)
  })
  if (o.bg) {
    const fit = o.fit ?? 0.62, S = side / fit
    vb = [cx - S / 2, cy - S / 2, S]
    bgEl = `<rect x="${f3(vb[0])}" y="${f3(vb[1])}" width="${f3(S)}" height="${f3(S)}" rx="${f3(S * (o.bgRadius ?? 0))}" fill="${o.bg}"/>`
  } else vb = [cx - side / 2, cy - side / 2, side]
  body = `${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${bgEl}${paths.join('')}`
  const dim = o.size ? ` width="${o.size}" height="${o.size}"` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f3(vb[0])} ${f3(vb[1])} ${f3(vb[2])} ${f3(vb[2])}"${dim}>${body}</svg>`
}

export interface Chain { pts: Pt[]; strokes: number[]; lit?: Stroke['lit'] } // strokes: 이어 붙인 획 번호
const JOIN_EPS = 0.5
const JOIN_COS = 0.5 // 이어지는 방향이 이 값(cos) 넘게 곧아야 한 몸으로 합침

/**
 * 끝점이 맞닿고 방향이 이어지는 획들을 한 줄 점 목록으로 합침(3D 이음매 홈 방지).
 * 합친 줄의 강조(lit)는 첫 lit 획 것만 씀
 */
export function chainStrokes(strokes: Stroke[]): Chain[] {
  const chains: Chain[] = strokes.map((s, i) => ({ pts: strokePoints(s), strokes: [i], lit: s.lit }))
  const dir = (a: Pt, b: Pt): Pt => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }
  const near = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]) < JOIN_EPS
  const rev = (c: Chain, r: boolean): Pt[] => (r ? [...c.pts].reverse() : c.pts)
  for (let again = true; again;) {
    again = false
    outer: for (let i = 0; i < chains.length; i++) for (let j = i + 1; j < chains.length; j++) for (const [ra, rb] of [[false, false], [true, false], [false, true], [true, true]]) {
      const A = rev(chains[i], ra), B = rev(chains[j], rb) // A 의 끝에 B 의 처음을 붙임
      if (A.length < 2 || B.length < 2 || !near(A[A.length - 1], B[0])) continue
      const da = dir(A[A.length - 2], A[A.length - 1]), db = dir(B[0], B[1])
      if (da[0] * db[0] + da[1] * db[1] < JOIN_COS) continue
      chains[i] = { pts: [...A, ...B.slice(1)], strokes: [...chains[i].strokes, ...chains[j].strokes], lit: chains[i].lit ?? chains[j].lit }
      chains.splice(j, 1); again = true; break outer
    }
  }
  return chains
}
