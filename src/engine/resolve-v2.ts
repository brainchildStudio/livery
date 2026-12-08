// v2 면을 최종 다각형 영역(Region)으로 풀기: 더하기·겹침·빼기(불리언), 같은 색 역할끼리 합침, 외곽선 판 만들기
import polygonClipping from 'polygon-clipping'
import type { Pt } from './stroke.ts'
import { closedPts, expandMark, outlineOf, type MarkV2, type Role, type StrokeV2, type Sub } from './stroke-v2.ts'

type Ring = [number, number][]
type Poly = Ring[]
type Multi = Poly[]
export interface Region { rings: Pt[][]; ink: Role; alpha: number } // rings[0] 바깥, 나머지는 구멍(evenodd)
export interface Resolved { regions: Region[]; strokes: StrokeV2[] }
export interface ResolveOpts { fine?: boolean; plate?: number }

const ARC = 2, ARC_FINE = 1, CSEG = 32, CSEG_FINE = 64
const ring = (s: Sub, fine?: boolean): Ring => closedPts(s, fine ? ARC_FINE : ARC, fine ? CSEG_FINE : CSEG) as Ring
const strip = (r: Ring): Pt[] => (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r)
const toRegions = (g: Multi, ink: Role, alpha: number): Region[] => g.map((p) => ({ rings: p.map(strip), ink, alpha }))

/** 면 하나의 불리언 결과 */
function fillGeom(f: ReturnType<typeof expandMark>['fills'][number], fine?: boolean): Multi {
  let g: Multi = [[ring(f.sub, fine)]]
  for (const p of f.plus) g = polygonClipping.union(g, [[ring(p, fine)]]) as Multi
  for (const a of f.and) g = polygonClipping.intersection(g, [[ring(a, fine)]]) as Multi
  for (const x of f.minus) g = polygonClipping.difference(g, [[ring(x, fine)]]) as Multi
  return g
}

/** 같은 (색 역할, 투명도) 면은 하나로 합침. 순서는 처음 나온 차례 */
export function resolveMark(m: MarkV2, o: ResolveOpts = {}): Resolved {
  const { fills, strokes } = expandMark(m)
  const groups = new Map<string, { ink: Role; alpha: number; g: Multi }>()
  for (const f of fills) {
    const key = `${f.ink}|${f.alpha}`, g = fillGeom(f, o.fine), cur = groups.get(key)
    groups.set(key, { ink: f.ink, alpha: f.alpha, g: cur ? (polygonClipping.union(cur.g, g) as Multi) : g })
  }
  let regions = [...groups.values()].flatMap((v) => toRegions(v.g, v.ink, v.alpha))
  if (o.plate) regions = plateRegions(regions, o.plate)
  return { regions, strokes }
}

/** 영역 하나의 면적과 둘레(구멍 포함)로 본 두께 어림 2A/P. 원이면 반지름, 띠면 폭 */
function thickness(r: Region): number {
  let A = 0, P = 0
  r.rings.forEach((g, i) => {
    let t = 0
    g.forEach((p, j) => { const q = g[(j + 1) % g.length]; t += p[0] * q[1] - q[0] * p[1]; P += Math.hypot(q[0] - p[0], q[1] - p[1]) })
    A += (i ? -1 : 1) * Math.abs(t / 2)
  })
  return P ? (2 * A) / P : 0
}

/**
 * 외곽선 판: 면의 경계를 안쪽으로 t 만큼 띠로 남김(경계 두께 2t 의 띠와 면의 교집합).
 * 면이 작거나 가늘면 속이 차 보이거나 사라지므로 두께의 0.3 배를 넘지 않게 t 를 줄임(최소 1.2).
 */
export function plateRegions(regions: Region[], t0: number): Region[] {
  const out: Region[] = []
  for (const r of regions) {
    const t = Math.max(Math.min(t0, 0.3 * thickness(r)), Math.min(t0, 1.2))
    const pieces: Multi = []
    for (const rg of r.rings) {
      // 경계를 약 2 간격으로 줄여 선분마다 사각 조각, 많이 꺾인 점마다 팔각 조각을 붙임
      const pts: Pt[] = []
      let acc = 0
      rg.forEach((p, i) => { if (i === 0 || (acc += Math.hypot(p[0] - rg[i - 1][0], p[1] - rg[i - 1][1])) >= 2) { pts.push(p); acc = 0 } })
      const n = pts.length
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * t, ny = ((b[0] - a[0]) / l) * t
        pieces.push([[[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]])
        pieces.push([Array.from({ length: 8 }, (_, k): [number, number] => [a[0] + t * Math.cos((k * Math.PI) / 4), a[1] + t * Math.sin((k * Math.PI) / 4)])])
      }
    }
    // 라이브러리가 맞닿은 꼭짓점에서 가끔 실패하므로, 조각마다 아주 조금씩 다르게 밀어 다시 시도함
    let rs: Multi | null = null
    for (const e of [0, 2e-4, 7e-4, 3e-3, 1e-2]) {
      try {
        const sh = pieces.map((pc, i) => pc.map((rg) => rg.map(([x, y]): Pt => [x + e * Math.sin(i * 12.9898 + 1), y + e * Math.cos(i * 78.233 + 2)])))
        const band = polygonClipping.union(sh[0], ...sh.slice(1)) as Multi
        rs = polygonClipping.intersection([r.rings.map((q) => q as Ring)], band) as Multi
        break
      } catch { /* 다음 시도 */ }
    }
    out.push(...(rs ? toRegions(rs, r.ink, r.alpha) : [r]))
  }
  return out
}

/** 모든 모양을 감싸는 상자 [x0, y0, x1, y1](획은 굵기까지) */
export function boxOf(res: Resolved): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  const add = (pts: Pt[]) => { for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) } }
  for (const r of res.regions) add(r.rings[0])
  for (const s of res.strokes) add(outlineOf(s))
  return [x0, y0, x1, y1]
}
export const markBoxV2 = (m: MarkV2, o?: ResolveOpts) => boxOf(resolveMark(m, o))
