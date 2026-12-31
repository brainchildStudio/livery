/// <reference types="node" />
import { strokesOf } from '../engine/mark.ts'
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeLocalAdapter } from './ai.ts'
import { FIXED_MARKS } from './ai-samples.ts'
import { instructPrompt, proposePrompt } from './ai-prompt.ts'
import { createBrand, instructFor, pickProposal, proposeFor, rerollSlot } from './flow.ts'
import { SERVICE } from './brand-meta.ts'
import { getAdapter } from './session.ts'
import { takeJob, type Job } from './resume.ts'
import { openStore } from './store.ts'
import type { Mark } from '../engine/stroke.ts'

const good = FIXED_MARKS.slice(0, 5)
const squished: Mark = { id: 'sq', reason: '뭉개짐', strokes: [{ start: [4, 10], ops: [['L', 50, 10]] }, { start: [4, 17], ops: [['L', 50, 17]] }] }
const reply = (marks: Mark[]) => JSON.stringify({ marks: marks.map((m) => ({ reason: m.reason, strokes: m.strokes })) })
let n = 0
const fresh = () => openStore(`${SERVICE.dbName}-m2b-${++n}`)

describe('프롬프트: 흔한 아이콘 피하기', () => {
  it('금지 목록과 서로 다른 방향 규칙이 들어가고, 좋은 예는 우리 심볼뿐', () => {
    const p = proposePrompt({ name: 'Switchly', line: '스마트홈' }, 3, 'x')
    expect(p).toContain('Do NOT draw common UI icons')
    expect(p).toContain('power button')
    expect(p).toContain('clearly different directions')
    expect(p).toContain('"start":[22,6]') // 우리 심볼
  })
})

describe('F12 이어 가기 상태 흐름', () => {
  afterEach(() => { vi.unstubAllGlobals() })
  it('takeJob: 연결 전에는 맡겨 두고, 연결되면 한 번만 꺼냄', () => {
    const job: Job = { kind: 'propose' }
    expect(takeJob(job, false)).toEqual({ run: null, parked: job })
    expect(takeJob(null, true)).toEqual({ run: null, parked: null })
    const first = takeJob(job, true)
    expect(first).toEqual({ run: job, parked: null })
    expect(takeJob(first.parked, true).run).toBeNull() // 두 번 돌지 않음
  })
  it('브리지 꺼짐 -> getAdapter null(시트가 뜸) -> 켜짐 -> 어댑터가 생겨 맡긴 일을 돌림', async () => {
    const on = { ok: true, busy: 0, agents: { claude: { installed: true, version: '1', models: [] }, codex: { installed: false, version: null, models: [] } } }
    let up = false, token = '', calls = 0
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'livery:bridge-token' && token) || null, setItem() {}, removeItem() {} })
    vi.stubGlobal('fetch', async (url: string) => {
      calls++
      if (!up) throw new TypeError('connection refused')
      if (String(url).endsWith('/status')) return { ok: true, json: async () => on }
      return { ok: true, json: async () => ({ text: reply([good[0]]) }) }
    })
    let parked: Job | null = null
    expect(await getAdapter()).toBeNull()
    parked = { kind: 'propose' } // 편집기가 맡겨 둠
    expect(takeJob(parked, false).run).toBeNull()
    up = true // 6초 폴링이 켜짐을 봄
    expect(await getAdapter()).toBeNull()
    expect(calls).toBe(0) // 연결 코드가 없으면 내 컴퓨터를 조회하지 않음
    token = 'code'
    const ai = await getAdapter()
    expect(ai).not.toBeNull()
    const step = takeJob(parked, true)
    expect(step.run).toEqual({ kind: 'propose' })
    const list = await ai!.propose({ name: 'X', line: '' })
    expect(list.length).toBeGreaterThan(0)
  })
})

describe('탈락 칸만 다시', () => {
  it('탈락 칸 하나만 같은 자리에서 바뀌고 나머지는 그대로, 저장됨', async () => {
    const s = await fresh()
    const rec = await createBrand(s, 'Again', '한 줄')
    const first = makeLocalAdapter(async () => reply([good[0], squished, good[1]]))
    const list = await proposeFor(s, first, rec)
    const badAt = list.findIndex((p) => p.errors.length)
    expect(badAt).toBeGreaterThan(-1)
    const prompts: string[] = []
    const again = makeLocalAdapter(async ({ prompt }) => { prompts.push(prompt); return reply([good[3]]) })
    const next = await rerollSlot(s, again, rec, list, list[badAt].id)
    expect(prompts).toHaveLength(1) // 호출은 한 번
    expect(prompts[0]).toContain('Return exactly 1 marks')
    expect(prompts[0]).toContain(list[badAt].errors[0]) // 탈락 이유를 피하게 알려 줌
    expect(next).toHaveLength(list.length)
    expect(next[badAt].id).toBe(list[badAt].id)
    expect(next[badAt].errors).toEqual([])
    expect(next[badAt].mark.strokes).toEqual(good[3].strokes)
    next.forEach((p, i) => { if (i !== badAt) expect(p).toEqual(list[i]) })
    const saved = (await s.listProposals(rec.id)).find((p) => p.id === list[badAt].id)
    expect(saved?.errors).toEqual([])
  })
  it('통과한 칸에는 아무것도 안 하고, 또 탈락하면 이유만 바뀜', async () => {
    const s = await fresh()
    const rec = await createBrand(s, 'Again2', '')
    const list = await proposeFor(s, makeLocalAdapter(async () => reply([good[0], squished])), rec)
    let called = 0
    const ai = makeLocalAdapter(async () => { called++; return reply([squished]) })
    const okId = list.find((p) => !p.errors.length)!.id
    expect(await rerollSlot(s, ai, rec, list, okId)).toBe(list)
    expect(called).toBe(0)
    const badId = list.find((p) => p.errors.length)!.id
    const next = await rerollSlot(s, ai, rec, list, badId)
    expect(called).toBe(1)
    expect(next.find((p) => p.id === badId)?.errors.length).toBeGreaterThan(0)
  })
  it('AI 답을 못 읽으면 오류를 올리고 목록은 그대로', async () => {
    const s = await fresh()
    const rec = await createBrand(s, 'Again3', '')
    const list = await proposeFor(s, makeLocalAdapter(async () => reply([squished])), rec)
    await expect(rerollSlot(s, makeLocalAdapter(async () => '읽을 수 없음'), rec, list, list[0].id)).rejects.toThrow('읽지 못함')
  })
})

describe('AI 탭 지시 한 줄', () => {
  it('지시가 프롬프트에 들어가고, 새 판(by ai, note 에 지시)으로 저장됨', async () => {
    const s = await fresh()
    let rec = await createBrand(s, 'Ins', '')
    rec = await pickProposal(s, rec, (await proposeFor(s, makeLocalAdapter(async () => reply([good[0]])), rec))[0])
    const before = rec.versionId
    const prompts: string[] = []
    const ai = makeLocalAdapter(async ({ prompt }) => { prompts.push(prompt); return reply([good[2]]) })
    const out = await instructFor(s, ai, rec, '  더 둥글게  ')
    expect(prompts[0]).toContain('"더 둥글게"')
    expect(prompts[0]).toContain(JSON.stringify(strokesOf(rec.mark)!.strokes))
    expect(strokesOf(out.mark)?.strokes).toEqual(good[2].strokes)
    expect(out.versionId).not.toBe(before)
    const v = await s.getVersion(out.versionId!)
    expect(v?.by).toBe('ai'); expect(v?.note).toBe('지시: 더 둥글게'); expect(v?.parent).toBe(before)
  })
  it('검사에서 탈락하면 적용하지 않고 오류, 빈 지시는 무시', async () => {
    const s = await fresh()
    let rec = await createBrand(s, 'Ins2', '')
    rec = await pickProposal(s, rec, (await proposeFor(s, makeLocalAdapter(async () => reply([good[0]])), rec))[0])
    await expect(instructFor(s, makeLocalAdapter(async () => reply([squished])), rec, '뭉개 줘')).rejects.toThrow('탈락')
    expect((await s.getBrand(rec.id))?.versionId).toBe(rec.versionId)
    expect(await instructFor(s, makeLocalAdapter(async () => { throw new Error('호출 안 됨') }), rec, '   ')).toBe(rec)
    expect(instructPrompt(good[0], 'x')).toContain('exactly 1 mark')
  })
})
