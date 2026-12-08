// 면(v2) 심볼의 코드 변형: 가짜 어댑터가 쓰는 결정적인 4안. 회전·축소는 모듈·경로·원호·복제·거울을 모두 같이 옮김
import { isMod, type FillV2, type MarkV2, type MirrorAxis, type OpV2, type Repeat, type Role, type Sub, type SubIn } from '../engine/stroke-v2.ts'
import { asShapes, type ShapesSrc } from '../engine/mark.ts'

const C = 28 // 격자 가운데
const D = Math.PI / 180
const f2 = (n: number) => +n.toFixed(2)

interface Tf { rot: number; k: number }
const pt = (t: Tf, x: number, y: number): [number, number] => {
  const dx = x - C, dy = y - C, c = Math.cos(t.rot * D), s = Math.sin(t.rot * D)
  return [f2(C + t.k * (dx * c - dy * s)), f2(C + t.k * (dx * s + dy * c))]
}
const vec = (t: Tf, x: number, y: number): [number, number] => { const [a, b] = pt(t, C + x, C + y); return [f2(a - C), f2(b - C)] }

function op(t: Tf, o: OpV2): OpV2 {
  if (o[0] === 'L') return ['L', ...pt(t, o[1], o[2])]
  if (o[0] === 'A') return ['A', ...pt(t, o[1], o[2]), f2(o[3] * t.k), f2(o[4] + t.rot), f2(o[5] + t.rot)]
  return ['C', ...pt(t, o[1], o[2]), ...pt(t, o[3], o[4]), ...pt(t, o[5], o[6])]
}
function sub<T extends SubIn>(t: Tf, x: T): T {
  if (isMod(x)) {
    const [cx, cy] = pt(t, x.at[0] + x.s / 2, x.at[1] + x.s / 2), s = f2(x.s * t.k)
    return { ...x, at: [f2(cx - s / 2), f2(cy - s / 2)], s, ...(t.rot || x.rot ? { rot: f2((x.rot ?? 0) + t.rot) } : {}) }
  }
  const out: Sub = { ...x, start: pt(t, x.start[0], x.start[1]), ops: x.ops.map((o) => op(t, o)) }
  return out as T
}
function rep(t: Tf, r?: Repeat): Repeat | undefined {
  if (!r) return r
  const out: Repeat = { ...r }
  if (r.cx !== undefined || r.cy !== undefined) { const [x, y] = pt(t, r.cx ?? C, r.cy ?? C); out.cx = x; out.cy = y }
  if (r.dx !== undefined || r.dy !== undefined) { const [x, y] = vec(t, r.dx ?? 0, r.dy ?? 0); out.dx = x; out.dy = y }
  return out
}
// 90·270도 돌리면 좌우 거울은 상하 거울이 됨
const mir = (t: Tf, m?: MirrorAxis): MirrorAxis | undefined => (m && m !== 'xy' && Math.round(t.rot / 90) % 2 !== 0 ? (m === 'x' ? 'y' : 'x') : m)

function fill(t: Tf, f: FillV2): FillV2 {
  const out = { ...sub(t, f), repeat: rep(t, f.repeat), mirror: mir(t, f.mirror) } as FillV2
  for (const key of ['holes', 'plus', 'and', 'minus'] as const) if (f[key]) out[key] = f[key]!.map((x) => sub(t, x))
  if (out.repeat === undefined) delete out.repeat
  if (out.mirror === undefined) delete out.mirror
  return out
}

function transform(m: ShapesSrc, t: Tf, tag: string, reason: string): ShapesSrc {
  const out: MarkV2 = {
    version: 2, id: `${m.id}-${tag}`, reason,
    fills: (m.fills ?? []).map((f) => fill(t, f)),
    strokes: (m.strokes ?? []).map((s) => ({ ...sub(t, s), repeat: rep(t, s.repeat), mirror: mir(t, s.mirror) })),
    repeat: rep(t, m.repeat), mirror: mir(t, m.mirror),
  }
  return asShapes(out)
}

const SWAP: Partial<Record<Role, Role>> = { primary: 'secondary', secondary: 'primary' }
/** 주·보조 색 역할을 서로 바꿈(기본 역할은 primary) */
function swapRoles(m: ShapesSrc): ShapesSrc {
  const f = <T extends { ink?: Role }>(x: T): T => ({ ...x, ink: SWAP[x.ink ?? 'primary'] ?? x.ink })
  return asShapes({ ...m, id: `${m.id}-swap`, reason: '주 색과 보조 색의 자리를 바꿈', fills: (m.fills ?? []).map(f), strokes: (m.strokes ?? []).map(f) })
}

/** 면 마크의 코드 변형 4개. 거울이나 회전만 쓰니 격자 안과 틈은 그대로 */
export function variantsV2(m: ShapesSrc): { axis: string; mark: ShapesSrc; reason: string }[] {
  // 네 방향 대칭이면 90도 돌려도 같아 보이니 돌림 대신 크기와 색 자리로 바꿈
  const rep4 = (r?: { n?: number }) => r?.n !== undefined && r.n % 4 === 0
  const sym4 = rep4(m.repeat) || (m.fills ?? []).some((f) => rep4(f.repeat))
  if (sym4) return [
    { axis: 'close', mark: swapRoles(m), reason: '주 색과 보조 색의 자리를 바꿈' },
    { axis: 'weight', mark: transform(m, { rot: 0, k: 0.9 }, 'small', '조금 줄여 둘레 여백을 늘림'), reason: '조금 줄여 둘레 여백을 늘림' },
    { axis: 'slant', mark: transform(m, { rot: 0, k: 1.06 }, 'larger', '조금 키워 꽉 차게'), reason: '조금 키워 꽉 차게' },
    { axis: 'cap', mark: swapRoles(transform(m, { rot: 0, k: 0.9 }, 'small-swap', '조금 줄이고 색 자리도 바꿈')), reason: '조금 줄이고 색 자리도 바꿈' },
  ]
  return [
    { axis: 'close', mark: swapRoles(m), reason: '주 색과 보조 색의 자리를 바꿈' },
    { axis: 'weight', mark: transform(m, { rot: 0, k: 0.9 }, 'small', '조금 줄여 둘레 여백을 늘림'), reason: '조금 줄여 둘레 여백을 늘림' },
    { axis: 'slant', mark: transform(m, { rot: 90, k: 1 }, 'r90', '시계 방향으로 90도 돌림'), reason: '시계 방향으로 90도 돌림' },
    { axis: 'cap', mark: transform(m, { rot: 270, k: 1 }, 'r270', '반시계 방향으로 90도 돌림'), reason: '반시계 방향으로 90도 돌림' },
  ]
}
