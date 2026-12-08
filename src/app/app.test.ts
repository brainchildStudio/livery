/// <reference types="node" />
import { strokesOf } from '../engine/mark.ts'
import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { kitPaths } from '../engine/files.ts'
import { validateMark } from '../engine/stroke.ts'
import { zipList } from '../engine/zip.ts'
import { makeFakeAdapter, variants } from './ai.ts'
import { FIXED_MARKS } from './ai-samples.ts'
import { SERVICE } from './brand-meta.ts'
import { brandChecks } from './checks.ts'
import { createBrand, editBrand, isDirty, openSample, pickProposal, proposeFor, restoreVersion, revert, saveVersion, varyFor } from './flow.ts'
import { packKit, KIT_PDF } from './kit-build.ts'
import { toEngine } from './model.ts'
import { openStore } from './store.ts'

let n = 0
const fresh = () => openStore(`${SERVICE.dbName}-test-${++n}`)
const ai = makeFakeAdapter({ delayMs: 0 })

describe('저장소', () => {
  it('브랜드·제안·판을 저장하고 다시 읽음', async () => {
    const s = await fresh()
    const a = await createBrand(s, 'Alpha', '첫 브랜드')
    await new Promise((r) => setTimeout(r, 2))
    const b = await createBrand(s, 'Beta', '')
    expect((await s.listBrands()).map((x) => x.name)).toEqual(['Beta', 'Alpha']) // 고친 날 최신순
    expect((await s.getBrand(a.id))?.line).toBe('첫 브랜드')
    await proposeFor(s, ai, a)
    expect(await s.listProposals(a.id)).toHaveLength(6)
    await s.deleteBrand(a.id)
    expect(await s.getBrand(a.id)).toBeUndefined()
    expect(await s.listProposals(a.id)).toHaveLength(0)
    expect(await s.getBrand(b.id)).toBeDefined()
  })
})

describe('가짜 AI 어댑터', () => {
  it('손으로 쓴 6안: 5안 통과, 1안 검사 탈락', async () => {
    const seen: number[] = []
    const got = await ai.propose({ name: 'X', line: '' }, (_c, i) => seen.push(i))
    expect(got).toHaveLength(6)
    expect(seen).toEqual([0, 1, 2, 3, 4, 5]) // 한 칸씩 도착
    expect(got.filter((c) => c.errors.length)).toHaveLength(1)
    expect(got.find((c) => c.errors.length)?.errors[0]).toMatch(/뭉개/)
    for (const m of FIXED_MARKS.slice(0, 5)) expect(validateMark(m.strokes).errors, m.id).toEqual([])
  })
  it('vary 는 굵기·끝·기울기·닫힘 4개를 돌려줌', async () => {
    const got = await ai.vary(FIXED_MARKS[1])
    expect(got).toHaveLength(4)
    expect(variants(FIXED_MARKS[1]).map((v) => v.axis)).toEqual(['weight', 'cap', 'slant', 'close'])
  })
  it('review 는 고칠 것을 찾지 않음', async () => {
    expect(await ai.review(FIXED_MARKS[0], [])).toEqual({ found: [] })
  })
})

describe('흐름: 새 브랜드 -> 6안 -> 고르기 -> 속성 -> 판', () => {
  it('끝까지 이어지고 킷 파일 목록이 plan 5절과 맞음', async () => {
    const s = await fresh()
    let rec = await createBrand(s, 'Pellam', '식물 일지')
    expect(toEngine(rec)).toBeNull() // 심볼 고르기 전
    const list = await proposeFor(s, ai, rec)
    const bad = list.find((p) => p.errors.length)!
    await expect(pickProposal(s, rec, bad)).rejects.toThrow() // 탈락 안은 못 고름
    rec = await pickProposal(s, rec, list[0])
    expect(strokesOf(rec.mark)?.id).toBe('stairs')
    rec = await pickProposal(s, rec, list[1]) // 둘째 안은 면(v2)
    expect(rec.mark).toMatchObject({ kind: 'shapes', id: 'leaf-cross' })
    rec = await pickProposal(s, rec, list[0])
    expect(rec.versionId).not.toBeNull()
    rec = await editBrand(s, rec, { finish: 'glass', colors: { ...rec.colors, primary: '#3a73ff' } })
    expect(await isDirty(s, rec)).toBe(true)
    const eb = toEngine(rec)!
    expect(eb.finish).toBe('glass')
    // 브라우저 밖이라 렌더는 못 하므로 경로만 채운 가짜 파일로 묶음을 확인(실제 킷은 Playwright 흐름에서 확인)
    const files = Object.fromEntries(kitPaths().filter((p) => p !== KIT_PDF).map((p) => [p, p]))
    files['__guide-pdf.html'] = '<html/>'
    const { zip, count, missing } = packKit(eb, files)
    expect(count).toBe(33)
    expect(missing).toEqual([KIT_PDF]) // 브라우저에서는 PDF 만 빠짐(가이드 화면에서 인쇄)
    expect(zipList(zip)).toHaveLength(33)
    expect(zipList(zip)[0].startsWith('pellam-brand-kit/')).toBe(true)
  })

  it('판 저장과 한 단계 되돌리기', async () => {
    const s = await fresh()
    let rec = await createBrand(s, 'Tide', '')
    const list = await proposeFor(s, ai, rec)
    rec = await pickProposal(s, rec, list[1])
    const v1 = rec.versionId!
    rec = await editBrand(s, rec, { finish: 'satin' })
    rec = await revert(s, rec) // 저장 안 한 변경은 마지막 판으로
    expect(rec.finish).toBe('clay'); expect(rec.versionId).toBe(v1)
    rec = await editBrand(s, rec, { finish: 'glaze' })
    rec = await saveVersion(s, rec.id, 'me', '유약')
    expect(rec.versionId).not.toBe(v1)
    rec = await revert(s, rec) // 깨끗하면 부모 판으로
    expect(rec.finish).toBe('clay'); expect(rec.versionId).toBe(v1)
    const old = (await s.listVersions(rec.id)).find((v) => v.note === '유약')!
    rec = await restoreVersion(s, rec, old)
    expect(rec.finish).toBe('glaze')
  })

  it('변형 4안을 저장하고 예시 셋을 열 수 있음', async () => {
    const s = await fresh()
    const rec = (await openSample(s, 'pellam'))!
    expect(strokesOf(rec.mark)?.id).toBe('pellam-p')
    expect((await s.listVersions(rec.id))).toHaveLength(1)
    const v = await varyFor(s, ai, rec)
    expect(v.map((p) => p.kind)).toEqual(['vary', 'vary', 'vary', 'vary'])
    expect(await openSample(s, 'nope')).toBeNull()
  })
})

describe('남은 점검', () => {
  it('샘플은 점검이 없고, 대비가 낮은 색은 점검으로 셈', async () => {
    const s = await fresh()
    const rec = (await openSample(s, 'livery'))!
    expect(brandChecks(rec)).toEqual([])
    const low = await editBrand(s, rec, { colors: { ...rec.colors, ink: '#f7f1f3' } })
    expect(brandChecks(low).length).toBeGreaterThan(0)
  })
})
