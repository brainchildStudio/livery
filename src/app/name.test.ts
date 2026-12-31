/// <reference types="node" />
// 한글 이름(로고 글꼴, 파일 이름), 강조색, 언어 순서, 그릴 수 없는 글자, 도중에 바꾼 이름
import { readFileSync } from 'node:fs'
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LIBRARY_V2 } from '../library/index.ts'
import { accentOf, SAMPLES } from '../engine/brand.ts'
import { accentMeetsSecondary } from '../engine/check-v2.ts'
import { kitFolder, kitRoot } from '../engine/files.ts'
import { cleanText, clampText, drawable, inkOf, setGlyphFont } from '../engine/glyph.ts'
import { markReport } from '../engine/mark-check.ts'
import { missingIn, nameOutline, NoGlyphError, needsPretendard, outlineText } from '../engine/outline.ts'
import { parse } from '../engine/ot.ts'
import { makeLocalAdapter } from './ai.ts'
import { FIXED_MARKS, FIXED_V2 } from './ai-samples.ts'
import { SERVICE } from './brand-meta.ts'
import { brandChecks, failText } from './checks.ts'
import { createBrand, editBrand, instructFor, pickProposal, proposeFor, reviewFor } from './flow.ts'
import { geistSemiBoldBytes } from './fonts.ts'
import { cookieLang, langCookie, pickLang } from './i18n.ts'
import { followName, newBrand, slugify, toEngine } from './model.ts'
import { openStore } from './store.ts'

const bytes = (p: string): ArrayBuffer => {
  const b = readFileSync(new URL(`../../node_modules/${p}`, import.meta.url))
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
}
const geist = bytes('geist/dist/fonts/geist-sans/Geist-SemiBold.ttf')
const pretendard = bytes('pretendard/dist/public/static/Pretendard-Bold.otf')

describe('로고 이름 글꼴', () => {
  it('Geist 에 없는 글자가 있으면 이름 전체를 Pretendard 로 그림', () => {
    for (const name of ['달빵', '달 Bakery', '달빵'.normalize('NFD')]) expect(needsPretendard(geist, name)).toBe(true)
    expect(nameOutline(geist, pretendard, '달 Bakery', 100, 0)).toEqual(outlineText(pretendard, '달 Bakery', 100, 0))
  })
  it('영문 이름은 Geist 그대로', () => {
    for (const name of ['Mossgrain', 'Fish & Chips 2']) expect(needsPretendard(geist, name)).toBe(false)
    expect(nameOutline(geist, undefined, 'Mossgrain', 100, -2)).toEqual(outlineText(geist, 'Mossgrain', 100, -2))
  })
  it('Pretendard 가 필요한데 없으면 네모를 그리지 않고 알림', () => {
    expect(() => nameOutline(geist, undefined, '달빵', 100, 0)).toThrow('Pretendard')
  })
})

describe('한글 이름의 파일 이름', () => {
  it('zip 파일 이름에 이름이 남고, 안쪽 폴더는 ASCII', () => {
    const b = { ...SAMPLES[0], slug: slugify('달빵 Bakery') }
    expect(kitRoot(b)).toBe('달빵-bakery-brand-kit')
    expect(kitFolder(b)).toBe('brand-kit')
  })
  it('영문 이름은 전과 같음', () => {
    expect(slugify('  Moss Grain & Co. ')).toBe('moss-grain-co')
    const b = { ...SAMPLES[0], slug: 'mossgrain' }
    expect(kitFolder(b)).toBe('mossgrain-brand-kit')
    expect(kitRoot(b)).toBe('mossgrain-brand-kit')
  })
})

describe('강조색', () => {
  const colors = { primary: '#3c3adf', secondary: '#a2a1f7', ink: '#10101e', paper: '#f1f1f8' }
  it('정하지 않으면 보조색, 직접 고른 색은 유지', () => {
    expect(accentOf(colors)).toBe('#a2a1f7')
    expect(accentOf({ ...colors, accent: '#3ce137' })).toBe('#3ce137')
  })
})

describe('언어 순서', () => {
  it('?lang=, 저장값, 브라우저 언어 순서', () => {
    expect(pickLang('?lang=en', 'ko', 'ko-KR')).toBe('en')
    expect(pickLang('', 'ko', 'en-US')).toBe('ko')
    expect(pickLang('?lang=xx', null, 'ko-KR')).toBe('ko')
    expect(pickLang('', null, 'fr-FR')).toBe('en')
  })
})

const wordmark = (name: string, text = name) => ({ ...newBrand(name, ''), mark: { kind: 'wordmark' as const, text, font: 'geist' as const } })

describe('로고 글꼴에 없는 글자', () => {
  setGlyphFont('geist', geist)
  setGlyphFont('pretendard', pretendard)

  it('없는 글자를 찾고, 로고에는 네모 대신 뺀 글을 그림', () => {
    expect(missingIn(parse(geist), 'Moss 🌱')).toEqual(['🌱'])
    expect(missingIn(parse(pretendard), '月餠 달')).toEqual(['月', '餠'])
    expect(nameOutline(geist, undefined, 'Moss 🌱', 100, 0)).toEqual(outlineText(geist, 'Moss', 100, 0))
  })
  it('남는 글자가 없으면 이유를 담은 오류', () => {
    expect(() => nameOutline(geist, pretendard, '月餠', 100, 0)).toThrow(NoGlyphError)
    let caught: unknown
    try { nameOutline(geist, pretendard, '月餠', 100, 0) } catch (e) { caught = e }
    expect(failText(caught)).toBe('로고 글꼴로 그릴 글자가 이름에 없음: 月 餠')
  })
  it('점검에 알림', () => {
    expect(brandChecks(wordmark('Moss 🌱', 'Moss'), ['🌱'])).toContain('로고 글꼴에 없는 글자: 🌱')
  })
})

describe('안 보이는 글자와 그릴 수 없는 심볼', () => {
  it('이름과 심볼 글자에서 빼고, 이모지를 잇는 U+200D 는 남김', () => {
    expect(cleanText('a\u3164\u200Bb\u115F\u1160\uFFA0\u200Dc')).toBe('abc')
    const family = '\u{1F468}\u200D\u{1F469}'
    expect(cleanText(family)).toBe(family)
    expect(newBrand('\u3164Moss\u200B', '').name).toBe('Moss')
    expect(clampText('monogram', '\u3164')).toBe('')
  })
  it('저장된 글자가 안 보여도 던지지 않고, 지울 수 있게 빈 모양', () => {
    for (const text of ['\u3164', '\u200B', '月']) {
      expect(inkOf({ kind: 'monogram', text, font: 'geist' }).paths).toEqual([])
      expect(inkOf({ kind: 'wordmark', text, font: 'geist' }).paths).toEqual([])
      expect(inkOf({ kind: 'emblem', text, font: 'geist', ring: 'thin' }).paths).toHaveLength(1)
      expect(markReport({ kind: 'monogram', text, font: 'geist' }).errors).toContain('심볼에 그릴 수 있는 글자가 없음')
      expect(drawable({ kind: 'monogram', text, font: 'geist' })).toBe(false)
    }
    expect(drawable({ kind: 'monogram', text: '달', font: 'geist' })).toBe(true)
    expect(toEngine(wordmark('\u200BMoss'))?.name).toBe('Moss')
  })
})

describe('NFC', () => {
  it('풀어쓴 한글(NFD)은 이름과 심볼 글자에서 한 음절로 모음', async () => {
    const nfd = '달빵'.normalize('NFD')
    expect(cleanText(nfd)).toBe('달빵')
    expect(clampText('monogram', nfd)).toBe('달')
    const s = await openStore(`${SERVICE.dbName}-name-nfc`)
    expect((await createBrand(s, nfd, '')).name).toBe('달빵')
  })
})

describe('AI 가 도는 동안 바꾼 이름', () => {
  const reply = (i: number) => JSON.stringify({ marks: [{ reason: FIXED_MARKS[i].reason, strokes: FIXED_MARKS[i].strokes }] })
  const setup = async (n: string) => {
    const s = await openStore(`${SERVICE.dbName}-name-${n}`)
    const made = await createBrand(s, '옛 이름', '옛 설명')
    const rec = await pickProposal(s, made, (await proposeFor(s, makeLocalAdapter(async () => reply(0)), made))[0])
    return { s, rec }
  }
  const slow = (during: () => Promise<unknown>, answer: string) => makeLocalAdapter(async () => { await during(); return answer })

  it('지시: 새 이름과 설명이 남고 심볼만 바뀜', async () => {
    const { s, rec } = await setup('ins')
    const ai = slow(() => editBrand(s, rec, { name: '새 이름', line: '새 설명' }), JSON.stringify({ strokes: FIXED_MARKS[1].strokes }))
    const out = await instructFor(s, ai, rec, '더 둥글게')
    expect([out.name, out.line]).toEqual(['새 이름', '새 설명'])
  })
  it('AI 고치기: 고친 것이 있을 때와 없을 때 모두 새 이름', async () => {
    for (const [n, answer] of [['fix', JSON.stringify({ found: ['a'], strokes: FIXED_MARKS[1].strokes })], ['none', '{"found":[]}']]) {
      const { s, rec } = await setup(n)
      const out = await reviewFor(s, slow(() => editBrand(s, rec, { name: '새 이름' }), answer), rec, async () => [])
      expect(out.rec.name).toBe('새 이름')
    }
  })
  it('도는 동안 바꾼 심볼은 판으로 남음', async () => {
    const { s, rec } = await setup('keep')
    const word = { kind: 'monogram', text: 'A', font: 'geist' } as const
    const out = await instructFor(s, slow(() => editBrand(s, rec, { mark: word }), JSON.stringify({ strokes: FIXED_MARKS[1].strokes })), rec, '더 둥글게')
    expect(out.mark?.kind).toBe('strokes')
    expect((await s.listVersions(rec.id)).find((v) => v.note === 'AI 적용 전 자동 저장')?.snapshot.mark).toEqual(word)
  })
  it('도는 동안 지운 브랜드는 되살리지 않음', async () => {
    const { s, rec } = await setup('del')
    const ai = slow(() => s.deleteBrand(rec.id), JSON.stringify({ strokes: FIXED_MARKS[1].strokes }))
    await expect(instructFor(s, ai, rec, '더 둥글게')).rejects.toThrow('브랜드 없음')
    expect(await s.getBrand(rec.id)).toBeUndefined()
  })
})

describe('워드마크 글자와 이름', () => {
  it('옛 이름 그대로면 함께 바꾸고(16자 잘림 포함), 손으로 고친 글자는 둠', () => {
    expect(followName(wordmark('Moss').mark, 'Moss', 'Fern')).toMatchObject({ text: 'Fern' })
    const long = 'Mossgrain Bakery House'
    expect(followName(wordmark(long, clampText('wordmark', long)).mark, long, 'Fern')).toMatchObject({ text: 'Fern' })
    expect(followName(wordmark('Moss', 'MG').mark, 'Moss', 'Fern')).toMatchObject({ text: 'MG' })
  })
  it('이름과 다르거나 잘리면 남은 점검에 넣음', () => {
    expect(brandChecks(wordmark('Fern', 'Moss'))).toContain('워드마크 글자가 이름과 다름: Moss')
    expect(brandChecks(wordmark('Mossgrain Bakery House'))).toContain('워드마크 글자가 16자에서 잘림: Mossgrain Bakery')
    expect(brandChecks(wordmark('Moss')).join()).not.toContain('워드마크')
  })
})

describe('글꼴 다시 읽기', () => {
  afterEach(() => { vi.unstubAllGlobals() })
  it('한 번 실패해도(끊김, 404) 다음에 다시 읽음', async () => {
    const answers = [
      () => Promise.reject(new TypeError('offline')),
      async () => ({ ok: false, status: 404 }),
      async () => ({ ok: true, arrayBuffer: async () => geist }),
    ]
    let calls = 0
    vi.stubGlobal('fetch', () => answers[calls++]())
    await expect(geistSemiBoldBytes()).rejects.toThrow('offline')
    await expect(geistSemiBoldBytes()).rejects.toThrow('404')
    await expect(geistSemiBoldBytes()).resolves.toBe(geist)
    await expect(geistSemiBoldBytes()).resolves.toBe(geist)
    expect(calls).toBe(3)
  })
})

describe('보조색과 강조색', () => {
  it('내장 심볼과 AI 예시는 두 색 면이 맞닿지 않음', () => {
    const marks = [...LIBRARY_V2.map((l) => l.mark), ...FIXED_V2]
    expect(marks.length).toBeGreaterThan(30)
    expect(marks.filter((m) => accentMeetsSecondary(m)).map((m) => m.id)).toEqual([])
  })
})

describe('긴 이름, 언어 쿠키', () => {
  it('slug 는 40자까지, 저장된 긴 이름도 로고·킷에서는 40자까지', () => {
    const long = 'ab '.repeat(60)
    expect(slugify(long).length).toBeLessThanOrEqual(40)
    expect(toEngine(wordmark(long))?.name).toHaveLength(40)
  })
  it('랜딩과 앱이 함께 읽는 쿠키', () => {
    expect(langCookie('en', 'app.livery.brainchild.studio')).toContain('Domain=livery.brainchild.studio')
    expect(langCookie('en', 'livery.brainchild.studio')).toContain('Domain=livery.brainchild.studio')
    expect(langCookie('en', 'localhost')).not.toContain('Domain')
    expect(cookieLang('a=1; livery_lang=en; b=2')).toBe('en')
    expect(cookieLang('a=1')).toBeNull()
  })
})
