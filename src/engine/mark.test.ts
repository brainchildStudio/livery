/// <reference types="node" />
import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { SERVICE } from '../app/brand-meta.ts'
import { parseBackup } from '../app/backup.ts'
import { instructFor, isDirty, openSample, saveVersion, varyFor } from '../app/flow.ts'
import { makeFakeAdapter } from '../app/ai.ts'
import { normSnapshot } from '../app/model.ts'
import { openStore } from '../app/store.ts'
import { SAMPLES, type Brand } from './brand.ts'
import { brandJSON, kitPaths, readme } from './files.ts'
import { clampText, fontFor, GLYPH_LIMIT, graphemes, inkOf, setGlyphFont } from './glyph.ts'
import { readMark, type MarkSrc } from './mark.ts'
import { markReport, thinnest } from './mark-check.ts'
import { markSVG } from './mark-svg.ts'
import { cleanSvg, SvgReject, SVG_MAX_BYTES } from './svg-clean.ts'
import { faviconMark, faviconSVG, faviconSmallSVG, lockupSVG, symbolColor, wordmarkLockup } from './svg.ts'
import { outlineText } from './outline.ts'
import { symbolSVG } from './stroke.ts'

const bytes = (p: string) => { const b = readFileSync(new URL(p, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer }
const GEIST = bytes('../../node_modules/geist/dist/fonts/geist-sans/Geist-SemiBold.ttf')
beforeAll(() => { setGlyphFont('geist', GEIST); setGlyphFont('pretendard', bytes('../../node_modules/pretendard/dist/public/static/Pretendard-Bold.otf')) })

const ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M3 3h18v18H3z" fill="#e33"/><circle cx="12" cy="12" r="5" fill="#fff"/></svg>'
const mono: MarkSrc = { kind: 'monogram', text: 'M', font: 'geist' }
const emblem: MarkSrc = { kind: 'emblem', text: 'MO', font: 'geist', ring: 'bold' }
const word: MarkSrc = { kind: 'wordmark', text: 'Mochi', font: 'geist' }
const svgMark = (): MarkSrc => ({ kind: 'svg', name: 'icon.svg', svg: cleanSvg(ICON).svg })
const withMark = (mark: MarkSrc, name = 'Mochi'): Brand => ({ ...SAMPLES[0], name, mark })

describe('MarkSrc 읽기(옛 기록 이전)', () => {
  it('종류 없는 옛 마크는 획으로 읽음', () => {
    const old = { id: 'x', reason: 'r', strokes: SAMPLES[0].mark.strokes }
    const m = readMark(old)
    expect(m?.kind).toBe('strokes')
    expect(m && symbolSVG((m as { strokes: typeof old.strokes }).strokes, { color: '#000' })).toBe(symbolSVG(old.strokes, { color: '#000' }))
  })
  it('못 읽는 값은 null, 모르는 종류도 null', () => {
    expect(readMark(null)).toBeNull(); expect(readMark({ kind: 'x' })).toBeNull(); expect(readMark({ kind: 'monogram' })).toBeNull()
  })
  it('옛 스냅샷에 종류와 바탕이 채워지고 isDirty 가 안정적', async () => {
    const legacy = { mark: { id: 'a', reason: 'r', strokes: SAMPLES[0].mark.strokes }, colors: SAMPLES[0].colors, type: SAMPLES[0].type, finish: 'clay' as const }
    const n = normSnapshot(legacy as never) as { mark: MarkSrc; bg: unknown }
    expect(n.mark.kind).toBe('strokes'); expect(n.bg).toEqual({ kind: 'solid', grad: 'linear', angle: 135 })
    const s = await openStore(`${SERVICE.dbName}-mark-1`)
    const rec = (await openSample(s, SAMPLES[0].slug))!
    // 종류·바탕 없는 옛 판과 기록을 저장소에 직접 넣어도 읽을 때 이전됨
    const { bg: _b, ...oldRec } = rec; void _b
    await s.putBrand({ ...oldRec, mark: { id: 'a', reason: 'r', strokes: SAMPLES[0].mark.strokes } } as never)
    const back = (await s.getBrand(rec.id))!
    expect(back.mark?.kind).toBe('strokes'); expect(back.bg).toBeTruthy()
    const saved = await saveVersion(s, rec.id, 'me', 'v')
    expect(await isDirty(s, saved)).toBe(false)
  })
  it('백업을 읽을 때도 이전됨', () => {
    const old = { id: 'b1', name: 'N', line: '', field: '', mood: [], versionId: 'v1', createdAt: 1, updatedAt: 1, colors: SAMPLES[0].colors, type: SAMPLES[0].type, finish: 'clay', mark: { id: 'a', reason: 'r', strokes: SAMPLES[0].mark.strokes } }
    const v = { id: 'v1', brandId: 'b1', by: 'me', note: '', at: 1, snapshot: { mark: old.mark, colors: old.colors, type: old.type, finish: 'clay' } }
    const b = parseBackup(JSON.stringify({ app: 'livery', version: 1, exportedAt: 1, brands: [old], proposals: [], versions: [v] }))
    expect(b.brands[0].mark?.kind).toBe('strokes'); expect(b.versions[0].snapshot.mark?.kind).toBe('strokes'); expect(b.versions[0].snapshot.bg).toBeTruthy()
  })
  it('글자·SVG 심볼도 저장소에서 그대로 돌아옴', async () => {
    const s = await openStore(`${SERVICE.dbName}-mark-2`)
    const rec = (await openSample(s, SAMPLES[0].slug))!
    for (const m of [mono, emblem, word, svgMark()]) { await s.putBrand({ ...rec, mark: m }); expect((await s.getBrand(rec.id))?.mark).toEqual(m) }
  })
})

describe('markSVG 종류별', () => {
  it('획은 symbolSVG 와 바이트가 같음', () => {
    for (const b of SAMPLES) expect(markSVG(b.mark, { color: '#123', accent: '#456', gid: 'g' })).toBe(symbolSVG(b.mark.strokes, { color: '#123', accent: '#456', gid: 'g' }))
  })
  it('글자 세 종류는 윤곽선 path 로 그려지고 한 색', () => {
    for (const m of [mono, emblem, word]) {
      const svg = markSVG(m, { color: '#abcdef' })
      expect(svg).toMatch(/^<svg [^>]*viewBox="[-\d. ]+"/); expect(svg).toContain('<path d="M'); expect(svg).toContain('fill="#abcdef"'); expect(svg).not.toContain('<text')
    }
    expect(markSVG(emblem, { color: '#000' })).toContain('fill-rule="evenodd"')
  })
  it('올린 SVG 는 색을 바깥에서 받음(currentColor)', () => {
    const svg = markSVG(svgMark(), { color: '#0a0' })
    expect(svg).toContain('color="#0a0"'); expect(svg).toContain('currentColor'); expect(svg).not.toContain('#e33')
  })
  it('배경 상자 옵션이 붙음', () => {
    expect(markSVG(mono, { color: '#fff', bg: '#111', bgRadius: 0.2 })).toContain('rx=')
  })
  it('한글은 Pretendard 로 자동, 글자 수 한도에 맞춰 자름', () => {
    expect(fontFor('가', 'geist')).toBe('pretendard'); expect(fontFor('A', 'geist')).toBe('geist')
    expect(graphemes(clampText('emblem', 'ABCDE'))).toHaveLength(GLYPH_LIMIT.emblem)
    expect(clampText('monogram', '가나')).toBe('가')
    expect(inkOf({ kind: 'monogram', text: '가', font: 'geist' }).paths[0].d).toMatch(/^M/)
  })
  it('엠블럼 고리 두께 두 가지', () => {
    expect(inkOf({ ...emblem, ring: 'thin' } as never).paths[0].d).not.toBe(inkOf(emblem as never).paths[0].d)
  })
})

describe('SVG 정리', () => {
  const bad = (s: string) => expect(() => cleanSvg(s)).toThrow(SvgReject)
  it('깨끗한 SVG 는 통과하고 색이 currentColor 로 바뀜', () => {
    const r = cleanSvg(ICON)
    expect(r.svg).toContain('currentColor'); expect(r.svg).not.toContain('#e33'); expect(r.warnings.join()).toContain('여러 색')
  })
  it('스크립트·이벤트·바깥 참조·foreignObject 를 지움', () => {
    const dirty = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" onload="alert(1)"><script>alert(1)</script><style>@import url(http://x/y.css)</style><path d="M0 0h10v10z" onclick="x()" style="fill:url(http://evil/x)" fill="red"/><a href="javascript:alert(1)"><path d="M1 1h5v5z"/></a><image href="http://evil/p.png" width="5" height="5"/><use href="http://evil/s.svg#a"/><foreignObject><div>hi</div></foreignObject><iframe src="http://evil"/></svg>`
    const out = cleanSvg(dirty).svg
    for (const w of ['script', 'onload', 'onclick', 'javascript', 'http://evil', '<image', '<use', 'foreignObject', 'iframe', '<style', '@import']) expect(out.toLowerCase()).not.toContain(w.toLowerCase())
    expect(out).toContain('<path')
  })
  it('글자가 든 파일은 받지 않음', () => {
    bad('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text x="1" y="5">Hi</text><path d="M0 0h1v1z"/></svg>')
  })
  it('200KB 넘으면 받지 않음, SVG 아니면 받지 않음, 그릴 것 없으면 받지 않음', () => {
    bad(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h1v1z"/><!--${'a'.repeat(SVG_MAX_BYTES)}--></svg>`)
    bad('hello'); bad('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>'); bad('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1v1z"/></svg>')
  })
  it('조각이 너무 많으면 받지 않음', () => {
    bad(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">${'<path d="M0 0h1v1z"/>'.repeat(2000)}</svg>`)
  })
})

describe('파비콘·로고·킷(종류별)', () => {
  it('엠블럼·워드마크의 파비콘은 첫 글자 모노그램, 그 밖은 그대로', () => {
    expect(faviconMark(emblem)).toEqual({ kind: 'monogram', text: 'M', font: 'geist' })
    expect(faviconMark(word)).toEqual({ kind: 'monogram', text: 'M', font: 'geist' })
    expect(faviconMark(mono)).toBe(mono)
    expect(faviconSVG(withMark(word))).toBe(faviconSVG(withMark(mono)))
    expect(faviconSmallSVG(withMark(emblem), 16)).toBe(faviconSmallSVG(withMark(mono), 16))
  })
  it('워드마크 로고는 이름 윤곽선 한 줄', () => {
    const b = withMark(word), tw = outlineText(GEIST, b.name, 60, -1.8)
    const l = lockupSVG(b, 'horizontal', 'light', tw)
    expect(l).toBe(wordmarkLockup(b).svg); expect((l.match(/<path/g) ?? []).length).toBe(1)
    expect(() => wordmarkLockup(withMark(mono))).toThrow()
  })
  it('종류마다 brand.json·README·로고·심볼 파일이 맞게 나옴', () => {
    for (const m of [mono, emblem, word, svgMark()]) {
      const b = withMark(m), j = JSON.parse(brandJSON(b))
      expect(j.symbol.kind).toBe(m.kind); expect(j.symbol.files.color).toBe('symbol/symbol.svg'); expect(j.symbol.strokes).toBeUndefined()
      expect(readme(b)).not.toContain('symbol.strokes'); expect(symbolColor(b)).toContain('<svg')
      expect(lockupSVG(b, 'vertical', 'dark', outlineText(GEIST, b.name, 60, -1.8))).toContain('<svg')
    }
    expect(kitPaths()).toContain('symbol/symbol.svg')
  })
  it('획 킷의 brand.json 은 그대로(strokes 포함)', () => {
    const j = JSON.parse(brandJSON(SAMPLES[0])); expect(j.symbol.strokes).toEqual(SAMPLES[0].mark.strokes); expect(j.symbol.kind).toBeUndefined()
  })
})

describe('점검·AI 제한', () => {
  it('글자 심볼의 점검은 가는 곳 경고를 냄(굵은 글꼴은 통과)', () => {
    expect(markReport(mono).warnings).toEqual([]); expect(markReport(word).warnings.join()).toContain('1.5px'); expect(markReport(emblem).notes.join()).toContain('파비콘')
    expect(thinnest('M0 0L10 0L10 10L0 10Z', [0, 0, 10, 10], 12, 48)).toBeGreaterThan(30)
    expect(markReport(svgMark()).errors).toEqual([])
  })
  it('획이 아닌 심볼에는 지시·변형을 적용하지 않음', async () => {
    const s = await openStore(`${SERVICE.dbName}-mark-3`)
    const rec = (await openSample(s, SAMPLES[0].slug))!
    const g = { ...rec, mark: mono }; await s.putBrand(g)
    const ai = makeFakeAdapter({ delayMs: 0 })
    expect(await instructFor(s, ai, g, '더 둥글게')).toBe(g); expect(await varyFor(s, ai, g)).toEqual([])
  })
})
