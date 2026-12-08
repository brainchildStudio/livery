/// <reference types="node" />
import { describe, expect, it } from 'vitest'
import { SAMPLES, contrast } from './brand.ts'
import { kitPaths, kitRoot, brandJSON, paletteCSS } from './files.ts'
import { guideHTML, FONT_LINKS } from './guide.ts'
import { readFileSync } from 'node:fs'
import { lockupSVG, faviconSVG, faviconSmallSVG, LOCKUP_FS, LOCKUP_TRACK } from './svg.ts'
import { outlineText } from './outline.ts'
import { chainStrokes, parseMark, strokePath, strokePoints, symbolSVG, validateMark, type Stroke } from './stroke.ts'
import { zipKit, zipList } from './zip.ts'

const line = (pts: [number, number][]): Stroke => ({ start: pts[0], ops: pts.slice(1).map(([x, y]) => ['L', x, y] as ['L', number, number]) })

describe('validateMark', () => {
  it('손으로 쓴 샘플 셋은 모두 통과', () => {
    for (const b of SAMPLES) expect(validateMark(b.mark.strokes), b.name).toMatchObject({ ok: true, errors: [] })
  })
  it('획이 없거나 5개면 거절', () => {
    expect(validateMark([]).errors[0].code).toBe('count')
    const five = [0, 1, 2, 3, 4].map((i) => line([[3 + i * 12, 3], [3 + i * 12, 50]]))
    expect(validateMark(five).errors.some((e) => e.code === 'count')).toBe(true)
  })
  it('격자 밖은 거절', () => {
    expect(validateMark([line([[0, 0], [60, 10]])]).errors.some((e) => e.code === 'range')).toBe(true)
    expect(validateMark([line([[-1, 0], [10, 10]])]).errors.some((e) => e.code === 'range')).toBe(true)
  })
  it('자기 교차는 거절', () => {
    const x = line([[0, 0], [40, 40], [40, 0], [0, 40]])
    expect(validateMark([x]).errors.some((e) => e.code === 'cross')).toBe(true)
  })
  it('획 사이가 좁으면(32px 에서 2px 미만) 뭉개짐으로 거절', () => {
    const r = validateMark([line([[10, 5], [10, 50]]), line([[17, 5], [17, 50]])]) // 중심 간격 7, 틈 1
    expect(r.errors.some((e) => e.code === 'squish')).toBe(true)
    expect(validateMark([line([[10, 5], [10, 50]]), line([[26, 5], [26, 50]])]).ok).toBe(true) // 틈 10
  })
  it('이어지지 않는 원호는 거절', () => {
    const s: Stroke = { start: [0, 0], ops: [['A', 28, 28, 10, 0, 90]] }
    expect(validateMark([s]).errors.some((e) => e.code === 'shape')).toBe(true)
  })
})

describe('parseMark', () => {
  it('모양이 맞는 JSON 만 받음', () => {
    expect(parseMark(SAMPLES[0].mark)).not.toBeNull()
    expect(parseMark({ id: 'x', strokes: [{ start: [0, 0], ops: [['Z', 1]] }] })).toBeNull()
    expect(parseMark(null)).toBeNull()
  })
})

const ttf = readFileSync(new URL('../../node_modules/geist/dist/fonts/geist-sans/Geist-SemiBold.ttf', import.meta.url))
const outline = (name: string) => outlineText(ttf.buffer.slice(ttf.byteOffset, ttf.byteOffset + ttf.byteLength) as ArrayBuffer, name, LOCKUP_FS, LOCKUP_TRACK)

describe('SVG 렌더', () => {
  it('path 와 원호 끝점', () => {
    const s: Stroke = { start: [20, 28], ops: [['A', 28, 28, 8, 180, 360], ['L', 36, 50]] }
    expect(strokePath(s)).toBe('M20 28A8 8 0 0 1 36 28L36 50')
    const pts = strokePoints(s)
    expect(pts[0]).toEqual([20, 28])
    expect(pts[pts.length - 1]).toEqual([36, 50])
  })
  it('굵기 6, 직각 끝, 직각 모서리 기본값', () => {
    const svg = symbolSVG(SAMPLES[1].mark.strokes, { color: '#000' })
    expect(svg).toContain('stroke-width="6"')
    expect(svg).toContain('stroke-linecap="butt"')
    expect(svg).toContain('stroke-linejoin="miter"')
    expect(svg.match(/<path /g)).toHaveLength(1)
  })
  it('lit 획은 그라디언트, 단색은 없음', () => {
    const b = SAMPLES[0]
    expect(symbolSVG(b.mark.strokes, { color: '#111', accent: '#f0f' })).toContain('linearGradient')
    expect(symbolSVG(b.mark.strokes, { color: '#111' })).not.toContain('linearGradient')
  })
  it('로고 짝과 파비콘은 SVG 로 닫힘', () => {
    for (const b of SAMPLES) {
      for (const s of [lockupSVG(b, 'horizontal', 'dark', outline(b.name)), lockupSVG(b, 'vertical', 'light', outline(b.name)), faviconSVG(b)]) {
        expect(s.startsWith('<svg')).toBe(true)
        expect(s.endsWith('</svg>')).toBe(true)
      }
      expect(lockupSVG(b, 'horizontal', 'dark', outline(b.name))).not.toContain('<text') // 글자는 윤곽선 path
    }
  })
})

describe('킷 파일', () => {
  it('목록에 plan 5절의 조각이 모두 있음', () => {
    const p = kitPaths()
    for (const need of ['symbol/symbol.svg', 'logo/lockup-vertical-dark.png', 'app-icon/3d-1024.png', 'app-icon/3d-512.png', 'web/og-1200x630.png', 'web/favicon-16.png', 'color/palette.json', 'type/fonts.json', 'guide/brand-guide.pdf', 'brand.json', 'README.txt'])
      expect(p).toContain(need)
    expect(new Set(p).size).toBe(p.length)
    expect(p.some((x) => /\.(woff2?|ttf|otf)$/.test(x))).toBe(false) // 글꼴 파일은 넣지 않음
  })
  it('zip 은 이름 폴더 아래에 목록 그대로 담김', () => {
    const b = SAMPLES[0]
    const files = Object.fromEntries(kitPaths().map((p) => [p, p.endsWith('.png') || p.endsWith('.pdf') ? new Uint8Array([1, 2, 3]) : 'x']))
    const list = zipList(zipKit(kitRoot(b), files))
    expect(list).toEqual(kitPaths().map((p) => `${kitRoot(b)}/${p}`).sort())
  })
  it('brand.json 과 palette.css', () => {
    const j = JSON.parse(brandJSON(SAMPLES[2]))
    expect(j.name).toBe('Tidewell')
    expect(j.symbol.strokes).toHaveLength(2)
    expect(j.checks.ok).toBe(true)
    expect(paletteCSS(SAMPLES[2])).toContain('--tidewell-primary: #3a73ff')
  })
  it('가이드는 여섯 부분 순서대로', () => {
    const html = guideHTML(SAMPLES[0], { symbol: '<svg/>', symbolWhite: '<svg/>', lockupLight: '<svg/>', lockupDark: '<svg/>', icon3d: '', iconFlat: '', favicon: '', og: '', fontCss: FONT_LINKS })
    const keys = ['01 브랜드 한 줄', '02 심볼과 로고', '03 색', '04 글꼴', '05 적용 예', '06 이렇게 쓰지 마세요'].map((k) => html.indexOf(k))
    expect(keys.every((i) => i > 0)).toBe(true)
    expect([...keys].sort((a, c) => a - c)).toEqual(keys)
  })
  it('가이드의 글자는 13px 이상', () => {
    const html = guideHTML(SAMPLES[0], { symbol: '<svg/>', symbolWhite: '<svg/>', lockupLight: '<svg/>', lockupDark: '<svg/>', icon3d: '', iconFlat: '', favicon: '', og: '', fontCss: FONT_LINKS })
    const sizes = [...html.matchAll(/font(?:-size)?:[^;}"']*?(\d+(?:\.\d+)?)px/g)].map((m) => +m[1])
    expect(sizes.length).toBeGreaterThan(10)
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(13)
  })
  it('대비 계산', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0)
  })
})

describe('글자 윤곽선', () => {
  it('글자마다 path 가 나오고 긴 이름이 더 넓음', () => {
    const a = outline('Livery'), b = outline('Tidewell')
    expect(a.d.startsWith('M')).toBe(true)
    for (const o of [a, b]) expect(o.d).not.toContain('NaN')
    expect(a.width).toBeGreaterThan(60)
    expect(b.width).toBeGreaterThan(a.width)
  })
})

describe('획 이음 (3D 한 몸)', () => {
  it('끝에서 이어지는 Livery 의 안쪽 두 획은 한 줄이 되고 바깥 줄은 따로 남음', () => {
    const c = chainStrokes(SAMPLES[0].mark.strokes)
    expect(c).toHaveLength(2)
    expect(c[0].strokes.sort()).toEqual([0, 1])
    expect(c[0].lit).toEqual(SAMPLES[0].mark.strokes[0].lit)
  })
  it('떨어진 획과 한 획은 그대로', () => {
    expect(chainStrokes(SAMPLES[1].mark.strokes)).toHaveLength(1)
    expect(chainStrokes(SAMPLES[2].mark.strokes)).toHaveLength(2)
  })
  it('끝이 반대로 놓여도 잇고, 급하게 꺾이면 잇지 않음', () => {
    const a: Stroke = { start: [0, 10], ops: [['L', 20, 10]] }
    expect(chainStrokes([a, { start: [40, 10], ops: [['L', 20, 10]] }])).toHaveLength(1)
    expect(chainStrokes([a, { start: [20, 10], ops: [['L', 0, 12]] }])).toHaveLength(2)
  })
})

describe('작은 파비콘', () => {
  it('16·32 전용: 선은 정수 px 이고 줄인 큰 그림보다 굵음', () => {
    for (const b of SAMPLES) for (const px of [16, 32]) {
      const svg = faviconSmallSVG(b, px)
      const ws = [...svg.matchAll(/stroke-width="([\d.]+)"/g)].map((m) => +m[1])
      expect(ws.length).toBeGreaterThan(0)
      for (const w of ws) { expect(Number.isInteger(w)).toBe(true); expect(w).toBeGreaterThanOrEqual(2) }
      expect(svg).toContain(`viewBox="0 0 ${px} ${px}"`)
    }
  })
  it('favicon.svg 는 선 굵기를 키움', () => { expect(faviconSVG(SAMPLES[0])).toContain('stroke-width="7.6"') })
})

describe('재질', () => {
  it('샘플 셋은 서로 다른 재질', () => {
    expect(new Set(SAMPLES.map((b) => b.finish)).size).toBe(SAMPLES.length)
  })
})
