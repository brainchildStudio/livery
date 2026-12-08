/// <reference types="node" />
import { strokesOf } from '../engine/mark.ts'
import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { PROPOSE_COUNT, makeLocalAdapter } from './ai.ts'
import { FIXED_MARKS } from './ai-samples.ts'
import { extractMarks, extractReview, jsonCandidates, manualPrompt, proposePrompt, reviewPrompt } from './ai-prompt.ts'
import { exportBackup, importBackup, parseBackup } from './backup.ts'
import { createBrand, editBrand, importProposals, pickProposal, proposeFor, reviewFor, saveVersion } from './flow.ts'
import { SERVICE } from './brand-meta.ts'
import { openStore } from './store.ts'
import type { Mark } from '../engine/stroke.ts'

const good = FIXED_MARKS.slice(0, 5) // 검사 통과하는 손으로 쓴 안 5개
const squished: Mark = { id: 'sq', reason: '뭉개짐', strokes: [{ start: [4, 10], ops: [['L', 50, 10]] }, { start: [4, 17], ops: [['L', 50, 17]] }] }
const reply = (marks: Mark[]) => JSON.stringify({ marks: marks.map((m) => ({ reason: m.reason, strokes: m.strokes })) })
let n = 0
const fresh = () => openStore(`${SERVICE.dbName}-ai-${++n}`)

describe('JSON 뽑기', () => {
  it('코드 펜스·앞뒤 설명·문자열 속 괄호를 견딤', () => {
    const body = `{"marks":[{"reason":"괄호 } 가 들어간 이유 ]","strokes":[{"start":[4,52],"ops":[["L",4,40]]}]}]}`
    for (const text of [body, `알겠습니다.\n\`\`\`json\n${body}\n\`\`\`\n끝`, `Here you go: ${body} hope it helps {not json}`]) {
      const m = extractMarks(text)
      expect(m).toHaveLength(1)
      expect(m[0].reason).toContain('괄호')
    }
  })
  it('배열·단일 객체 모양도 받고, 모양이 틀리거나 숫자가 아니면 버림', () => {
    const one = { reason: 'r', strokes: [{ start: [1, 1], ops: [['L', 2, 2]] }] }
    expect(extractMarks(JSON.stringify([one, one]))).toHaveLength(2)
    expect(extractMarks(JSON.stringify(one))).toHaveLength(1)
    expect(extractMarks('이건 JSON 이 아님')).toEqual([])
    expect(extractMarks(JSON.stringify({ marks: [{ reason: 'x', strokes: 'no' }] }))).toEqual([])
    expect(extractMarks(JSON.stringify({ marks: [{ reason: 'x', strokes: [{ start: ['a', 1], ops: [['L', 2, 2]] }] }] }))).toEqual([])
    expect(extractMarks(JSON.stringify({ marks: [{ reason: 'x', strokes: [{ start: [1, 1], ops: [['L', 2]] }] }] }))).toEqual([])
  })
  it('검토 답: found 만, found + strokes', () => {
    expect(extractReview('{"found":["뭉개짐"]}')).toEqual({ found: ['뭉개짐'] })
    const r = extractReview('```json\n{"found":["a"],"strokes":[{"start":[1,1],"ops":[["L",9,9]]}]}\n```')
    expect(r?.strokes).toHaveLength(1)
    expect(extractReview('몰라요')).toBeNull()
    expect(jsonCandidates('{"a":1} [2]')).toHaveLength(2)
  })
  it('프롬프트: 격자·형식·우리 예시 포함, 이미지 안내', () => {
    const p = proposePrompt({ name: 'A', line: 'b' }, 3, 'x')
    expect(p).toContain('56 x 56'); expect(p).toContain('"strokes"'); expect(p).toContain('Return exactly 3')
    expect(p).toContain('"start":[22,6]') // 엔진 샘플 Livery
    expect(p).toContain('"start":[0,3]') // 하네스 v2 MARKS a
    expect(manualPrompt({ name: 'A', line: '' })).toContain('exactly 6')
    expect(reviewPrompt(good[0], 0)).toContain('32px')
  })
})

describe('로컬 어댑터 propose', () => {
  it('3개씩 두 번 불러 6칸을 채우고, 도착할 때마다 알림', async () => {
    const prompts: string[] = []
    const answers = [reply(good.slice(0, 3)), reply(good.slice(3, 5)), reply([good[4]])] // 3개, 2개, 모자란 1개
    const seen: number[] = []
    const ai = makeLocalAdapter(async ({ prompt }) => answers[prompts.push(prompt) - 1])
    const list = await ai.propose({ name: 'X', line: 'y' }, (_c, i) => seen.push(i))
    expect(list).toHaveLength(PROPOSE_COUNT)
    expect(prompts).toHaveLength(3)
    expect(prompts[2]).toContain('Return exactly 1 marks')
    expect(seen).toEqual([0, 1, 2, 3, 4, 5])
  })
  it('검사 탈락 안은 이유와 함께 남김(재시도 대상 아님)', async () => {
    const ai = makeLocalAdapter(async () => reply([good[0], squished, good[1]]))
    const list = await ai.propose({ name: 'X', line: '' })
    expect(list).toHaveLength(6)
    const bad = list.filter((c) => c.errors.length)
    expect(bad.length).toBeGreaterThan(0)
    expect(bad[0].errors[0]).toContain('뭉개')
  })
  it('재시도는 최대 한 번, 그래도 모자라면 있는 만큼만', async () => {
    let calls = 0
    const ai = makeLocalAdapter(async () => { calls++; return calls <= 2 ? reply([good[0]]) : '읽을 수 없는 답' })
    const list = await ai.propose({ name: 'X', line: '' })
    expect(calls).toBe(3)
    expect(list).toHaveLength(2)
  })
  it('두 번 다 실패하면 오류를 올림', async () => {
    const ai = makeLocalAdapter(async () => { throw new Error('브리지에 연결되지 않음') })
    await expect(ai.propose({ name: 'X', line: '' })).rejects.toThrow('브리지')
  })
})

describe('vary·review', () => {
  it('vary 는 4안, 축을 주면 프롬프트에 반영', async () => {
    const prompts: string[] = []
    const ai = makeLocalAdapter(async ({ prompt }) => { prompts.push(prompt); return reply(good.slice(0, 4)) })
    expect(await ai.vary(good[0])).toHaveLength(4)
    expect(await ai.vary(good[0], 'slant')).toHaveLength(4)
    expect(prompts[0]).toContain('one per axis'); expect(prompts[1]).toContain('slant:')
    await expect(makeLocalAdapter(async () => 'x').vary(good[0])).rejects.toThrow()
  })
  it('review: 이미지를 함께 보내고 고친 획을 돌려줌', async () => {
    let got: string[] | undefined
    const ai = makeLocalAdapter(async ({ images }) => { got = images; return JSON.stringify({ found: ['틈 좁음'], strokes: good[1].strokes }) })
    const r = await ai.review(good[0], ['data:image/png;base64,AAAA', 'data:image/png;base64,BBBB'], 0)
    expect(got).toHaveLength(2); expect(r.found).toEqual(['틈 좁음']); expect(r.mark?.strokes).toEqual(good[1].strokes)
  })
})

describe('흐름: AI 고치기·붙여 넣기', () => {
  it('reviewFor: 최대 두 번, 초안 -> 고침 기록이 판에 붙고 마크가 바뀜', async () => {
    const s = await fresh()
    let rec = await createBrand(s, 'R', '')
    const ai = makeLocalAdapter(async () => reply([good[0]]))
    const list = await proposeFor(s, ai, rec)
    rec = await pickProposal(s, rec, list[0])
    let calls = 0
    const rv = makeLocalAdapter(async () => { calls++; return JSON.stringify({ found: [`문제 ${calls}`], strokes: good[calls].strokes }) })
    const out = await reviewFor(s, rv, rec, async () => ['x', 'y'])
    expect(calls).toBe(2) // 상한
    expect(out.reviews.map((r) => [r.round, r.fixed])).toEqual([[0, true], [1, true]])
    expect(strokesOf(out.rec.mark)?.strokes).toEqual(good[2].strokes)
    const v = await s.getVersion(out.rec.versionId!)
    expect(v?.by).toBe('ai'); expect(v?.reviews).toHaveLength(2)
  })
  it('reviewFor: 고칠 것이 없으면 판을 만들지 않음 / 고친 안이 탈락하면 적용 안 함', async () => {
    const s = await fresh()
    let rec = await createBrand(s, 'R2', '')
    rec = await pickProposal(s, rec, (await proposeFor(s, makeLocalAdapter(async () => reply([good[0]])), rec))[0])
    const before = rec.versionId
    const none = await reviewFor(s, makeLocalAdapter(async () => '{"found":[]}'), rec, async () => [])
    expect(none.rec.versionId).toBe(before); expect(none.reviews).toHaveLength(1)
    const bad = await reviewFor(s, makeLocalAdapter(async () => JSON.stringify({ found: ['a'], strokes: squished.strokes })), rec, async () => [])
    expect(bad.rec.versionId).toBe(before); expect(bad.reviews[0].fixed).toBe(false); expect(bad.reviews[0].found.join()).toContain('탈락')
  })
  it('붙여 넣은 글에서 안을 만들고, 못 읽으면 오류', async () => {
    const s = await fresh()
    const rec = await createBrand(s, 'P', '')
    const list = await importProposals(s, rec, `답입니다\n\`\`\`json\n${reply(good.slice(0, 3))}\n\`\`\``)
    expect(list).toHaveLength(3)
    expect(await s.listProposals(rec.id)).toHaveLength(3)
    await expect(importProposals(s, rec, '아무 글')).rejects.toThrow('읽지 못함')
  })
})

describe('백업', () => {
  it('내보내기 -> 비우기 -> 가져오기 왕복', async () => {
    const s = await fresh()
    let rec = await createBrand(s, 'Round', '왕복')
    const list = await proposeFor(s, makeLocalAdapter(async () => reply(good.slice(0, 3))), rec)
    rec = await pickProposal(s, rec, list[0])
    rec = await editBrand(s, rec, { finish: 'glass' })
    await saveVersion(s, rec.id, 'me', '저장')
    const text = JSON.stringify(await exportBackup(s))
    await s.clearAll()
    expect(await s.listBrands()).toHaveLength(0)
    const r = await importBackup(s, parseBackup(text))
    expect(r.brands).toBe(1)
    const back = await s.getBrand(rec.id)
    expect(back?.finish).toBe('glass'); expect(strokesOf(back?.mark ?? null)?.strokes).toEqual(list[0].mark.strokes)
    expect((await s.listVersions(rec.id)).length).toBe(2)
    expect((await s.listProposals(rec.id)).length).toBe(list.length)
    expect(JSON.stringify(await exportBackup(s))).toContain('"Round"')
  })
  it('깨진 백업은 거절', () => {
    expect(() => parseBackup('not json')).toThrow('JSON')
    expect(() => parseBackup('{"app":"other"}')).toThrow('Livery')
    expect(() => parseBackup('{"app":"livery","version":2}')).toThrow('버전')
    expect(() => parseBackup('{"app":"livery","version":1,"brands":[{"id":1}],"proposals":[],"versions":[]}')).toThrow('깨짐')
  })
})
