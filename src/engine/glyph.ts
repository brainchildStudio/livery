// 글자 심볼(모노그램·엠블럼·워드마크)의 윤곽선을 56 격자 안에 놓음. 글꼴은 호출하는 쪽이 먼저 setGlyphFont 로 넣음
// 비율: 모노그램 글자 큼직하게, 엠블럼은 고리 안에 글자 40~52%
import { parse, type Font } from './ot.ts'
import { graphemes, keepIn, missingIn, outlineFont } from './outline.ts'
import { boxOfPoints, type MarkFont, type TextSrc } from './mark.ts'

export const GLYPH_LIMIT = { monogram: 1, emblem: 3, wordmark: 16 } as const
const parsed: Partial<Record<MarkFont, Font>> = {}

/** 글꼴 바이트를 한 번 읽어 둠. geist: SemiBold TTF, pretendard: Bold OTF */
export function setGlyphFont(id: MarkFont, bytes: ArrayBuffer): void { parsed[id] ??= parse(bytes) }
export const hasGlyphFont = (id: MarkFont) => !!parsed[id]

export { graphemes }
/** 안 보이는 글자(서식 제어, 한글 채움 문자). 이모지를 잇는 U+200D 만 이모지 사이에서 남김 */
const INVISIBLE = /(?<=\p{Extended_Pictographic}[\p{Emoji_Modifier}\uFE0F]?)\u200D(?=\p{Extended_Pictographic})|([\p{Cf}\u115F\u1160\u3164\uFFA0])/gu
/** 이름·심볼 글자 정리: 안 보이는 글자를 빼고 NFC 로 */
export const cleanText = (s: string): string => s.replace(INVISIBLE, (m, bad) => (bad ? '' : m)).normalize('NFC')
/** 로고·킷에 쓰는 이름 길이 한도(글자 단위) */
export const NAME_MAX = 40
/** 종류별 글자 수 한도에 맞춰 자르고 공백을 정리 */
export const clampText = (kind: keyof typeof GLYPH_LIMIT, text: string): string => graphemes(cleanText(text).trim().replace(/\s+/g, kind === 'wordmark' ? ' ' : '')).slice(0, GLYPH_LIMIT[kind]).join('')
/** 라틴이 아닌 글자가 들어 있으면 Pretendard 로 자동 */
export const fontFor = (text: string, pref: MarkFont): MarkFont => (/[^\u0000-ɏ\s]/.test(text) ? 'pretendard' : pref)
/** 고른 글꼴에 없는 글자(이모지·한자 등) */
export const missingGlyphs = (text: string, pref: MarkFont): string[] => lackingIn(fontFor(text, pref), text)
/** 정한 글꼴에 없는 글자. 글꼴을 아직 안 읽었으면 빈 값 */
export const lackingIn = (id: MarkFont, text: string): string[] => (parsed[id] ? missingIn(parsed[id], text) : [])
/** 고른 글꼴에 있는 글자만. 글꼴을 아직 안 읽었으면 그대로 */
export function drawableText(text: string, pref: MarkFont): string {
  const f = parsed[fontFor(text, pref)]
  return f ? keepIn(f, text) : text
}
/** 글꼴에 있어 그릴 수 있는 글자가 하나라도 있는 글자 심볼인지. 글꼴을 먼저 읽어 둬야 함 */
export function drawable(m: TextSrc): boolean {
  const text = clampText(m.kind, m.text), f = parsed[fontFor(text, m.font)]
  return !!f && !!outlineFont(f, text, 100, 0).d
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

/** 글자를 칸(가운데 cx, cy, 최대 가로·세로)에 꽉 맞춰 놓은 path. 그릴 글자가 없으면 빈 값 */
function placed(text: string, font: MarkFont, cx: number, cy: number, maxW: number, maxH: number): string {
  const f = parsed[font]
  if (!f) throw new Error(`글꼴을 아직 불러오지 않음: ${font}`)
  const { d } = outlineFont(f, text, 100, -3)
  const [x0, y0, x1, y1] = boxOfD(d)
  if (!(x1 > x0 && y1 > y0)) return ''
  const k = Math.min(maxW / (x1 - x0), maxH / (y1 - y0))
  return mapD(d, (x, y) => [cx + (x - (x0 + x1) / 2) * k, cy + (y - (y0 + y1) / 2) * k])
}

export const RING = { thin: 4, bold: 8 } as const
const C = 28, R = 25

/** 저장된 글자가 안 보이거나 글꼴에 없어도 던지지 않고 빈 모양(엠블럼은 고리만)을 돌려줌 */
export function inkOf(m: TextSrc): Ink {
  const text = clampText(m.kind, m.text), font = fontFor(text, m.font)
  const glyphs = (maxW: number, maxH: number): Ink['paths'] => {
    const d = text ? placed(text, font, C, C, maxW, maxH) : ''
    return d ? [{ d, evenodd: true }] : []
  }
  if (m.kind === 'monogram' || m.kind === 'wordmark') {
    const paths = glyphs(50, m.kind === 'monogram' ? 46 : 24)
    return { paths, box: paths.length ? boxOfD(paths[0].d) : [C - R, C - R, C + R, C + R] }
  }
  const ri = R - RING[m.ring], inner = ri * 2, one = graphemes(text).length === 1
  const ring = `M${C - R} ${C}A${R} ${R} 0 1 1 ${C + R} ${C}A${R} ${R} 0 1 1 ${C - R} ${C}ZM${C - ri} ${C}A${ri} ${ri} 0 1 0 ${C + ri} ${C}A${ri} ${ri} 0 1 0 ${C - ri} ${C}Z`
  return { paths: [{ d: ring, evenodd: true }, ...glyphs(inner * 0.7, one ? inner * 0.52 : inner * 0.4)], box: [C - R, C - R, C + R, C + R] }
}
