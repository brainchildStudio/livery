/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { unzlibSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { SAMPLES } from './brand.ts'
import { BLEED, CARD_SIZES, MIN_PT, PLACEHOLDER_CARD, cardPx, cardSVG, clampCard, hasCardInfo, layoutCard, loadCardFonts, mmToPx, outsideSafe, sizeSpec, type CardInfo } from './card.ts'
import { cardPdf } from './card-pdf.ts'
import { brandJSON, kitPaths, readme } from './files.ts'

const bytes = (p: string) => { const b = readFileSync(new URL(`../../node_modules/${p}`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer }
const fonts = loadCardFonts({
  geistBold: bytes('geist/dist/fonts/geist-sans/Geist-Bold.ttf'), geistRegular: bytes('geist/dist/fonts/geist-sans/Geist-Regular.ttf'),
  pretendardBold: bytes('pretendard/dist/public/static/Pretendard-Bold.otf'), pretendardRegular: bytes('pretendard/dist/public/static/Pretendard-Regular.otf'),
})
const info: CardInfo = { name: '한소리', role: '디자이너', phone: '010-1234-5678', email: 'hello@example.com', web: 'example.com' }

describe('명함 크기 계산', () => {
  it('세 규격과 300dpi 픽셀', () => {
    expect(CARD_SIZES.map((s) => s.id)).toEqual(['90x50', '85x55', '3.5x2in'])
    expect(cardPx('90x50', 300)).toEqual({ w: 1063, h: 591 })
    expect(cardPx('85x55', 300)).toEqual({ w: 1004, h: 650 })
    expect(cardPx('3.5x2in', 300)).toEqual({ w: 1050, h: 600 })
    expect(mmToPx(96, 600)).toBe(2268) // 90mm + 재단 여백 3mm x 2, 600dpi
  })
  it('모르는 크기는 기본 규격', () => { expect(sizeSpec('x' as never).id).toBe('90x50') })
})

describe('명함 배치', () => {
  for (const z of CARD_SIZES) for (const b of SAMPLES) {
    it(`${z.id} ${b.name}: 앞·뒤 모든 조각이 안전 영역 안`, () => {
      for (const side of ['front', 'back'] as const) {
        const face = layoutCard(b, side, z.id, info, fonts)
        expect(face.w).toBe(z.w); expect(face.h).toBe(z.h); expect(face.bleed).toBe(BLEED)
        expect(outsideSafe(face), `${side} 안전 영역 밖`).toEqual([])
        expect(face.warnings).toEqual([])
      }
    })
  }
  it('이름이 비면 이름 줄을 그리지 않고 뒷면 연락처는 남음', () => {
    const face = layoutCard(SAMPLES[0], 'back', '90x50', { ...info, name: '' }, fonts)
    const roles = face.items.filter((i) => i.kind === 'text').map((i) => (i as { role: string }).role)
    expect(roles).not.toContain('name')
    expect(roles).toContain('phone')
    expect(hasCardInfo({ ...info, name: '  ' })).toBe(false)
  })
  it('칸을 넘는 긴 글은 줄이다가 7pt 에서 넘침 경고(자르지 않음)', () => {
    const face = layoutCard(SAMPLES[0], 'back', '90x50', { ...info, email: 'a'.repeat(60) + '@example.com' }, fonts)
    const mail = face.items.find((i) => i.kind === 'text' && i.role === 'email')
    expect(mail && mail.kind === 'text' && mail.pt).toBeGreaterThanOrEqual(MIN_PT)
    expect(face.warnings.some((w) => w.includes('메일 넘침'))).toBe(true)
  })
  it('자리표시 글(이름 · 직함)로도 그려짐', () => {
    const face = layoutCard(SAMPLES[0], 'back', '90x50', PLACEHOLDER_CARD, fonts)
    expect(face.items.filter((i) => i.kind === 'text').length).toBeGreaterThanOrEqual(5)
  })
  it('SVG: 재단 여백판은 사방 3mm 더 크고 PNG 판은 재단 크기', () => {
    const face = layoutCard(SAMPLES[0], 'front', '90x50', info, fonts)
    expect(cardSVG(face)).toContain('viewBox="0 0 90 50"')
    expect(cardSVG(face, { bleed: true })).toContain('viewBox="-3 -3 96 56"')
    expect(cardSVG(face)).not.toMatch(/<text/) // 글자는 윤곽선
  })
  it('입력은 칸 한도에 맞춰 자름', () => {
    expect(clampCard({ name: 'ㄱ'.repeat(99) }).name).toHaveLength(40)
    expect(clampCard(null).email).toBe('')
  })
})

describe('인쇄용 PDF', () => {
  it('두 쪽, 재단 여백과 재단선 표시를 포함한 구조', () => {
    const pw = 8, ph = 6
    const pdf = cardPdf([0, 1].map(() => ({ w: pw, h: ph, rgb: new Uint8Array(pw * ph * 3).fill(200) })), { trimW: 90, trimH: 50, bleed: 3 })
    const txt = new TextDecoder('latin1').decode(pdf)
    expect(txt.startsWith('%PDF-1.4')).toBe(true)
    expect(txt).toContain('/Count 2')
    const mm = 72 / 25.4
    expect(txt).toContain(`/MediaBox [0 0 ${(104 * mm).toFixed(2).replace(/\.?0+$/, '')}`) // 90 + 2 x 7
    expect(txt).toMatch(/\/TrimBox \[19\.84 19\.84 /) // 7mm
    expect(txt).toMatch(/\/BleedBox \[11\.34 11\.34 /) // 4mm
    expect((txt.match(/ m \d/g) ?? []).length).toBeGreaterThanOrEqual(16) // 재단선 표시 8개 x 2쪽
    const xref = Number(/startxref\n(\d+)/.exec(txt)![1])
    expect(txt.slice(xref, xref + 4)).toBe('xref')
    // 이미지 스트림이 풀리면 원래 픽셀
    const i = txt.indexOf('/Filter /FlateDecode')
    const s = txt.indexOf('stream\n', i) + 7
    const len = Number(/\/Length (\d+)/.exec(txt.slice(i, s))![1])
    expect(unzlibSync(pdf.slice(s, s + len)).length).toBe(pw * ph * 3)
  })
})

describe('킷 파일 목록과 brand.json', () => {
  it('card/ 는 명함 정보가 있을 때만 목록에 들어감', () => {
    expect(kitPaths().some((p) => p.startsWith('card/'))).toBe(false)
    expect(kitPaths(true).filter((p) => p.startsWith('card/'))).toEqual(['card/card-front.png', 'card/card-back.png', 'card/card-print.pdf'])
    expect(kitPaths()).toHaveLength(34)
  })
  it('brand.json 과 README 에는 규격만, 사람 정보는 없음', () => {
    const j = brandJSON(SAMPLES[0], '85x55')
    expect(JSON.parse(j).card).toMatchObject({ size: '85x55', trimMm: [85, 55], bleedMm: 3 })
    for (const v of [j, readme(SAMPLES[0], true)]) for (const s of Object.values(info)) expect(v).not.toContain(s)
    expect(JSON.parse(brandJSON(SAMPLES[0])).card).toBeUndefined()
    expect(readme(SAMPLES[0], true)).toContain('card/')
    expect(readme(SAMPLES[0])).not.toContain('card/')
  })
})
