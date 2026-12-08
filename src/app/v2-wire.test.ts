// v2(면 마크)를 앱·엔진에 연결한 부분: 읽기 이전, SVG, 보조색, 외곽선 판, AI 읽기·검사·가짜 어댑터
import { describe, expect, it } from 'vitest'
import { accentOf } from '../engine/brand.ts'
import { isV2Mark, readMark } from '../engine/mark.ts'
import { markSVG } from '../engine/mark-svg.ts'
import { plateRegions, resolveMark } from '../engine/resolve-v2.ts'
import { LIBRARY_V2 } from '../library/index.ts'
import { check, makeFakeAdapter, makeLocalAdapter } from './ai.ts'
import { extractMarks, proposePrompt } from './ai-prompt.ts'
import { FIXED_PROPOSALS } from './ai-samples.ts'

const area = (r: { rings: [number, number][][] }) => r.rings.reduce((s, ring, k) => {
  let a = 0
  for (let i = 0; i < ring.length; i++) { const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length]; a += x1 * y2 - x2 * y1 }
  return s + (k === 0 ? 1 : -1) * Math.abs(a / 2)
}, 0)
const leaf = { version: 2, id: 'a', reason: '잎', fills: [{ mod: 'leaf', at: [4, 4], s: 22, repeat: { n: 4 } }] }

describe('v2 연결', () => {
  it('readMark 가 version 2 와 kind shapes 를 면 마크로 읽고, 망가진 건 null', () => {
    expect(readMark(leaf)).toMatchObject({ kind: 'shapes', id: 'a' })
    expect(readMark({ ...leaf, kind: 'shapes' })).toMatchObject({ kind: 'shapes' })
    expect(readMark({ version: 2, id: 'b', fills: [{ mod: 'nope', at: [0, 0], s: 1 }] })).toBeNull()
  })
  it('markSVG: 단색 판과 색 역할 판', () => {
    const m = readMark(leaf)!
    expect(markSVG(m, { color: '#123456', size: 64 })).toContain('<svg')
    const multi = readMark({ ...leaf, fills: [...leaf.fills, { mod: 'circle', at: [22, 22], s: 12, ink: 'accent' }] })!
    expect(markSVG(multi, { color: '#111111', accent: '#222222', tone: '#ff0000', size: 64 })).toContain('#ff0000')
  })
  it('accentOf: 있으면 그대로, 없으면 주 색에서 만듦', () => {
    const c = { primary: '#2f8f6b', secondary: '#9bd9b8', ink: '#10261d', paper: '#f1f6f1' }
    expect(accentOf({ ...c, accent: '#ff7aa8' })).toBe('#ff7aa8')
    expect(accentOf(c)).toMatch(/^#[0-9a-f]{6}$/)
    expect(accentOf(c)).not.toBe(c.primary)
  })
  it('외곽선 판이 속이 찬 면보다 작음(네 잎 클로버)', () => {
    const m = LIBRARY_V2.find((x) => x.id === 'clover-four')!.mark
    const flat = resolveMark(m).regions.reduce((s, r) => s + area(r), 0)
    const plate = plateRegions(resolveMark(m).regions, 3).reduce((s, r) => s + area(r), 0)
    expect(plate).toBeGreaterThan(0)
    expect(plate).toBeLessThan(flat * 0.8)
  })
})

describe('v2 AI', () => {
  it('답에서 면(v2)과 획(v1)을 함께 읽고, 숫자가 아니면 버림', () => {
    const v1 = { reason: '선', strokes: [{ start: [4, 52], ops: [['L', 4, 40]] }] }
    const got = extractMarks(JSON.stringify({ marks: [leaf, v1, { version: 2, fills: [{ mod: 'circle', at: ['a', 0], s: 3 }] }] }))
    expect(got.map(isV2Mark)).toEqual([true, false])
  })
  it('check: v2 도 검사하고, 격자 밖은 탈락', () => {
    const [ok] = extractMarks(JSON.stringify(leaf))
    expect(check('x', ok, '').errors).toEqual([])
    const [bad] = extractMarks(JSON.stringify({ version: 2, fills: [{ mod: 'circle', at: [40, 40], s: 30 }] }))
    expect(check('y', bad, '').errors.length).toBeGreaterThan(0)
  })
  it('제안 글이 면 중심이고 예시에 v2 JSON 이 있음', () => {
    const p = proposePrompt({ name: 'A', line: '' }, 6, 'x')
    expect(p).toContain('SOLID FILLED SHAPES')
    expect(p).toContain('"version":2')
  })
  it('가짜 6안에 면이 섞이고 마지막만 탈락', async () => {
    expect(FIXED_PROPOSALS.filter(isV2Mark).length).toBeGreaterThanOrEqual(3)
    const got = await makeFakeAdapter({ delayMs: 0 }).propose({ name: 'A', line: '' })
    expect(got).toHaveLength(6)
    expect(got.map((c) => c.errors.length > 0)).toEqual([false, false, false, false, false, true])
  })
  it('로컬 어댑터가 v2 답을 받아 검사함', async () => {
    const ai = makeLocalAdapter(async () => JSON.stringify({ marks: [leaf] }))
    const c = await ai.proposeOne({ name: 'A', line: '' }, 0, [])
    expect(isV2Mark(c.mark)).toBe(true)
    expect(c.errors).toEqual([])
  })
})
