import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { SAMPLES_V2 } from './samples-v2.ts'
import { v2Pieces } from './scene3d-v2.ts'
import { softSolid } from './soft-solid.ts'

/** 닫힌 면인지(같은 자리 점을 합쳤을 때 모든 변이 두 번 쓰임)와 부피 */
function inspect(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position'), ix = g.getIndex()!, key = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((n) => Math.round(n * 1e4)).join()
  const edges = new Map<string, number>()
  let vol = 0
  const v = (i: number) => new THREE.Vector3().fromBufferAttribute(p, i)
  for (let i = 0; i < ix.count; i += 3) {
    const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], k = t.map(key)
    vol += v(t[0]).dot(v(t[1]).cross(v(t[2]))) / 6
    if (new Set(k).size < 3) continue
    for (let j = 0; j < 3; j++) { const a = k[j], b = k[(j + 1) % 3]; edges.set(a + '|' + b, (edges.get(a + '|' + b) ?? 0) + 1) }
  }
  const open = [...edges].filter(([e, n]) => edges.get(e.split('|').reverse().join('|')) !== n).length
  return { vol, open }
}

describe('말랑한 덩어리', () => {
  it('샘플 심볼의 모든 조각이 둥글게 닫히고, 원래 모양 상자를 벗어나지 않음', () => {
    for (const b of SAMPLES_V2) for (const p of v2Pieces(b.mark as never).pieces) {
      const g = softSolid(p.shape, p.depth, 0.17)
      expect(g, `${b.slug} ${p.role}`).not.toBeNull()
      const { vol, open } = inspect(g!)
      expect(vol, b.slug).toBeGreaterThan(0)
      expect(open, b.slug).toBe(0)
      g!.computeBoundingBox()
      const bb = g!.boundingBox!, o = new THREE.Box2().setFromPoints(p.shape.getPoints())
      expect(bb.min.x).toBeGreaterThan(o.min.x - 0.01); expect(bb.max.x).toBeLessThan(o.max.x + 0.01)
      expect(bb.min.y).toBeGreaterThan(o.min.y - 0.01); expect(bb.max.y).toBeLessThan(o.max.y + 0.01)
      expect(bb.max.z - bb.min.z).toBeCloseTo(p.depth, 3)
    }
  })
  it('작은 점은 제 폭보다 두껍지 않음', () => {
    const dot = v2Pieces(SAMPLES_V2[0].mark as never).pieces.find((p) => p.role === 'accent')!
    const b = new THREE.Box2().setFromPoints(dot.shape.getPoints())
    expect(dot.depth).toBeLessThanOrEqual(b.max.x - b.min.x + 1e-6)
  })
})
