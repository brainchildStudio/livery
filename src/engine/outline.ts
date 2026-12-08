// 글자를 path 윤곽선으로 바꿈(글꼴 없는 환경에서도 로고가 같게 보이도록). 글꼴 파일은 킷에 넣지 않고 윤곽선만 넣음
import { parse, type Font } from './ot.ts'

export interface Outline { d: string; width: number } // d 는 기준선 왼쪽 끝이 (0,0)

/** font: TTF/OTF 바이트. size 는 글자 크기, tracking 은 글자 사이 추가 간격(단위, 음수 가능) */
export const outlineText = (font: ArrayBuffer, text: string, size: number, tracking: number): Outline => outlineFont(parse(font), text, size, tracking)

/** 이미 읽어 둔 글꼴로 윤곽선을 뽑음(큰 글꼴을 매번 다시 읽지 않도록) */
export function outlineFont(f: Font, text: string, size: number, tracking: number): Outline {
  const glyphs = f.stringToGlyphs(text), k = size / f.unitsPerEm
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
