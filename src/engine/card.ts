// 명함 앞뒤 배치와 SVG. 앞(주색 바탕·마크·이름)·뒤(바탕색·사람 정보·작은 마크) 구성과 글자 맞추기.
// 캔버스 대신 mm 단위 SVG 한 길로 그림(글자는 윤곽선이라 글꼴이 없어도 같게 보임)
// 단위는 모두 mm. 좌표 원점은 재단선 안쪽 왼쪽 위, 재단 여백은 음수 쪽으로 번짐
import { accentOf, contrast, onColor, type Brand } from './brand.ts'
import { boxOfD, fontFor, graphemes } from './glyph.ts'
import { markSVG } from './mark-svg.ts'
import { parse, type Font } from './ot.ts'
import { outlineFont } from './outline.ts'

export type CardSize = '90x50' | '85x55' | '3.5x2in'
export interface CardInfo { name: string; role: string; phone: string; email: string; web: string }
export interface CardOpts { info: CardInfo; size: CardSize }

export const CARD_SIZES: { id: CardSize; label: string; sub: string; w: number; h: number; safe: number }[] = [
  { id: '90x50', label: '90 × 50mm', sub: '국내 기본', w: 90, h: 50, safe: 3 },
  { id: '85x55', label: '85 × 55mm', sub: '유럽', w: 85, h: 55, safe: 3 },
  { id: '3.5x2in', label: '3.5 × 2in', sub: '미국', w: 88.9, h: 50.8, safe: 3.175 },
]
export const DEFAULT_CARD_SIZE: CardSize = '90x50'
export const BLEED = 3 // 재단 여백(사방, mm)
export const MIN_PT = 7 // 이보다 작은 글자는 그리지 않고 넘침 경고
export const CARD_LIMITS = { name: 40, role: 40, phone: 40, email: 100, web: 100 } as const
export const EMPTY_CARD: CardInfo = { name: '', role: '', phone: '', email: '', web: '' }
/** 가이드 적용 예에 넣는 자리표시(실제 사람 정보가 아님) */
export const PLACEHOLDER_CARD: CardInfo = { name: '이름', role: '직함', phone: '000-0000-0000', email: 'name@example.com', web: 'example.com' }
export const PLACEHOLDER_CARD_EN: CardInfo = { name: 'Name', role: 'Title', phone: '000-000-0000', email: 'name@example.com', web: 'example.com' }

export const sizeSpec = (s: CardSize) => CARD_SIZES.find((x) => x.id === s) ?? CARD_SIZES[0]
export const mmToPx = (mm: number, dpi: number) => Math.round((mm / 25.4) * dpi)
/** 재단 크기의 픽셀(300dpi 면 90x50 이 1063 x 591) */
export const cardPx = (s: CardSize, dpi: number) => { const z = sizeSpec(s); return { w: mmToPx(z.w, dpi), h: mmToPx(z.h, dpi) } }
/** 저장·입력 값을 칸 한도에 맞춰 자름(글자 단위) */
export function clampCard(c: Partial<CardInfo> | null | undefined): CardInfo {
  const out = { ...EMPTY_CARD }
  for (const k of Object.keys(CARD_LIMITS) as (keyof CardInfo)[]) { const v = c?.[k]; if (typeof v === 'string') out[k] = graphemes(v).slice(0, CARD_LIMITS[k]).join('') }
  return out
}
export const hasCardInfo = (c: CardInfo) => !!c.name.trim()

// ---- 글꼴 ----
export interface CardFontBytes { geistBold: ArrayBuffer; geistRegular: ArrayBuffer; pretendardBold: ArrayBuffer; pretendardRegular: ArrayBuffer }
export interface CardFonts { geist: { bold: Font; regular: Font }; pretendard: { bold: Font; regular: Font } }
const parsed = new WeakMap<ArrayBuffer, Font>()
const open = (b: ArrayBuffer): Font => { let f = parsed.get(b); if (!f) { f = parse(b); parsed.set(b, f) } return f }
export const loadCardFonts = (b: CardFontBytes): CardFonts => ({
  geist: { bold: open(b.geistBold), regular: open(b.geistRegular) },
  pretendard: { bold: open(b.pretendardBold), regular: open(b.pretendardRegular) },
})

// ---- 배치 ----
type Box = [number, number, number, number]
export type CardItem =
  | { kind: 'rect'; bbox: Box; fill: string }
  | { kind: 'mark'; bbox: Box; svg: string }
  | { kind: 'text'; role: string; bbox: Box; d: string; x: number; y: number; scale: number; fill: string; opacity: number; pt: number; overflow: boolean }
export interface CardFace {
  side: 'front' | 'back'
  w: number; h: number; bleed: number; safe: number
  bgFill: string; defs: string
  items: CardItem[]
  warnings: string[]
}

const MM_PT = 25.4 / 72
const r2 = (n: number) => +n.toFixed(2)
const inBox = (b: Box, o: Box) => b[0] >= o[0] - 1e-6 && b[1] >= o[1] - 1e-6 && b[2] <= o[2] + 1e-6 && b[3] <= o[3] + 1e-6

interface TextOpts { weight: 'bold' | 'regular'; pt: number; maxW: number; align: 'start' | 'middle' | 'end'; x: number; y: number; fill: string; opacity?: number; role: string }
/** 글자를 윤곽선으로 놓음. 칸 폭에 맞춰 pt 를 줄이다가 MIN_PT 아래로 가야 하면 MIN_PT 로 두고 overflow */
function setText(fonts: CardFonts, text: string, o: TextOpts): Extract<CardItem, { kind: 'text' }> | null {
  const s = text.trim()
  if (!s) return null
  const f = fonts[fontFor(s, 'geist')][o.weight]
  const ol = outlineFont(f, s, 100, -100 * (o.weight === 'bold' ? 0.015 : 0))
  if (!ol.d) return null // 글꼴에 있는 글자가 없음
  const perPt = (ol.width * MM_PT) / 100 // pt 1 당 가로 mm
  let pt = o.pt, overflow = false
  if (perPt * pt > o.maxW) { pt = Math.floor((o.maxW / perPt) * 10) / 10; if (pt < MIN_PT) { pt = MIN_PT; overflow = true } }
  const scale = (pt * MM_PT) / 100, w = ol.width * scale
  const x = o.align === 'start' ? o.x : o.align === 'end' ? o.x - w : o.x - w / 2
  const [bx0, by0, bx1, by1] = boxOfD(ol.d)
  return { kind: 'text', role: o.role, d: ol.d, x: r2(x), y: o.y, scale, fill: o.fill, opacity: o.opacity ?? 1, pt, overflow, bbox: [x + bx0 * scale, o.y + by0 * scale, x + bx1 * scale, o.y + by1 * scale] }
}
const textW = (t: Extract<CardItem, { kind: 'text' }>) => t.bbox[2] - t.bbox[0]

/** 마크 SVG 를 (x,y) size 정사각에 놓는 조각 */
function markItem(b: Brand, x: number, y: number, size: number, color: string, accent: string, tone: string, gid: string): CardItem {
  const svg = markSVG(b.mark, { color, accent, tone, gid }).replace('<svg ', `<svg x="${r2(x)}" y="${r2(y)}" width="${r2(size)}" height="${r2(size)}" `)
  return { kind: 'mark', svg, bbox: [x, y, x + size, y + size] }
}

function gradient(b: Brand, side: string): { fill: string; defs: string } {
  const bg = b.bg, p = b.colors.primary
  if (side !== 'front' || !bg || bg.kind !== 'gradient') return { fill: p, defs: '' }
  const end = '#' + [1, 3, 5].map((i) => Math.round(parseInt(p.slice(i, i + 2), 16) * 0.55).toString(16).padStart(2, '0')).join('')
  const a = ((bg.angle - 90) * Math.PI) / 180, id = `cdg-${side}`
  const g = bg.grad === 'radial'
    ? `<radialGradient id="${id}" cx="0.5" cy="0.5" r="0.71"><stop offset="0" stop-color="${p}"/><stop offset="1" stop-color="${end}"/></radialGradient>`
    : `<linearGradient id="${id}" x1="${r2(0.5 - Math.cos(a) / 2)}" y1="${r2(0.5 - Math.sin(a) / 2)}" x2="${r2(0.5 + Math.cos(a) / 2)}" y2="${r2(0.5 + Math.sin(a) / 2)}"><stop offset="0" stop-color="${p}"/><stop offset="1" stop-color="${end}"/></linearGradient>`
  return { fill: `url(#${id})`, defs: g }
}

const ROLE_LABEL: Record<string, string> = { name: '이름', role: '직함', phone: '전화', email: '메일', web: '웹', brand: '브랜드 이름' }

export function layoutCard(b: Brand, side: 'front' | 'back', size: CardSize, info: CardInfo, fonts: CardFonts): CardFace {
  const z = sizeSpec(size), W = z.w, H = z.h, s = z.safe, c = b.colors
  const x0 = s, x1 = W - s, y0 = s, y1 = H - s, items: CardItem[] = [], warnings: string[] = []
  const add = (t: CardItem | null) => { if (t) { items.push(t); if (t.kind === 'text' && t.overflow) warnings.push(`${ROLE_LABEL[t.role] ?? t.role} 넘침, ${MIN_PT}pt 에서도 칸 폭 초과`) } }
  let bg: { fill: string; defs: string }

  if (side === 'front') {
    bg = gradient(b, 'front')
    const fg = onColor(c.primary)
    if (contrast(c.primary, fg) < 3) warnings.push('앞면 글자 대비 부족, 주색을 더 밝게 또는 어둡게')
    if (b.mark.kind === 'wordmark') add(markItem(b, (W - 36) / 2, (H - 36) / 2, 36, fg, fg, fg, 'cf'))
    else {
      const M = 17, gap = 5, cap = 3.6, top = (H - (M + gap + cap)) / 2
      add(markItem(b, (W - M) / 2, top, M, fg, fg, fg, 'cf'))
      add(setText(fonts, b.name, { weight: 'bold', pt: 14, maxW: W - 2 * s, align: 'middle', x: W / 2, y: top + M + gap + cap, fill: fg, role: 'brand' }))
    }
  } else {
    bg = { fill: c.paper, defs: '' }
    const M = 9
    add(markItem(b, x1 - M, y0, M, c.primary, c.secondary, accentOf(c), 'cb'))
    add({ kind: 'rect', bbox: [x0, y0 + 0.5, x0 + 7, y0 + 1.4], fill: c.secondary })
    const nameY = y0 + 7.4
    add(setText(fonts, info.name, { weight: 'bold', pt: 14, maxW: x1 - x0 - M - 3, align: 'start', x: x0, y: nameY, fill: c.ink, role: 'name' }))
    add(setText(fonts, info.role, { weight: 'regular', pt: 8.5, maxW: x1 - x0 - M - 3, align: 'start', x: x0, y: nameY + 5, fill: c.ink, opacity: 0.62, role: 'role' }))
    const rows = ([['phone', info.phone], ['email', info.email], ['web', info.web]] as const).filter(([, v]) => v.trim())
    const last = y1 - 0.9
    const brand = setText(fonts, b.name, { weight: 'bold', pt: 7, maxW: 30, align: 'end', x: x1, y: last, fill: c.ink, opacity: 0.5, role: 'brand' })
    const maxW = x1 - x0 - (brand ? textW(brand) + 4 : 0)
    rows.forEach(([k, v], i) => add(setText(fonts, v, { weight: 'regular', pt: 8, maxW, align: 'start', x: x0, y: last - (rows.length - 1 - i) * 4.4, fill: c.ink, opacity: 0.85, role: k })))
    add(brand)
  }
  return { side, w: W, h: H, bleed: BLEED, safe: s, bgFill: bg.fill, defs: bg.defs, items, warnings }
}

/** 글자·마크·막대가 모두 안전 영역 안에 있는지(시험용). 밖에 있는 조각을 돌려줌 */
export function outsideSafe(face: CardFace): CardItem[] {
  const safe: Box = [face.safe, face.safe, face.w - face.safe, face.h - face.safe]
  return face.items.filter((i) => !inBox(i.bbox, safe))
}

export interface SvgOpts { bleed?: boolean; guides?: { trim?: boolean; safe?: boolean }; px?: [number, number] }
/** 한 면의 SVG. bleed 면 재단 여백까지(인쇄용), 아니면 재단 크기만(PNG). guides 는 화면 미리보기용 점선 */
export function cardSVG(face: CardFace, o: SvgOpts = {}): string {
  const bl = o.bleed ? face.bleed : 0, e = face.bleed
  const vw = face.w + 2 * bl, vh = face.h + 2 * bl, dim = o.px ? ` width="${o.px[0]}" height="${o.px[1]}"` : ''
  const body = face.items.map((i) => {
    if (i.kind === 'rect') return `<rect x="${r2(i.bbox[0])}" y="${r2(i.bbox[1])}" width="${r2(i.bbox[2] - i.bbox[0])}" height="${r2(i.bbox[3] - i.bbox[1])}" fill="${i.fill}"/>`
    if (i.kind === 'mark') return i.svg
    return `<path transform="translate(${i.x} ${i.y}) scale(${+i.scale.toFixed(6)})" d="${i.d}" fill="${i.fill}"${i.opacity < 1 ? ` fill-opacity="${i.opacity}"` : ''}/>`
  }).join('')
  const g = o.guides
  const lines = (g?.trim ? `<rect x="0" y="0" width="${face.w}" height="${face.h}" fill="none" stroke="#ff3b6b" stroke-width="0.25" stroke-dasharray="1.2 0.8"/>` : '')
    + (g?.safe ? `<rect x="${face.safe}" y="${face.safe}" width="${r2(face.w - 2 * face.safe)}" height="${r2(face.h - 2 * face.safe)}" fill="none" stroke="#2f9bff" stroke-width="0.2" stroke-dasharray="0.8 0.8"/>` : '')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-bl} ${-bl} ${r2(vw)} ${r2(vh)}"${dim}><defs>${face.defs}</defs><rect x="${-e}" y="${-e}" width="${r2(face.w + 2 * e)}" height="${r2(face.h + 2 * e)}" fill="${face.bgFill}"/>${body}${lines}</svg>`
}
