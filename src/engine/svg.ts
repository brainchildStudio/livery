// 로고 짝(lockup)과 웹 파일용 SVG. 글자는 윤곽선(outline.ts)으로 받아 path 로 넣음
import type { Brand } from './brand.ts'
import { DARK, accentOf, onColor } from './brand.ts'
import { clampText, drawableText, fontFor, graphemes, inkOf } from './glyph.ts'
import type { MarkSrc } from './mark.ts'
import { markSVG } from './mark-svg.ts'
import type { Outline } from './outline.ts'
import { markBox, strokePath, SW, type Stroke } from './stroke.ts'
import { faviconSmallSVGv2 } from './stroke-v2-svg.ts'

export const LOCKUP_FS = 60 // 글자 크기(단위)
const SYM = 100
const GAP = 28
const PAD = 10
const CAP = 0.71 // 대문자 높이 비율(Geist 근사)
export const LOCKUP_TRACK = -LOCKUP_FS * 0.03 // 글자 사이 추가 간격

export type Orient = 'horizontal' | 'vertical'
export type Theme = 'light' | 'dark'

export interface Layout { w: number; h: number; sym: { x: number; y: number; size: number }; text: { x: number; y: number; anchor: 'start' | 'middle' } }

export function lockupLayout(orient: Orient, textW: number): Layout {
  if (orient === 'horizontal') {
    const w = SYM + GAP + textW + 2 * PAD, h = SYM + 2 * PAD
    return { w, h, sym: { x: PAD, y: PAD, size: SYM }, text: { x: PAD + SYM + GAP, y: PAD + SYM / 2 + (CAP * LOCKUP_FS) / 2, anchor: 'start' } }
  }
  const inner = Math.max(SYM, textW), w = inner + 2 * PAD, h = SYM + GAP + CAP * LOCKUP_FS + 2 * PAD
  return { w, h, sym: { x: PAD + (inner - SYM) / 2, y: PAD, size: SYM }, text: { x: w / 2, y: PAD + SYM + GAP + CAP * LOCKUP_FS, anchor: 'middle' } }
}

/** markSVG 에 넘기는 색. 면 마크(v2)는 ink·accent 역할까지 씀. dark 는 어두운 바탕 위(ink 자리에 paper) */
export const markColors = (b: Brand, dark = false) => ({ color: b.colors.primary, accent: b.colors.secondary, tone: accentOf(b.colors), ink: dark ? b.colors.paper : b.colors.ink })
export const lockupInk = (b: Brand, t: Theme) => (t === 'light' ? b.colors.ink : b.colors.paper)
const r1 = (n: number) => +n.toFixed(2)
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** 워드마크는 이름 글자가 마크 자체라 로고 짝에서 이름을 또 붙이지 않음. 이름 윤곽선 한 줄만 */
export function wordmarkLockup(b: Brand): { svg: string; w: number; h: number } {
  if (b.mark.kind !== 'wordmark') throw new Error('워드마크가 아님')
  const ink = inkOf(b.mark), [x0, y0, x1, y1] = ink.box, pad = 6, d = ink.paths[0]?.d ?? ''
  const w = r1(x1 - x0 + 2 * pad), h = r1(y1 - y0 + 2 * pad)
  return { w, h, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r1(x0 - pad)} ${r1(y0 - pad)} ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(b.name)}"><path d="${d}" fill="${esc(b.colors.primary)}"/></svg>` }
}

export function lockupSVG(b: Brand, orient: Orient, theme: Theme, ol: Outline): string {
  if (b.mark.kind === 'wordmark') return wordmarkLockup(b).svg
  const L = lockupLayout(orient, ol.width)
  const sym = markSVG(b.mark, { ...markColors(b, theme === 'dark'), gid: `l${orient[0]}${theme[0]}` })
    .replace('<svg ', `<svg x="${r1(L.sym.x)}" y="${r1(L.sym.y)}" width="${L.sym.size}" height="${L.sym.size}" `)
  const t = L.text, tx = t.anchor === 'middle' ? t.x - ol.width / 2 : t.x
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r1(L.w)} ${r1(L.h)}" width="${r1(L.w)}" height="${r1(L.h)}" role="img" aria-label="${esc(b.name)}">${sym}` +
    `<path transform="translate(${r1(tx)} ${r1(t.y)})" fill="${esc(lockupInk(b, theme))}" d="${ol.d}"/></svg>`
}

export const symbolColor = (b: Brand) => markSVG(b.mark, markColors(b))
export const symbolMono = (b: Brand, c: string) => markSVG(b.mark, { color: c })
/** 엠블럼·워드마크는 작게 쓰면 안 읽혀서 첫 글자 모노그램으로 바꿔 그림(LOGO-CARD 10절 2번) */
export function faviconMark(m: MarkSrc): MarkSrc {
  if (m.kind !== 'emblem' && m.kind !== 'wordmark') return m
  const text = clampText(m.kind, m.text), font = fontFor(text, m.font) // 읽어 둔 글꼴은 글 전체 기준
  return { kind: 'monogram', text: graphemes(drawableText(text, m.font))[0] ?? '', font }
}
export const faviconSVG = (b: Brand) =>
  markSVG(faviconMark(b.mark), { ...markColors(b, true), bg: DARK, bgRadius: 0.2, fit: 0.84, pad: 0, width: 7.6, gid: 'fv' }) // 작게 쓰이므로 선을 굵게
/**
 * 16·32px 전용 파비콘 PNG 용 SVG. 큰 그림을 줄이지 않고 픽셀 단위 좌표에서 다시 그림:
 * 선을 굵게(정수 px 에 맞춤), 점은 선 중심이 픽셀 격자에 놓이도록 맞춤
 */
export function faviconSmallSVG(b: Brand, px: number): string {
  const m = faviconMark(b.mark)
  if (m.kind === 'shapes') { const { kind: _k, ...v2 } = m; return faviconSmallSVGv2(v2, px, { colors: { primary: b.colors.primary, secondary: b.colors.secondary, accent: accentOf(b.colors), ink: b.colors.paper }, bg: DARK }) }
  if (m.kind !== 'strokes') return markSVG(m, { color: b.colors.primary, bg: DARK, bgRadius: 0.2, fit: 0.84, pad: 0, size: px })
  const [x0, y0, x1, y1] = markBox(m.strokes)
  const ext = Math.max(x1 - x0, y1 - y0)
  const w = Math.max(2, Math.round(SW * ((px * 0.72) / ext) * 1.25)) // 굵게, 정수 px (최소 2)
  const k = (px * 0.88 - w) / ext // 격자 -> px. 선 굵기까지 합쳐 칸의 88% 안에
  const snap = (v: number) => (w % 2 ? Math.floor(v) + 0.5 : Math.round(v)) // 선 중심이 격자에 놓이게
  const ox = px / 2 - ((x0 + x1) / 2) * k, oy = px / 2 - ((y0 + y1) / 2) * k
  const T = (st: Stroke): Stroke => {
    const ops = st.ops.map((op): Stroke['ops'][number] => (op[0] === 'L'
      ? ['L', snap(op[1] * k + ox), snap(op[2] * k + oy)]
      : ['A', snap(op[1] * k + ox), snap(op[2] * k + oy), Math.max(1, Math.round(op[3] * k)), op[4], op[5]]))
    const f = ops[0], a = f[0] === 'A' ? (f[4] * Math.PI) / 180 : 0
    return { start: f[0] === 'A' ? [f[1] + f[3] * Math.cos(a), f[2] + f[3] * Math.sin(a)] : [snap(st.start[0] * k + ox), snap(st.start[1] * k + oy)], ops }
  }
  const defs: string[] = [], paths: string[] = []
  m.strokes.forEach((st, i) => {
    let stroke = esc(b.colors.primary)
    if (st.lit) {
      const [a, c, d, e] = st.lit, id = `s${i}`
      defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${r1(a * k + ox)}" y1="${r1(c * k + oy)}" x2="${r1(d * k + ox)}" y2="${r1(e * k + oy)}"><stop offset="0" stop-color="${esc(b.colors.primary)}"/><stop offset="1" stop-color="${esc(b.colors.secondary)}"/></linearGradient>`)
      stroke = `url(#${id})`
    }
    paths.push(`<path d="${strokePath(T(st))}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="butt" stroke-linejoin="miter"/>`)
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${px} ${px}" width="${px}" height="${px}"><defs>${defs.join('')}</defs><rect width="${px}" height="${px}" rx="${r1(px * 0.2)}" fill="${DARK}"/>${paths.join('')}</svg>`
}
export const headerMarkSVG = (b: Brand) => markSVG(b.mark, { color: 'currentColor', pad: 0 })
/** 정사각 앱 아이콘 평면판. 모서리는 각 OS 가 깎음 */
export const iconFlatSVG = (b: Brand, size: number) =>
  gradientBg(markSVG(b.mark, { ...iconInk(b), bg: iconBg(b), fit: 0.58, size, gid: 'ic' }), b)
export const adaptiveFgSVG = (b: Brand, size: number) =>
  markSVG(b.mark, { ...iconInk(b), bg: 'none', fit: 0.5, size, gid: 'af' })
/** 앱 아이콘 바탕색(bg.tone): 어두운 바탕·종이색·주색 */
export const iconBg = (b: Brand) => (b.bg?.tone === 'light' ? b.colors.paper : b.bg?.tone === 'brand' ? b.colors.primary : DARK)
/** 앱 아이콘 위 마크 색. 주색 바탕에서는 주색이 안 보이니 바탕 위 글자색 한 가지로 */
function iconInk(b: Brand) {
  if (b.bg?.tone === 'brand') { const c = onColor(b.colors.primary); return { color: c, accent: c, tone: c, ink: c } }
  return markColors(b, b.bg?.tone !== 'light')
}
/** 그라데이션 바탕(LOGO-CARD 3절 bg): 어두운 바탕에 주색을 옅게 섞은 쪽에서 DARK 로. 평면 앱 아이콘에만 씀 */
function gradientBg(svg: string, b: Brand): string {
  const bg = b.bg
  if (!bg || bg.kind !== 'gradient') return svg
  const mix = (a: string, c: string, t: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(c.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')
  const base = iconBg(b), from = b.bg?.tone === 'brand' ? mix(base, '#ffffff', 0.3) : mix(base, b.colors.primary, 0.34), a = ((bg.angle - 90) * Math.PI) / 180
  const g = bg.grad === 'radial'
    ? `<radialGradient id="lvbg" cx="0.5" cy="0.5" r="0.7"><stop offset="0" stop-color="${esc(from)}"/><stop offset="1" stop-color="${esc(base)}"/></radialGradient>`
    : `<linearGradient id="lvbg" x1="${r1(0.5 - Math.cos(a) / 2)}" y1="${r1(0.5 - Math.sin(a) / 2)}" x2="${r1(0.5 + Math.cos(a) / 2)}" y2="${r1(0.5 + Math.sin(a) / 2)}"><stop offset="0" stop-color="${esc(from)}"/><stop offset="1" stop-color="${esc(base)}"/></linearGradient>`
  return svg.replace(/(<svg [^>]*>)/, `$1<defs>${g}</defs>`).replace(`fill="${esc(base)}"`, 'fill="url(#lvbg)"')
}
export const solidSVG = (color: string, size: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><rect width="${size}" height="${size}" fill="${esc(color)}"/></svg>`
