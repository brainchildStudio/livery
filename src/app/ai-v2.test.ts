/// <reference types="node" />
import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { check, makeFakeAdapter, makeLocalAdapter } from './ai.ts'
import { variantsV2 } from './ai-v2.ts'
import { FIXED_V2 } from './ai-samples.ts'
import { extractReview, instructPrompt, reviewPrompt, varyPrompt } from './ai-prompt.ts'
import { createBrand, editBrand, instructFor, reviewFor, saveVersion, varyFor } from './flow.ts'
import { SERVICE } from './brand-meta.ts'
import { openStore } from './store.ts'
import { isV2Mark } from '../engine/mark.ts'

let n = 0
const fresh = () => openStore(`${SERVICE.dbName}-aiv2-${++n}`)
const reply2 = (marks: typeof FIXED_V2) => JSON.stringify({ marks: marks.map(({ kind: _k, id: _i, ...v }) => v) })

describe('면(v2) 코드 변형', () => {
  it('샘플 면 마크마다 4개, 결정적이고 모두 검사를 통과', () => {
    for (const m of FIXED_V2) {
      const v = variantsV2(m)
      expect(v).toHaveLength(4)
      expect(JSON.stringify(variantsV2(m))).toBe(JSON.stringify(v))
      for (const x of v) {
        expect(x.mark.kind).toBe('shapes')
        expect(JSON.stringify(x.mark.fills)).not.toBe(JSON.stringify(m.fills)) // 원본과 달라야 함
        expect(check(x.mark.id, x.mark, x.reason).errors, `${m.id} ${x.axis}`).toEqual([])
      }
    }
  })
})

describe('면 프롬프트', () => {
  const m = FIXED_V2[0]
  it('변형·지시·검토 프롬프트가 v2 형식만 요구하고 현재 마크를 담음', () => {
    for (const p of [varyPrompt(m, undefined), instructPrompt(m, '더 둥글게'), reviewPrompt(m, 0)]) {
      expect(p).toContain('"version": 2')
      expect(p).toContain('Never return line marks')
      expect(p).toContain('"fills"')
    }
    expect(reviewPrompt(m, 1)).toContain('"mark": {fixed v2 mark}')
  })
  it('검토 답에서 고친 v2 마크를 읽음', () => {
    const { kind: _k, id: _i, ...v } = FIXED_V2[0]
    const r = extractReview(JSON.stringify({ found: ['구멍이 막힘'], mark: v }))
    expect(r?.found).toEqual(['구멍이 막힘'])
    expect(r?.mark?.kind).toBe('shapes')
    expect(extractReview('{"found":["a"],"mark":{"fills":[{"mod":"bogus","at":[0,0],"s":5}]}}')).toEqual({ found: ['a'] })
  })
})

describe('로컬 어댑터 면 마크', () => {
  const m = FIXED_V2[1]
  it('vary: v2 답만 받고 4개로 자르고 검사함, 획 답은 버림', async () => {
    const ai = makeLocalAdapter(async () => reply2([FIXED_V2[0], FIXED_V2[1], FIXED_V2[2], FIXED_V2[0], FIXED_V2[1]]))
    const got = await ai.vary(m)
    expect(got).toHaveLength(4)
    expect(got.every((c) => isV2Mark(c.mark) && c.errors.length === 0)).toBe(true)
    const none = makeLocalAdapter(async () => JSON.stringify({ marks: [{ reason: 'x', strokes: [{ start: [4, 52], ops: [['L', 4, 40]] }] }] }))
    await expect(none.vary(m)).rejects.toThrow('변형')
  })
  it('revise: v2 한 개, 검사에서 탈락하는 안은 errors 로 돌려줌', async () => {
    const ai = makeLocalAdapter(async () => reply2([FIXED_V2[2]]))
    const c = await ai.revise(m, '더 둥글게')
    expect(isV2Mark(c.mark)).toBe(true)
    const bad = makeLocalAdapter(async () => JSON.stringify({ marks: [{ version: 2, reason: 'r', fills: [{ mod: 'circle', at: [-10, 0], s: 30 }] }] }))
    expect((await bad.revise(m, 'x')).errors.length).toBeGreaterThan(0)
  })
  it('review: 고친 v2 마크를 받고, 그림 두 장을 그대로 넘김', async () => {
    const { kind: _k, id: _i, ...fixed } = FIXED_V2[2]
    let seen: string[] | undefined
    const ai = makeLocalAdapter(async ({ images }) => { seen = images; return JSON.stringify({ found: ['뭉개짐'], mark: fixed }) })
    const r = await ai.review(m, ['a', 'b'], 0)
    expect(seen).toEqual(['a', 'b'])
    expect(r.found).toEqual(['뭉개짐'])
    expect(r.mark && isV2Mark(r.mark) && r.mark.id).toBe(`${m.id}-r1`)
    const nothing = makeLocalAdapter(async () => '{"found":[]}')
    expect((await nothing.review(m, [], 0)).mark).toBeUndefined()
  })
})

describe('흐름: 면 마크 변형·지시·고치기', () => {
  const setup = async () => {
    const s = await fresh()
    const rec = await createBrand(s, '소리집', '한 줄')
    await editBrand(s, rec, { mark: FIXED_V2[0] })
    const r = await saveVersion(s, rec.id, 'me', '시작')
    return { s, rec: r }
  }
  it('varyFor 는 면 마크를 받아 제안 4개를 저장', async () => {
    const { s, rec } = await setup()
    const list = await varyFor(s, makeFakeAdapter({ delayMs: 0 }), (await s.getBrand(rec.id))!)
    expect(list).toHaveLength(4)
    expect(list.every((p) => isV2Mark(p.mark) && !p.errors.length && p.kind === 'vary')).toBe(true)
  })
  it('instructFor 는 면 마크를 새 판으로 바꿈', async () => {
    const { s, rec } = await setup()
    const next = await instructFor(s, makeFakeAdapter({ delayMs: 0 }), (await s.getBrand(rec.id))!, '색을 바꿔')
    expect(next.versionId).not.toBe(rec.versionId)
    expect(next.mark?.kind).toBe('shapes')
    expect((next.mark as { id?: string }).id).not.toBe(FIXED_V2[0].id)
  })
  it('reviewFor 는 면 마크를 고친 안으로 바꾸고 기록을 남김', async () => {
    const { s, rec } = await setup()
    const { kind: _k, id: _i, ...fixed } = FIXED_V2[2]
    let round = 0
    const ai = makeLocalAdapter(async () => (round++ === 0 ? JSON.stringify({ found: ['얇음'], mark: fixed }) : '{"found":[]}'))
    const out = await reviewFor(s, ai, (await s.getBrand(rec.id))!, async () => ['x', 'y'])
    expect(out.reviews).toHaveLength(2)
    expect(out.reviews[0].fixed).toBe(true)
    expect(out.rec.mark?.kind).toBe('shapes')
    expect((out.rec.mark as { id?: string }).id).toContain('-r1')
  })
})
