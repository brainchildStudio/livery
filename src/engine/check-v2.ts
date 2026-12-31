// 획 JSON v2 검사: 격자 밖·자기 교차·32px 뭉개짐·16px 구멍 막힘(면은 불리언·합침까지 끝난 최종 모양으로 봄)
import polygonClipping from 'polygon-clipping'
import { GRID, type Pt } from './stroke.ts'
import { resolveMark, type Resolved } from './resolve-v2.ts'
import { expandMark, flattenSub, outlineOf, W_MAX, W_MIN, widthOf, type MarkV2, type Role, type Sub } from './stroke-v2.ts'

const D = Math.PI / 180
const polyLen = (p: Pt[]) => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0)

// ── 검사 ──
export interface IssueV2 { code: 'count' | 'range' | 'shape' | 'cross' | 'squish' | 'touch' | 'hole'; message: string }
export interface ReportV2 { ok: boolean; errors: IssueV2[]; warnings: IssueV2[] }
export const SQUISH_GAP_V2 = 3.5 // 32px 에서 2px
export const MAX_AUTHORED = 24
export const MAX_EXPANDED = 64
const SKIP = 20
const CONTACT = 0.8 // 이 틈 이하는 맞닿은 것으로 봄(점을 1 간격으로 뽑으므로 그 정도 오차)
const SPAN = 3 // 맞닿았다고 보는 최소 길이(56 격자)

type Seg = [Pt, Pt]
const orient = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
const segCross = ([a, b]: Seg, [c, d]: Seg) => {
  const o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b)
  return o1 * o2 < -1e-9 && o3 * o4 < -1e-9
}
const segsOf = (pts: Pt[], closed: boolean): Seg[] => {
  const s = pts.slice(1).map((p, i) => [pts[i], p] as Seg)
  if (closed && pts.length > 2) s.push([pts[pts.length - 1], pts[0]])
  return s
}
const selfCross = (pts: Pt[], closed: boolean) => {
  const S = segsOf(pts, closed)
  for (let a = 0; a < S.length; a++) for (let b = a + 2; b < S.length; b++) {
    if (closed && a === 0 && b === S.length - 1) continue
    if (segCross(S[a], S[b])) return true
  }
  return false
}

interface Item { el: number; kind: 'fill' | 'stroke'; closed: boolean; pts: Pt[]; d: { p: Pt; s: number; r: number }[]; total: number; box: [number, number, number, number] }

function densify(pts: Pt[], closed: boolean, rAt: (s: number, total: number) => number): Item['d'] {
  const path = closed ? [...pts, pts[0]] : pts
  const total = polyLen(path)
  const out: Item['d'] = []
  let s = 0
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(len))
    for (let k = 0; k < n; k++) { const ss = s + (len * k) / n; out.push({ p: [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], s: ss, r: rAt(ss, total) }) }
    s += len
  }
  if (!closed) out.push({ p: path[path.length - 1], s, r: rAt(s, total) })
  return out
}

const segDist = ([px, py]: Pt, [ax, ay]: Pt, [bx, by]: Pt) => {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}
/** accent 모양과 secondary 모양이 겹치거나 맞닿는지. 두 색이 같으면 한 덩어리로 보임 */
export function accentMeetsSecondary(m: MarkV2): boolean {
  const { regions, strokes } = resolveMark(m)
  const of = (role: Role): Pt[][][] => [...regions.filter((r) => r.ink === role).map((r) => r.rings), ...strokes.filter((s) => s.ink === role).map((s) => [outlineOf(s)])]
  // a 의 꼭짓점 가운데 b 의 테두리에 붙은 것. 모서리 한 점만 닿은 것은 따로 보이므로 붙은 점들이 SPAN 넘게 퍼져야 맞닿음
  const stuck = (a: Pt[][], b: Pt[][]) => a.flatMap((g) => g.filter((p) => b.some((h) => h.some((q, i) => segDist(p, q, h[(i + 1) % h.length]) <= CONTACT))))
  const along = (pts: Pt[]) => pts.some((p) => Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) > SPAN)
  return of('accent').some((a) => of('secondary').some((b) => along([...stuck(a, b), ...stuck(b, a)]) || polygonClipping.intersection(a, b).length > 0))
}

export function validateMarkV2(m: MarkV2): ReportV2 {
  const errors: IssueV2[] = [], warnings: IssueV2[] = []
  const E = 1e-6
  const authored = (m.fills?.length ?? 0) + (m.strokes?.length ?? 0)
  if (authored < 1 || authored > MAX_AUTHORED) errors.push({ code: 'count', message: `요소는 1~${MAX_AUTHORED}개여야 함 (지금 ${authored}개)` })
  const { fills, strokes } = expandMark(m)
  if (fills.length + strokes.length > MAX_EXPANDED) errors.push({ code: 'count', message: `펼친 요소가 ${MAX_EXPANDED}개를 넘음` })
  const items: Item[] = []
  const rangeBad = (pts: Pt[]) => pts.some(([x, y]) => x < -E || y < -E || x > GRID + E || y > GRID + E || !Number.isFinite(x + y))
  const arcOk = (s: Sub, label: string) => {
    let cur: Pt = s.start
    for (const op of s.ops) {
      if (op[0] === 'L') cur = [op[1], op[2]]
      else if (op[0] === 'C') cur = [op[5], op[6]]
      else {
        const [, cx, cy, r, a0, a1] = op
        if (!(r > 0)) errors.push({ code: 'shape', message: `${label}: 반지름이 0 이하` })
        if (Math.hypot(cur[0] - (cx + r * Math.cos(a0 * D)), cur[1] - (cy + r * Math.sin(a0 * D))) > 0.05) errors.push({ code: 'shape', message: `${label}: 원호 시작이 앞 점과 이어지지 않음` })
        cur = [cx + r * Math.cos(a1 * D), cy + r * Math.sin(a1 * D)]
      }
    }
  }
  fills.forEach((f, i) => { for (const s of [f.sub, ...f.plus, ...f.and, ...f.minus]) arcOk(s, `면 ${i + 1}`) })
  let res: Resolved
  try { res = resolveMark(m) } catch (e) { return { ok: false, errors: [...errors, { code: 'shape', message: `면 계산 실패: ${(e as Error).message}` }], warnings } }
  res.regions.forEach((r, i) => {
    const label = `면 ${i + 1}`
    r.rings.forEach((p, k) => {
      const nm = k ? `${label} 구멍 ${k}` : label
      if (p.length < 3) { errors.push({ code: 'shape', message: `${nm}: 점이 3개 미만` }); return }
      if (rangeBad(p)) errors.push({ code: 'range', message: `${nm}: 격자 0~${GRID} 밖으로 나감` })
      if (selfCross(p, true)) errors.push({ code: 'cross', message: `${nm}: 스스로 교차함` })
      if (k) {
        const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), mn = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
        if (mn < SQUISH_GAP_V2) warnings.push({ code: 'hole', message: `${nm}: 16px 에서 막힐 수 있음 (폭 ${mn.toFixed(1)} < ${SQUISH_GAP_V2})` })
      }
      items.push({ el: i, kind: 'fill', closed: true, pts: p, d: densify(p, true, () => 0), total: polyLen([...p, p[0]]), box: [0, 0, 0, 0] })
    })
  })
  strokes.forEach((s, i) => {
    const label = `획 ${i + 1}`
    const [w0, w1] = widthOf(s)
    for (const w of [w0, w1]) if (!(w >= W_MIN && w <= W_MAX)) { errors.push({ code: 'shape', message: `${label}: 굵기는 ${W_MIN}~${W_MAX} (지금 ${w})` }); break }
    if (!s.ops.length) { errors.push({ code: 'shape', message: `${label}: 이어 그릴 선이 없음` }); return }
    arcOk(s, label)
    const p = flattenSub(s)
    if (rangeBad(p)) errors.push({ code: 'range', message: `${label}: 격자 0~${GRID} 밖으로 나감` })
    if (selfCross(p, false)) { errors.push({ code: 'cross', message: `${label}: 스스로 교차함` }); return }
    items.push({ el: res.regions.length + i, kind: 'stroke', closed: false, pts: p, d: densify(p, false, (ss, t) => (w0 + ((w1 - w0) * ss) / (t || 1)) / 2), total: polyLen(p), box: [0, 0, 0, 0] })
  })
  for (const it of items) {
    const rm = Math.max(...it.d.map((q) => q.r)) + SQUISH_GAP_V2
    it.box = [Math.min(...it.pts.map((q) => q[0])) - rm, Math.min(...it.pts.map((q) => q[1])) - rm, Math.max(...it.pts.map((q) => q[0])) + rm, Math.max(...it.pts.map((q) => q[1])) + rm]
  }
  // 다른 요소끼리 선분이 교차하면 경고(겹침)
  const seen = new Set<string>()
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j]
    if (a.el === b.el || a.box[2] < b.box[0] || b.box[2] < a.box[0] || a.box[3] < b.box[1] || b.box[3] < a.box[1]) continue
    const key = `${a.el}-${b.el}`
    if (seen.has(key)) continue
    const A = segsOf(a.pts, a.closed), B = segsOf(b.pts, b.closed)
    if (A.some((x) => B.some((y) => segCross(x, y)))) { seen.add(key); warnings.push({ code: 'touch', message: `요소 ${a.el + 1}과 ${b.el + 1}이 겹침` }) }
  }
  // 뭉개짐: 두 점 사이 거리 - 두 반 굵기(면 윤곽은 0) = 틈. 맞닿은 곳(틈 0.8 이하) 근처는 뺌
  let bad = false
  for (let i = 0; i < items.length && !bad; i++) for (let j = i; j < items.length && !bad; j++) {
    const a = items[i], b = items[j]
    if (i !== j && (a.box[2] < b.box[0] || b.box[2] < a.box[0] || a.box[3] < b.box[1] || b.box[3] < a.box[1])) continue
    const cand: [Pt, Pt, number][] = [], contact: [Pt, Pt][] = []
    for (let u = 0; u < a.d.length; u++) for (let v = i === j ? u + 1 : 0; v < b.d.length; v++) {
      const U = a.d[u], V = b.d[v]
      if (i === j) {
        const ds = Math.abs(U.s - V.s), sep = a.closed ? Math.min(ds, a.total - ds) : ds
        if (sep < SKIP) continue
      } else if (a.el === b.el) { /* 같은 면의 바깥과 구멍: 벽 두께를 그대로 봄 */ }
      const gap = Math.hypot(U.p[0] - V.p[0], U.p[1] - V.p[1]) - U.r - V.r
      if (gap > CONTACT && gap < SQUISH_GAP_V2) cand.push([U.p, V.p, gap])
      else if (gap <= CONTACT && i !== j && contact.length < 600) contact.push([U.p, V.p])
    }
    const hit = (cand.length < 4 || (i !== j && contact.length) ? undefined : cand.find(([p, q]) => !contact.some(([c, d]) => Math.hypot(p[0] - c[0], p[1] - c[1]) < SKIP && Math.hypot(q[0] - d[0], q[1] - d[1]) < SKIP)))
    if (hit) {
      bad = true
      errors.push({ code: 'squish', message: `32px 에서 뭉개질 수 있음 (요소 ${a.el + 1}·${b.el + 1} 사이 틈 ${hit[2].toFixed(1)} < ${SQUISH_GAP_V2}, 위치 ${hit[0].map((n) => n.toFixed(0)).join(',')})` })
    }
  }
  return { ok: errors.length === 0, errors, warnings }
}
