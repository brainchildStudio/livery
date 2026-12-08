// 글자 심볼(모노그램·엠블럼·워드마크)의 윤곽선을 56 격자 안에 놓음. 글꼴은 호출하는 쪽이 먼저 setGlyphFont 로 넣음
// 비율: 모노그램 글자 큼직하게, 엠블럼은 고리 안에 글자 40~52%
import { parse, type Font } from './ot.ts'
import { outlineFont } from './outline.ts'
import { boxOfPoints, type MarkFont, type TextSrc } from './mark.ts'

export const GLYPH_LIMIT = { monogram: 1, emblem: 3, wordmark: 16 } as const
const parsed: Partial<Record<MarkFont, Font>> = {}

/** 글꼴 바이트를 한 번 읽어 둠. geist: SemiBold TTF, pretendard: Bold OTF */
export function setGlyphFont(id: MarkFont, bytes: ArrayBuffer): void { parsed[id] ??= parse(bytes) }
export const hasGlyphFont = (id: MarkFont) => !!parsed[id]

const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null
/** 글자(자소 결합 포함) 단위로 나눔. 한글 음절·결합 문자가 반으로 갈리지 않음 */
export const graphemes = (s: string): string[] => (seg ? [...seg.segment(s)].map((x) => x.segment) : [...s])
/** 종류별 글자 수 한도에 맞춰 자르고 공백을 정리 */
export const clampText = (kind: keyof typeof GLYPH_LIMIT, text: string): string => graphemes(text.trim().replace(/\s+/g, kind === 'wordmark' ? ' ' : '')).slice(0, GLYPH_LIMIT[kind]).join('')
/** 라틴이 아닌 글자가 들어 있으면 Pretendard 로 자동 */
export const fontFor = (text: string, pref: MarkFont): MarkFont => (/[^\u0000-ɏ\s]/.test(text) ? 'pretendard' : pref)
/** 고른 글꼴에 없는 글자(이모지·한자 등) */
export function missingGlyphs(text: string, pref: MarkFont): string[] {
  const f = parsed[fontFor(text, pref)]
  return f ? graphemes(text).filter((g) => !/\s/.test(g) && [...g].some((c) => f.charToGlyphIndex(c) === 0)) : []
}

const f3 = (n: number) => +n.toFixed(3)
const NUM = /-?\d+(?:\.\d+)?/g
/** M L Q C 로만 된 절대 좌표 path 의 점을 모두 바꿈 */
function mapD(d: string, fn: (x: number, y: number) => [number, number]): string {
  return d.replace(/([MLQC])([^MLQCZ]*)/g, (_, c: string, nums: string) => {
    const v = (nums.match(NUM) ?? []).map(Number), out: string[] = []
    for (let i = 0; i + 1 < v.length; i += 2) { const [x, y] = fn(v[i], v[i + 1]); out.push(`${f3(x)} ${f3(y)}`) }
    return c + out.join(' ')
  })
}
export function boxOfD(d: string): [number, number, number, number] {
  const v = d.replace(/[A-Za-z]/g, ' ').match(NUM)?.map(Number) ?? [], pts: [number, number][] = []
  for (let i = 0; i + 1 < v.length; i += 2) pts.push([v[i], v[i + 1]])
  return boxOfPoints(pts)
}

export interface Ink { paths: { d: string; evenodd?: boolean }[]; box: [number, number, number, number] }

/** 글자를 칸(가운데 cx, cy, 최대 가로·세로)에 꽉 맞춰 놓은 path */
function placed(text: string, font: MarkFont, cx: number, cy: number, maxW: number, maxH: number): string {
  const f = parsed[font]
  if (!f) throw new Error(`글꼴을 아직 불러오지 않음: ${font}`)
  const { d } = outlineFont(f, text, 100, -3)
  const [x0, y0, x1, y1] = boxOfD(d)
  if (!(x1 > x0 && y1 > y0)) throw new Error('그릴 수 있는 글자가 없음')
  const k = Math.min(maxW / (x1 - x0), maxH / (y1 - y0))
  return mapD(d, (x, y) => [cx + (x - (x0 + x1) / 2) * k, cy + (y - (y0 + y1) / 2) * k])
}

export const RING = { thin: 4, bold: 8 } as const
const C = 28, R = 25

export function inkOf(m: TextSrc): Ink {
  const text = clampText(m.kind, m.text)
  if (!text) throw new Error('글자가 비어 있음')
  const font = fontFor(text, m.font)
  if (m.kind === 'monogram') { const d = placed(text, font, C, C, 50, 46); return { paths: [{ d, evenodd: true }], box: boxOfD(d) } }
  if (m.kind === 'wordmark') { const d = placed(text, font, C, C, 50, 24); return { paths: [{ d, evenodd: true }], box: boxOfD(d) } }
  const ri = R - RING[m.ring], inner = ri * 2, one = graphemes(text).length === 1
  const ring = `M${C - R} ${C}A${R} ${R} 0 1 1 ${C + R} ${C}A${R} ${R} 0 1 1 ${C - R} ${C}ZM${C - ri} ${C}A${ri} ${ri} 0 1 0 ${C + ri} ${C}A${ri} ${ri} 0 1 0 ${C - ri} ${C}Z`
  return { paths: [{ d: ring, evenodd: true }, { d: placed(text, font, C, C, inner * 0.7, one ? inner * 0.52 : inner * 0.4), evenodd: true }], box: [C - R, C - R, C + R, C + R] }
}
