// 획 JSON v2 -> three.js Shape 목록과 말랑한 압출 모양. 렌더·재질은 scene3d.ts 가 맡고(병합 때 연결), 여기는 모양만.
// 면은 구멍까지 Shape 로, 선(strokes)은 윤곽(가변 굵기·끝 모양 포함)을 Shape 로 만든 뒤 같은 방식으로 압출함.
// 조각마다 색 역할(role)이 붙고, 역할이 다르거나 겹치는 조각은 높이를 조금 달리해 겹친 곳이 깜박이지 않게 함
import * as THREE from 'three'
import { boxOf, resolveMark, type ResolveOpts } from './resolve-v2.ts'
import { overlaps, softSolid } from './soft-solid.ts'
import { outlineOf, type MarkV2, type Role } from './stroke-v2.ts'

export interface V2Piece {
  shape: THREE.Shape
  role: Role
  alpha: number
  kind: 'fill' | 'stroke'
  z: number // 겹치는 조각을 앞으로 미는 양
  depth: number // 조각 두께(장면 단위). 역할마다 조금 다름
  minW: number // 획이면 가장 가는 곳 굵기(장면 단위), 면이면 Infinity
}
export interface V2Scene { pieces: V2Piece[]; scale: number; size: [number, number] }

const DEPTH: Record<Role, number> = { primary: 0.56, ink: 0.56, secondary: 0.62, accent: 0.68 }
const FINE = 2

/** v2 모양을 장면 크기(높이 약 1.8, 바닥 y=0 위 1.0 가운데)에 맞춘 Shape 목록으로 */
export function v2Pieces(m: MarkV2, o: ResolveOpts = {}): V2Scene {
  const res = resolveMark(m, { ...o, fine: true })
  const [x0, y0, x1, y1] = boxOf(res)
  const s = Math.min(1.8 / (y1 - y0), 2.0 / (x1 - x0)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  const T = ([x, y]: [number, number]): THREE.Vector2 => new THREE.Vector2((x - cx) * s, 1.0 + (cy - y) * s)
  const pieces: V2Piece[] = []
  const placed: { pts: THREE.Vector2[]; box: [number, number, number, number] }[] = []
  const place = (p: Omit<V2Piece, 'z'>, pts: THREE.Vector2[]) => {
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y)
    const box: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
    const over = placed.filter(({ box: b, pts: q }) => b[0] < box[2] && box[0] < b[2] && b[1] < box[3] && box[1] < b[3] && overlaps(q, pts)).length
    placed.push({ pts, box })
    // 제 폭보다 두꺼우면 기둥처럼 보이므로 폭까지만(작은 점은 공이 됨). 다른 조각 위에 얹힌 것은 묻히지 않게 앞면 자리를 지킴
    const depth = Math.min(p.depth, box[2] - box[0], box[3] - box[1])
    pieces.push({ ...p, depth, z: over ? over * 0.05 + (p.depth - depth) / 2 : 0 })
  }
  for (const r of res.regions) {
    const outer = r.rings[0].map(T), shape = new THREE.Shape(outer)
    for (const h of r.rings.slice(1)) shape.holes.push(new THREE.Path(h.map(T)))
    place({ shape, role: r.ink, alpha: r.alpha, kind: 'fill', depth: DEPTH[r.ink], minW: Infinity }, outer)
  }
  for (const st of res.strokes) {
    const poly = outlineOf(st, FINE, 48).map(T)
    if (poly.length < 3) continue
    const w = Array.isArray(st.w) ? Math.min(...st.w) : (st.w ?? 6)
    place({ shape: new THREE.Shape(poly), role: st.ink ?? 'primary', alpha: st.alpha ?? 1, kind: 'stroke', depth: DEPTH[st.ink ?? 'primary'], minW: w * s }, poly)
  }
  return { pieces, scale: s, size: [(x1 - x0) * s, (y1 - y0) * s] }
}

/** 말랑하게 세움. 작은 조각은 두께의 거의 절반까지 둥글려 알약이나 공처럼 됨 */
export function extrudeSoftV2(p: V2Piece, bevel = 0.17): THREE.BufferGeometry {
  const g = softSolid(p.shape, p.depth, bevel * (p.depth < 0.5 ? 1.4 : 1))
  if (g) { g.translate(0, 0, p.z); return g }
  // 줄일 수 없는 모양(아주 가늘거나 스스로 엇갈림): 베벨 없이 그대로
  const f = new THREE.ExtrudeGeometry(p.shape, { depth: p.depth, bevelEnabled: false, curveSegments: 1 })
  f.translate(0, 0, -p.depth / 2 + p.z)
  return f
}
