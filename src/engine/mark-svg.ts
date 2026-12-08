// 심볼 평면 SVG 의 한 길. 엔진은 b.mark.strokes 를 직접 읽지 않고 markSVG 를 거침(LOGO-CARD 4-1)
import { inkOf } from './glyph.ts'
import type { MarkSrc } from './mark.ts'
import { svgParts } from './svg-clean.ts'
import { symbolSVG, type SvgOpts } from './stroke.ts'
import { symbolSVGv2 } from './stroke-v2-svg.ts'

const f3 = (n: number) => +n.toFixed(3)
/** SVG 속성에 들어갈 문자열 이스케이프(색은 입구에서 #rrggbb 로 거르지만, 여기서도 한 번 더) */
const attr = (s: string | undefined) => (s === undefined ? s : s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'))

/** 글자·올린 SVG 가 놓이는 그림 상자(56 격자 안, 획 마크와 크기 감이 같도록 가장 긴 변 50) */
export function inkBox(m: Exclude<MarkSrc, { kind: 'strokes' | 'shapes' }>): [number, number, number, number] {
  if (m.kind === 'svg') {
    const { vb } = svgParts(m.svg), k = Math.min(50 / vb[2], 50 / vb[3]), w = vb[2] * k, h = vb[3] * k
    return [28 - w / 2, 28 - h / 2, 28 + w / 2, 28 + h / 2]
  }
  return inkOf(m).box
}

/** 평면 심볼 SVG. 획은 symbolSVG 그대로(바이트 같음), 글자·SVG 는 한 색(o.color) */
export function markSVG(m: MarkSrc, o0: SvgOpts): string {
  const o: SvgOpts = { ...o0, color: attr(o0.color)!, accent: attr(o0.accent), tone: attr(o0.tone), ink: attr(o0.ink), bg: attr(o0.bg), gid: attr(o0.gid) }
  if (m.kind === 'strokes') return symbolSVG(m.strokes, o)
  if (m.kind === 'shapes') { // 면 마크: accent 가 없으면 단색(한 색의 농도 차), 있으면 역할별 색
    const { kind: _k, ...v2 } = m
    return symbolSVGv2(v2, { colors: { primary: o.color, secondary: o.accent ?? o.color, accent: o.tone ?? o.accent, ink: o.ink ?? o.color }, mono: o.accent ? undefined : o.color, pad: o.pad, size: o.size, bg: o.bg, bgRadius: o.bgRadius, fit: o.fit })
  }
  const [x0, y0, x1, y1] = inkBox(m), side = Math.max(x1 - x0, y1 - y0) + 2 * (o.pad ?? 4), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  let body: string
  if (m.kind === 'svg') {
    const { vb, inner } = svgParts(m.svg)
    body = `<g color="${o.color}"><svg x="${f3(x0)}" y="${f3(y0)}" width="${f3(x1 - x0)}" height="${f3(y1 - y0)}" viewBox="${vb.join(' ')}">${inner}</svg></g>`
  } else body = inkOf(m).paths.map((p) => `<path d="${p.d}" fill="${o.color}"${p.evenodd ? ' fill-rule="evenodd"' : ''}/>`).join('')
  let vb: [number, number, number], bgEl = ''
  if (o.bg) {
    const S = side / (o.fit ?? 0.62)
    vb = [cx - S / 2, cy - S / 2, S]
    bgEl = `<rect x="${f3(vb[0])}" y="${f3(vb[1])}" width="${f3(S)}" height="${f3(S)}" rx="${f3(S * (o.bgRadius ?? 0))}" fill="${o.bg}"/>`
  } else vb = [cx - side / 2, cy - side / 2, side]
  const dim = o.size ? ` width="${o.size}" height="${o.size}"` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f3(vb[0])} ${f3(vb[1])} ${f3(vb[2])} ${f3(vb[2])}"${dim}>${bgEl}${body}</svg>`
}
