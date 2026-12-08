// 획 JSON v2(docs/design/STROKE-V2.md). 채운 면(fills) 중심, 선(strokes)은 굵기·끝 모양을 고를 수 있음.
// v1(stroke.ts)은 그대로 두고, 여기는 새 형식의 타입·펼치기·검사·SVG 만 맡음. 56 격자, y 아래쪽
import { GRID, type ArcOp, type LineOp, type Pt } from './stroke.ts'

export type CurveOp = ['C', number, number, number, number, number, number] // 제어점 1, 제어점 2, 끝점
export type OpV2 = LineOp | ArcOp | CurveOp
export interface Sub { start: Pt; ops: OpV2[] }
/** 기본 모듈 도형(셀 [x, y, s, s] 안에 놓임, rot 도만큼 셀 가운데 기준 회전) */
export type Module = 'circle' | 'square' | 'quarter' | 'semi' | 'tri' | 'hex' | 'leaf' | 'diamond' | 'star4' | 'arch' | 'drop'
export const MODULES: Module[] = ['circle', 'square', 'quarter', 'semi', 'tri', 'hex', 'leaf', 'diamond', 'star4', 'arch', 'drop']
export interface ModDef { mod: Module; at: Pt; s: number; rot?: number }
export type SubIn = Sub | ModDef
export const isMod = (x: SubIn): x is ModDef => (x as ModDef).mod !== undefined
/** 복제: n 개. 회전(rot 도, 기본 360/n)은 (cx, cy) 기준(기본 격자 가운데), dx·dy 는 복제마다 더하는 이동 */
export interface Repeat { n: number; cx?: number; cy?: number; rot?: number; dx?: number; dy?: number }
/** 거울: x 는 좌우, y 는 상하, xy 는 둘 다(네 개). 축은 격자 가운데(28) */
export type MirrorAxis = 'x' | 'y' | 'xy'
/** 색 역할. hex 를 직접 쓰지 않고 브랜드 팔레트에서 채움 */
export type Role = 'primary' | 'secondary' | 'accent' | 'ink'
export type Ink = Role
export const ROLES: Role[] = ['primary', 'secondary', 'accent', 'ink']
interface Common { ink?: Role; alpha?: number; repeat?: Repeat; mirror?: MirrorAxis }
/** 닫힌 면. holes·minus 는 빼기, plus 는 더하기, and 는 겹친 곳만(이 순서로 계산). 같은 색 역할의 면은 하나로 합쳐짐 */
export type FillV2 = Common & SubIn & { holes?: SubIn[]; plus?: SubIn[]; and?: SubIn[]; minus?: SubIn[] }
export interface StrokeV2 extends Sub, Common { w?: number | [number, number]; cap?: 'butt' | 'round' | 'square' }
export interface MarkV2 { version: 2; id: string; reason: string; fills?: FillV2[]; strokes?: StrokeV2[]; repeat?: Repeat; mirror?: MirrorAxis }

export const W_MIN = 4
export const W_MAX = 20
export const DEFAULT_W = 6
const D = Math.PI / 180
const f3 = (n: number) => +n.toFixed(3)
const C0 = GRID / 2

export const isMarkV2 = (m: unknown): m is MarkV2 => !!m && typeof m === 'object' && ((m as MarkV2).version === 2)

const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const okOp = (o: unknown) => Array.isArray(o) && o.slice(1).every(isNum) && ((o[0] === 'L' && o.length === 3) || (o[0] === 'A' && o.length === 6) || (o[0] === 'C' && o.length === 7))
const okSub = (s: SubIn) => !!s && (isMod(s)
  ? MODULES.includes(s.mod) && Array.isArray(s.at) && s.at.length === 2 && s.at.every(isNum) && isNum(s.s) && (s.rot === undefined || isNum(s.rot))
  : Array.isArray(s.start) && s.start.length === 2 && s.start.every(isNum) && Array.isArray(s.ops) && s.ops.every(okOp))
const okRep = (r?: Repeat) => r === undefined || (isNum(r.n) && Number.isInteger(r.n) && r.n >= 1 && r.n <= 24)
const okCommon = (c: Common) => (c.ink === undefined || ROLES.includes(c.ink)) && (c.alpha === undefined || (isNum(c.alpha) && c.alpha > 0 && c.alpha <= 1)) && okRep(c.repeat) && (c.mirror === undefined || ['x', 'y', 'xy'].includes(c.mirror))

/** 외부에서 받은 JSON 의 모양만 확인(타입 가드) */
export function parseMarkV2(raw: unknown): MarkV2 | null {
  const m = raw as MarkV2
  if (!isMarkV2(m) || typeof m.id !== 'string') return null
  const fills = m.fills ?? [], strokes = m.strokes ?? []
  if (!Array.isArray(fills) || !Array.isArray(strokes)) return null
  const lists = (f: FillV2) => [f.holes, f.plus, f.and, f.minus].every((l) => l === undefined || (Array.isArray(l) && l.every(okSub)))
  const ok = fills.every((f) => okSub(f) && okCommon(f) && lists(f)) &&
    strokes.every((s) => okSub(s) && okCommon(s) && (s.cap === undefined || ['butt', 'round', 'square'].includes(s.cap)) && (s.w === undefined || isNum(s.w) || (Array.isArray(s.w) && s.w.length === 2 && s.w.every(isNum)))) && okRep(m.repeat) && (m.mirror === undefined || ['x', 'y', 'xy'].includes(m.mirror))
  return ok ? { version: 2, id: m.id, reason: String(m.reason ?? ''), fills, strokes, repeat: m.repeat, mirror: m.mirror } : null
}

// ── 모듈 도형 ──
const pt = (cx: number, cy: number, r: number, a: number): Pt => [f3(cx + r * Math.cos(a * D)), f3(cy + r * Math.sin(a * D))]
const poly = (p: Pt[]): Sub => ({ start: p[0], ops: p.slice(1).map((q): OpV2 => ['L', q[0], q[1]]) })
function baseModule(mod: Module, x: number, y: number, s: number): Sub {
  const h = s / 2, cx = x + h, cy = y + h
  switch (mod) {
    case 'circle': return { start: pt(cx, cy, h, 0), ops: [['A', cx, cy, h, 0, 180], ['A', cx, cy, h, 180, 360]] }
    case 'square': return poly([[x, y], [x + s, y], [x + s, y + s], [x, y + s]])
    case 'quarter': return { start: [x, y], ops: [['L', x + s, y], ['A', x, y, s, 0, 90]] } // 직각 모서리가 왼쪽 위
    case 'semi': return { start: [x, cy], ops: [['A', cx, cy, h, 180, 360], ['L', x, cy]] } // 위쪽 반원(셀 위 절반)
    case 'tri': return poly([[x, y], [x + s, y], [x, y + s]])
    case 'hex': return poly([0, 1, 2, 3, 4, 5].map((k) => pt(cx, cy, h, -90 + 60 * k)))
    case 'leaf': return { start: [x + s, y], ops: [['A', x, y, s, 0, 90], ['A', x + s, y + s, s, 180, 270]] }
    case 'diamond': return poly([[cx, y], [x + s, cy], [cx, y + s], [x, cy]])
    case 'star4': return { start: [cx, y], ops: [['A', x + s, y, h, 180, 90], ['A', x + s, y + s, h, 270, 180], ['A', x, y + s, h, 0, -90], ['A', x, y, h, 90, 0]] }
    case 'arch': return { start: [x, y + h], ops: [['A', cx, y + h, h, 180, 360], ['L', x + s, y + s], ['L', x, y + s]] }
    case 'drop': {
      const r = 0.35 * s, c = y + 0.65 * s, phi = Math.acos(r / (0.65 * s)) / D
      return { start: [cx, y], ops: [['L', ...pt(cx, c, r, -90 + phi)], ['A', cx, c, r, -90 + phi, 270 - phi]] }
    }
  }
}
export function toSub(x: SubIn): Sub {
  if (!isMod(x)) return { start: x.start, ops: x.ops }
  const b = baseModule(x.mod, x.at[0], x.at[1], x.s)
  return x.rot ? applyTf(b, rotTf(x.rot, 0, 0, x.at[0] + x.s / 2, x.at[1] + x.s / 2)) : b
}

// ── 변환(회전·이동·거울)과 펼치기 ──
interface Tf { P: (x: number, y: number) => Pt; ang: (a: number) => number }
const ID: Tf = { P: (x, y) => [x, y], ang: (a) => a }
const rotTf = (rot: number, dx: number, dy: number, cx: number, cy: number): Tf => {
  const c = Math.cos(rot * D), n = Math.sin(rot * D)
  return { P: (x, y) => [f3(cx + (x - cx) * c - (y - cy) * n + dx), f3(cy + (x - cx) * n + (y - cy) * c + dy)], ang: (a) => a + rot }
}
const MX: Tf = { P: (x, y) => [f3(GRID - x), y], ang: (a) => 180 - a }
const MY: Tf = { P: (x, y) => [x, f3(GRID - y)], ang: (a) => -a }
const compose = (a: Tf, b: Tf): Tf => ({ P: (x, y) => b.P(...a.P(x, y)), ang: (t) => b.ang(a.ang(t)) })
function applyTf(s: Sub, t: Tf): Sub {
  const ops = s.ops.map((op): OpV2 => {
    if (op[0] === 'L') return ['L', ...t.P(op[1], op[2])]
    if (op[0] === 'A') return ['A', ...t.P(op[1], op[2]), op[3], f3(t.ang(op[4])), f3(t.ang(op[5]))]
    return ['C', ...t.P(op[1], op[2]), ...t.P(op[3], op[4]), ...t.P(op[5], op[6])]
  })
  return { start: t.P(s.start[0], s.start[1]), ops }
}
function tfList(rep?: Repeat, mir?: MirrorAxis): Tf[] {
  const reps: Tf[] = rep && rep.n > 1
    ? Array.from({ length: rep.n }, (_, k) => rotTf((rep.rot ?? (rep.dx !== undefined || rep.dy !== undefined ? 0 : 360 / rep.n)) * k, (rep.dx ?? 0) * k, (rep.dy ?? 0) * k, rep.cx ?? C0, rep.cy ?? C0))
    : [ID]
  const mirs: Tf[] = mir === 'x' ? [ID, MX] : mir === 'y' ? [ID, MY] : mir === 'xy' ? [ID, MX, MY, compose(MX, MY)] : [ID]
  return reps.flatMap((r) => mirs.map((q) => compose(r, q)))
}

/** 계산에 쓰는 면: 기본 윤곽과 더하기·겹침·빼기 목록(모두 경로로 풀어 놓음) */
export interface FillN { sub: Sub; plus: Sub[]; and: Sub[]; minus: Sub[]; ink: Role; alpha: number }

/** 반복·거울을 모두 펼친 꼴. 요소 것을 먼저, 마크 것을 그 뒤에 적용 */
export function expandMark(m: MarkV2): { fills: FillN[]; strokes: StrokeV2[] } {
  const mt = tfList(m.repeat, m.mirror)
  const fills: FillN[] = [], strokes: StrokeV2[] = []
  for (const f of m.fills ?? []) for (const a of tfList(f.repeat, f.mirror)) for (const b of mt) {
    const t = compose(a, b), g = (l?: SubIn[]) => (l ?? []).map((x) => applyTf(toSub(x), t))
    fills.push({ sub: applyTf(toSub(f), t), plus: g(f.plus), and: g(f.and), minus: [...g(f.holes), ...g(f.minus)], ink: f.ink ?? 'primary', alpha: f.alpha ?? 1 })
  }
  for (const s of m.strokes ?? []) for (const a of tfList(s.repeat, s.mirror)) for (const b of mt) {
    const { repeat: _r, mirror: _m, ...rest } = s
    strokes.push({ ...rest, ...applyTf(s, compose(a, b)) })
  }
  return { fills, strokes }
}

// ── 점 목록 ──
/** 경로 하나를 점 목록으로. 원호는 arcStep 도 간격, 3차 곡선은 cSeg 등분 */
export function flattenSub(s: Sub, arcStep = 4, cSeg = 24): Pt[] {
  const pts: Pt[] = [[...s.start]]
  let cur: Pt = s.start
  for (const op of s.ops) {
    if (op[0] === 'L') { cur = [op[1], op[2]]; pts.push(cur) }
    else if (op[0] === 'A') {
      const [, cx, cy, r, a0, a1] = op, n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / arcStep))
      for (let i = 1; i <= n; i++) { const a = (a0 + ((a1 - a0) * i) / n) * D; cur = [cx + r * Math.cos(a), cy + r * Math.sin(a)]; pts.push(cur) }
    } else {
      const [, x1, y1, x2, y2, x, y] = op, [x0, y0] = cur
      for (let i = 1; i <= cSeg; i++) {
        const t = i / cSeg, u = 1 - t
        pts.push([u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y])
      }
      cur = [x, y]
    }
  }
  return pts
}
/** 닫힌 윤곽 점 목록(끝점이 시작점과 같으면 뺌) */
export function closedPts(s: Sub, arcStep = 4, cSeg = 24): Pt[] {
  const p = flattenSub(s, arcStep, cSeg), a = p[0], b = p[p.length - 1]
  if (p.length > 2 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) p.pop()
  return p
}
/** SVG path d(닫지 않음). 원호 끝점은 각도로 계산 */
export function subD(s: Sub): string {
  let d = `M${f3(s.start[0])} ${f3(s.start[1])}`
  for (const op of s.ops) {
    if (op[0] === 'L') d += `L${f3(op[1])} ${f3(op[2])}`
    else if (op[0] === 'A') {
      const [, cx, cy, r, a0, a1] = op, e = a1 * D
      d += `A${f3(r)} ${f3(r)} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${a1 > a0 ? 1 : 0} ${f3(cx + r * Math.cos(e))} ${f3(cy + r * Math.sin(e))}`
    } else d += `C${f3(op[1])} ${f3(op[2])} ${f3(op[3])} ${f3(op[4])} ${f3(op[5])} ${f3(op[6])}`
  }
  return d
}

// ── 가변 굵기 획의 윤곽 ──
export const widthOf = (s: StrokeV2): [number, number] => (Array.isArray(s.w) ? s.w : [s.w ?? DEFAULT_W, s.w ?? DEFAULT_W])

/** 굵기가 점마다 다른 획의 윤곽 다각형(닫힘). 모서리는 뾰족하게 맞대고(너무 뾰족하면 깎음), 끝은 cap 대로 */
export function strokeOutline(pts0: Pt[], widths: (i: number) => number, cap: 'butt' | 'round' | 'square' = 'butt'): Pt[] {
  const pts: Pt[] = []
  const wIdx: number[] = []
  pts0.forEach((p, i) => { const q = pts[pts.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6) { pts.push([...p]); wIdx.push(i) } })
  if (pts.length < 2) return []
  const dirs = pts.slice(1).map((p, i) => { const l = Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]) || 1; return [(p[0] - pts[i][0]) / l, (p[1] - pts[i][1]) / l] as Pt })
  const nrm = dirs.map((d): Pt => [-d[1], d[0]])
  const w = wIdx.map(widths)
  if (cap === 'square') {
    pts[0] = [pts[0][0] - dirs[0][0] * (w[0] / 2), pts[0][1] - dirs[0][1] * (w[0] / 2)]
    const e = pts.length - 1, d = dirs[e - 1]
    pts[e] = [pts[e][0] + d[0] * (w[e] / 2), pts[e][1] + d[1] * (w[e] / 2)]
  }
  const L: Pt[] = [], R: Pt[] = []
  pts.forEach((p, i) => {
    let o: Pt
    if (i === 0) o = nrm[0]
    else if (i === pts.length - 1) o = nrm[i - 1]
    else {
      const a = nrm[i - 1], b = nrm[i], k = 1 / Math.max(1 + a[0] * b[0] + a[1] * b[1], 0.35)
      o = [(a[0] + b[0]) * k, (a[1] + b[1]) * k]
    }
    L.push([p[0] + (o[0] * w[i]) / 2, p[1] + (o[1] * w[i]) / 2]); R.push([p[0] - (o[0] * w[i]) / 2, p[1] - (o[1] * w[i]) / 2])
  })
  const out: Pt[] = [...L]
  const last = pts.length - 1
  if (cap === 'round') {
    const r = w[last] / 2, n = nrm[last - 1], d = dirs[last - 1]
    for (let k = 1; k < 12; k++) { const a = (Math.PI * k) / 12; out.push([pts[last][0] + r * (n[0] * Math.cos(a) + d[0] * Math.sin(a)), pts[last][1] + r * (n[1] * Math.cos(a) + d[1] * Math.sin(a))]) }
  }
  out.push(...R.reverse())
  if (cap === 'round') {
    const r = w[0] / 2, n = nrm[0], d = dirs[0]
    for (let k = 1; k < 12; k++) { const a = (Math.PI * k) / 12; out.push([pts[0][0] + r * (-n[0] * Math.cos(a) - d[0] * Math.sin(a)), pts[0][1] + r * (-n[1] * Math.cos(a) - d[1] * Math.sin(a))]) }
  }
  return out
}
/** 획 하나의 윤곽(굵기는 호 길이에 따라 w0 에서 w1 로 직선 변화) */
export function outlineOf(s: StrokeV2, arcStep = 4, cSeg = 24): Pt[] {
  const pts = flattenSub(s, arcStep, cSeg), [w0, w1] = widthOf(s)
  const cum = [0]; pts.forEach((p, i) => { if (i) cum.push(cum[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])) })
  const tot = cum[cum.length - 1] || 1
  return strokeOutline(pts, (i) => w0 + ((w1 - w0) * cum[i]) / tot, s.cap ?? 'butt')
}

