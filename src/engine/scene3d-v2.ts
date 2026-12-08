// 획 JSON v2 -> three.js Shape 목록과 말랑한 압출 모양. 렌더·재질은 scene3d.ts 가 맡고(병합 때 연결), 여기는 모양만.
// 면은 구멍까지 Shape 로, 선(strokes)은 윤곽(가변 굵기·끝 모양 포함)을 Shape 로 만든 뒤 같은 방식으로 압출함.
// 조각마다 색 역할(role)이 붙고, 역할이 다르거나 겹치는 조각은 높이를 조금 달리해 겹친 곳이 깜박이지 않게 함
import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { boxOf, resolveMark, type ResolveOpts } from './resolve-v2.ts'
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
  const boxes: [number, number, number, number][] = []
  const place = (p: Omit<V2Piece, 'z'>, pts: THREE.Vector2[]) => {
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y)
    const box: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
    const over = boxes.filter((b) => b[0] < box[2] && box[0] < b[2] && b[1] < box[3] && box[1] < b[3]).length
    boxes.push(box)
    pieces.push({ ...p, z: over * 0.05 })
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

/** 둥근 베벨로 말랑하게 압출. 획은 가장 가는 곳의 3분의 1 이하로 베벨을 줄여 윤곽이 뭉개지지 않게 함 */
export function extrudeSoftV2(p: V2Piece, bevel = 0.1): THREE.BufferGeometry {
  const depth = p.depth, bev = Math.min(bevel, p.minW * 0.33, depth / 2 - 0.001)
  const d = Math.max(depth - 2 * bev, 0.001)
  const g = new THREE.ExtrudeGeometry(p.shape, { depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 8, curveSegments: 1 })
  g.translate(0, 0, -d / 2 + p.z)
  g.deleteAttribute('normal'); g.deleteAttribute('uv')
  const out = mergeVertices(g, 1e-4)
  out.computeVertexNormals()
  return out
}
