/// <reference types="node" />
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { validateMarkV2 } from './check-v2.ts'
import { plateRegions, resolveMark } from './resolve-v2.ts'
import { v2Pieces } from './scene3d-v2.ts'
import { expandMark, parseMarkV2, type MarkV2 } from './stroke-v2.ts'
import { faviconSmallSVGv2, symbolSVGv2, type Palette } from './stroke-v2-svg.ts'

const PAL: Palette = { primary: '#112233', secondary: '#99aabb', accent: '#ee8844', ink: '#000000' }
const mk = (p: Partial<MarkV2>): MarkV2 => ({ version: 2, id: 't', reason: 't', ...p })
const circle = (cx: number, cy: number, r: number) => ({ mod: 'circle' as const, at: [cx - r, cy - r] as [number, number], s: 2 * r })
const area = (rings: [number, number][][]) => rings.reduce((a, g, i) => { let s = 0; g.forEach((p, k) => { const q = g[(k + 1) % g.length]; s += p[0] * q[1] - q[0] * p[1] }); return a + (i ? -1 : 1) * Math.abs(s) / 2 }, 0)
const total = (m: MarkV2, o = {}) => resolveMark(m, o).regions.reduce((a, r) => a + area(r.rings), 0)

describe('v2 샘플 라이브러리', () => {
  const dir = 'src/library/marks-v2'
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'))
  it('30개 이상, 모두 형식과 검사를 통과', () => {
    expect(files.length).toBeGreaterThanOrEqual(30)
    for (const f of files) {
      const m = parseMarkV2(JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')))
      expect(m, f).not.toBeNull()
      expect(validateMarkV2(m!).errors, f).toEqual([])
    }
  })
  it('모든 샘플이 면 판 외곽선·단색·파비콘·3D 조각을 만든다', () => {
    for (const f of files) {
      const m = parseMarkV2(JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')))!
      expect(symbolSVGv2(m, { colors: PAL })).toContain('<path')
      expect(symbolSVGv2(m, { colors: PAL, mono: '#123456', plate: 4 })).toContain('#123456')
      expect(faviconSmallSVGv2(m, 16, { colors: PAL })).toContain('<svg')
      expect(v2Pieces(m).pieces.length, f).toBeGreaterThan(0)
    }
  })
})

describe('v2 형식', () => {
  it('거짓 입력은 거름', () => {
    expect(parseMarkV2({ version: 1 })).toBeNull()
    expect(parseMarkV2({ version: 2, id: 'x', fills: [{ mod: 'nope', at: [0, 0], s: 4 }] })).toBeNull()
    expect(parseMarkV2({ version: 2, id: 'x', fills: [{ ...circle(28, 28, 10), ink: 'red' }] })).toBeNull()
  })
  it('격자 밖과 스스로 교차는 오류', () => {
    expect(validateMarkV2(mk({ fills: [{ mod: 'square', at: [40, 40], s: 30 }] })).errors.some((e) => e.code === 'range')).toBe(true)
    const bow = { start: [10, 10] as [number, number], ops: [['L', 40, 40], ['L', 40, 10], ['L', 10, 40]] as ['L', number, number][] }
    expect(validateMarkV2(mk({ fills: [bow] })).errors.some((e) => e.code === 'cross')).toBe(true)
  })
  it('좁은 틈은 32px 뭉개짐 오류, 넓으면 통과', () => {
    const two = (gap: number) => mk({ fills: [{ mod: 'square', at: [6, 10], s: 20 }, { mod: 'square', at: [26 + gap, 10], s: 20 }] })
    expect(validateMarkV2(two(1.5)).errors.some((e) => e.code === 'squish')).toBe(true)
    expect(validateMarkV2(two(6)).errors).toEqual([])
  })
  it('좁은 구멍은 경고', () => {
    const m = mk({ fills: [{ mod: 'square', at: [6, 6], s: 44, minus: [circle(28, 28, 1)] }] })
    expect(validateMarkV2(m).warnings.some((e) => e.code === 'hole')).toBe(true)
  })
})

describe('v2 복제·거울·불리언·판·단색', () => {
  it('repeat 는 개수만큼, mirror x 는 둘로 펼침', () => {
    expect(expandMark(mk({ fills: [{ ...circle(28, 12, 5), repeat: { n: 4 } }] })).fills.length).toBe(4)
    expect(expandMark(mk({ fills: [{ ...circle(14, 28, 5), mirror: 'x' }] })).fills.length).toBe(2)
    expect(expandMark(mk({ fills: [{ ...circle(14, 14, 5), mirror: 'xy' }] })).fills.length).toBe(4)
  })
  it('거울 복제의 가운데는 좌우 대칭', () => {
    const r = resolveMark(mk({ fills: [{ ...circle(14, 28, 6), mirror: 'x' }] }))
    const xs = r.regions.flatMap((g) => g.rings[0].map((p) => p[0]))
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(28, 1)
  })
  it('빼기는 넓이를 줄이고, 더하기는 합치고, 교집합은 겹친 곳만', () => {
    const base = total(mk({ fills: [circle(28, 28, 20)] }))
    expect(total(mk({ fills: [{ ...circle(28, 28, 20), minus: [circle(28, 28, 10)] }] }))).toBeCloseTo(base - Math.PI * 100, -1)
    expect(total(mk({ fills: [{ ...circle(28, 28, 20), plus: [circle(28, 28, 10)] }] }))).toBeCloseTo(base, 0)
    expect(total(mk({ fills: [{ ...circle(24, 28, 14), and: [circle(34, 28, 14)] }] }))).toBeLessThan(Math.PI * 196 * 0.6)
  })
  it('같은 역할은 하나로 합쳐지고 다른 역할은 따로', () => {
    expect(resolveMark(mk({ fills: [circle(20, 28, 12), circle(32, 28, 12)] })).regions.length).toBe(1)
    expect(resolveMark(mk({ fills: [circle(20, 28, 12), { ...circle(32, 28, 12), ink: 'accent' }] })).regions.length).toBe(2)
  })
  it('외곽선 판은 같은 정의에서 나오고 본 면보다 작다', () => {
    const m = mk({ fills: [{ ...circle(28, 28, 20), minus: [circle(28, 28, 8)] }] })
    const full = total(m), plate = total(m, { plate: 3 })
    expect(plate).toBeGreaterThan(0)
    expect(plate).toBeLessThan(full)
    expect(plateRegions(resolveMark(m).regions, 3).length).toBeGreaterThan(0)
  })
  it('단색은 역할을 농도로 바꿈', () => {
    const m = mk({ fills: [circle(18, 28, 10), { ...circle(38, 28, 10), ink: 'secondary' }] })
    const svg = symbolSVGv2(m, { colors: PAL, mono: '#102030' })
    expect(svg).not.toContain('#99aabb')
    expect(svg).toContain('fill-opacity="0.45"')
  })
  it('선: 가변 굵기도 3D 조각이 됨', () => {
    const m = mk({ strokes: [{ start: [8, 28], ops: [['C', 20, 4, 36, 52, 48, 28]], w: [5, 14], cap: 'round' }] })
    expect(validateMarkV2(m).errors).toEqual([])
    expect(v2Pieces(m).pieces[0].kind).toBe('stroke')
  })
})
