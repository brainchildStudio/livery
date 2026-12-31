// 글자를 path 윤곽선으로 바꿈(글꼴 없는 환경에서도 로고가 같게 보이도록). 글꼴 파일은 킷에 넣지 않고 윤곽선만 넣음
import { parse, type Font } from './ot.ts'

export interface Outline { d: string; width: number } // d 는 기준선 왼쪽 끝이 (0,0)

const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null
/** 글자(자소 결합 포함) 단위로 나눔. 한글 음절·결합 문자가 반으로 갈리지 않음 */
export const graphemes = (s: string): string[] => (seg ? [...seg.segment(s)].map((x) => x.segment) : [...s])

/** 모양만 고르는 선택자(U+FE0E, U+FE0F 등). 글꼴에 없어도 앞 글자는 그림 */
const SELECTOR = /[\uFE00-\uFE0F]/g
/** 그림 문자와 그 꾸밈 글자. Geist·Pretendard 어디에도 없어 글꼴을 고르는 근거로 쓰지 않음 */
const EMOJI = /[\p{Emoji_Presentation}\p{Emoji_Modifier}\uFE00-\uFE0F\u200D]/u
const lacks = (f: Font, g: string) => !/^\s+$/.test(g) && [...g].some((c) => f.charToGlyphIndex(c) === 0)
/** 글꼴에 없는 글자(자소 결합 단위) */
export const missingIn = (f: Font, text: string): string[] => graphemes(text).filter((g) => lacks(f, g.replace(SELECTOR, '')))
/** 글꼴에 없는 글자를 뺀 글. 네모(.notdef)를 그리지 않음 */
export function keepIn(f: Font, text: string): string {
  const all = graphemes(text.replace(SELECTOR, '')), kept = all.filter((g) => !lacks(f, g))
  return kept.length === all.length ? all.join('') : kept.join('').replace(/\s+/g, ' ').trim()
}

/** 이름에 그릴 수 있는 글자가 하나도 없음. chars 는 글꼴에 없는 글자(안 보이는 글자만 있으면 빈 값) */
export class NoGlyphError extends Error {
  readonly chars: string
  constructor(chars: string) { super(`로고 글꼴로 그릴 글자가 이름에 없음${chars ? `: ${chars}` : ''}`); this.name = 'NoGlyphError'; this.chars = chars }
}

/** font: TTF/OTF 바이트. size 는 글자 크기, tracking 은 글자 사이 추가 간격(단위, 음수 가능) */
export const outlineText = (font: ArrayBuffer, text: string, size: number, tracking: number): Outline => outlineFont(parse(font), text, size, tracking)

/** 이름에 Geist 에 없는 글자(한글 등, 그림 문자 제외)가 하나라도 있으면 true. 화면 로고·킷·OG 가 모두 이 판단을 씀 */
export function needsPretendard(geist: ArrayBuffer, name: string): boolean {
  const f = parse(geist)
  return [...name.normalize('NFC')].some((c) => !/\s/.test(c) && !EMOJI.test(c) && f.charToGlyphIndex(c) === 0)
}

/** 이름 윤곽선. 글자마다 섞지 않고 이름 전체를 한 글꼴로 그림. pretendard 는 needsPretendard 일 때만 있으면 됨. 글꼴에 없는 글자는 빼고, 남는 글자가 없으면 NoGlyphError */
export function nameOutline(geist: ArrayBuffer, pretendard: ArrayBuffer | undefined, name: string, size: number, tracking: number): Outline {
  const text = name.normalize('NFC')
  const wide = needsPretendard(geist, text)
  if (wide && !pretendard) throw new Error('이름에 Geist 에 없는 글자가 있어 Pretendard 글꼴이 필요함')
  const f = parse(wide ? pretendard! : geist), out = outlineFont(f, text, size, tracking)
  if (!out.d) throw new NoGlyphError(missingIn(f, text).join(' '))
  return out
}

/** 이미 읽어 둔 글꼴로 윤곽선을 뽑음(큰 글꼴을 매번 다시 읽지 않도록) */
export function outlineFont(f: Font, text: string, size: number, tracking: number): Outline {
  const glyphs = f.stringToGlyphs(keepIn(f, text)), k = size / f.unitsPerEm
  let x = 0, d = ''
  glyphs.forEach((g, i) => {
    // g.getPath 는 글자 조합에 따라 NaN 이 섞여 나와, 글리프 명령을 직접 옮김
    const n = (v: number) => +v.toFixed(2)
    const P = (cx: number, cy: number) => `${n(x + cx * k)} ${n(-cy * k)}`
    for (const c of g.path.commands) {
      if (c.type === 'M' || c.type === 'L') d += `${c.type}${P(c.x, c.y)}`
      else if (c.type === 'Q') d += `Q${P(c.x1, c.y1)} ${P(c.x, c.y)}`
      else if (c.type === 'C') d += `C${P(c.x1, c.y1)} ${P(c.x2, c.y2)} ${P(c.x, c.y)}`
      else d += 'Z'
    }
    x += (g.advanceWidth ?? 0) * k + tracking
    if (i < glyphs.length - 1) x += f.getKerningValue(g, glyphs[i + 1]) * k
  })
  return { d, width: x - tracking }
}
