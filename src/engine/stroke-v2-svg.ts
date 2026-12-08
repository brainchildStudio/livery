// 획 JSON v2 평면 SVG. 면은 영역(Region) 경로를 evenodd 로 채우고, 굵기가 같은 획은 stroke, 가변 굵기 획은 윤곽 면으로 그림.
// 색은 역할(primary·secondary·accent·ink)을 팔레트에서 채우고, mono 를 주면 한 색의 농도 차로 자동 변환함
import { DARK } from './brand.ts'
import { boxOf, resolveMark, type Region, type Resolved } from './resolve-v2.ts'
import { flattenSub, outlineOf, strokeOutline, subD, widthOf, type MarkV2, type Role, type StrokeV2 } from './stroke-v2.ts'

const f3 = (n: number) => +n.toFixed(3)
const polyD = (p: [number, number][]) => 'M' + p.map(([x, y]) => `${f3(x)} ${f3(y)}`).join('L') + 'Z'

export interface Palette { primary: string; secondary: string; accent?: string; ink: string }
/** 단색 판에서 역할별 농도. 겹치거나 맞닿은 조각이 구분되도록 단계를 둠 */
export const MONO_ALPHA: Record<Role, number> = { primary: 1, ink: 1, accent: 0.7, secondary: 0.45 }

export interface SvgV2Opts {
  colors: Palette
  mono?: string // 지정하면 모든 역할을 이 한 색(농도만 다름)으로
  plate?: number // 지정하면 면을 외곽선 판(안쪽으로 이 두께)으로
  pad?: number
  size?: number
  bg?: string
  bgRadius?: number
  fit?: number
}

/** 역할 -> { 채움 색, 투명도 } */
export function roleFill(role: Role, alpha: number, o: Pick<SvgV2Opts, 'colors' | 'mono'>): { fill: string; op: number } {
  if (o.mono) return { fill: o.mono, op: MONO_ALPHA[role] * alpha }
  const c = o.colors
  return { fill: role === 'accent' ? (c.accent ?? c.secondary) : c[role], op: alpha }
}
const opAttr = (op: number) => (op < 1 ? ` fill-opacity="${f3(op)}"` : '')
export const regionD = (r: Region) => r.rings.map((g) => polyD(g)).join('')

function strokeEl(s: StrokeV2, o: Pick<SvgV2Opts, 'colors' | 'mono'>): string {
  const [w0, w1] = widthOf(s), { fill, op } = roleFill(s.ink ?? 'primary', s.alpha ?? 1, o)
  if (w0 === w1) return `<path d="${subD(s)}" fill="none" stroke="${fill}"${op < 1 ? ` stroke-opacity="${f3(op)}"` : ''} stroke-width="${w0}" stroke-linecap="${s.cap ?? 'butt'}" stroke-linejoin="miter"/>`
  return `<path d="${polyD(outlineOf(s))}" fill="${fill}"${opAttr(op)}/>`
}

/** v2 평면 심볼 SVG. viewBox 는 정사각형, 모양 상자의 가운데에 맞춤 */
export function symbolSVGv2(m: MarkV2, o: SvgV2Opts): string {
  const res = resolveMark(m, { plate: o.plate })
  const [x0, y0, x1, y1] = boxOf(res)
  const side = Math.max(x1 - x0, y1 - y0) + 2 * (o.pad ?? 4), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  let vb: [number, number, number] = [cx - side / 2, cy - side / 2, side], bgEl = ''
  if (o.bg) {
    const S = side / (o.fit ?? 0.62)
    vb = [cx - S / 2, cy - S / 2, S]
    bgEl = `<rect x="${f3(vb[0])}" y="${f3(vb[1])}" width="${f3(S)}" height="${f3(S)}" rx="${f3(S * (o.bgRadius ?? 0))}" fill="${o.bg}"/>`
  }
  const body = res.regions.map((r) => { const { fill, op } = roleFill(r.ink, r.alpha, o); return `<path d="${regionD(r)}" fill="${fill}"${opAttr(op)} fill-rule="evenodd"/>` }).join('') + res.strokes.map((s) => strokeEl(s, o)).join('')
  const dim = o.size ? ` width="${o.size}" height="${o.size}"` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f3(vb[0])} ${f3(vb[1])} ${f3(vb[2])} ${f3(vb[2])}"${dim}>${bgEl}${body}</svg>`
}

/**
 * 16·32px 파비콘 전용. 큰 그림을 줄이지 않고 픽셀 좌표에서 다시 그림:
 * 꼭짓점이 적은 면(직선 도형)은 정수 px 에 맞추고, 획은 굵게(최소 2px)
 */
export function faviconSmallSVGv2(m: MarkV2, px: number, o: { colors: Palette; mono?: string; bg?: string }): string {
  const res: Resolved = resolveMark(m)
  const [x0, y0, x1, y1] = boxOf(res), ext = Math.max(x1 - x0, y1 - y0)
  const k = (px * 0.88) / ext
  const ox = px / 2 - ((x0 + x1) / 2) * k, oy = px / 2 - ((y0 + y1) / 2) * k
  const T = (p: [number, number]): [number, number] => [p[0] * k + ox, p[1] * k + oy]
  const out: string[] = []
  for (const r of res.regions) {
    const snap = r.rings.every((g) => g.length <= 16)
    const rings = r.rings.map((g) => g.map(T).map(([x, y]): [number, number] => (snap ? [Math.round(x), Math.round(y)] : [f3(x), f3(y)])))
    const { fill, op } = roleFill(r.ink, r.alpha, o)
    out.push(`<path d="${rings.map(polyD).join('')}" fill="${fill}"${opAttr(op)} fill-rule="evenodd"/>`)
  }
  for (const s of res.strokes) {
    const [w0, w1] = widthOf(s), pts = flattenSub(s).map(T), { fill, op } = roleFill(s.ink ?? 'primary', s.alpha ?? 1, o)
    const w = (a: number) => Math.max(2, +(a * k * 1.15).toFixed(2))
    if (w0 === w1) out.push(`<path d="${'M' + pts.map(([x, y]) => `${f3(x)} ${f3(y)}`).join('L')}" fill="none" stroke="${fill}"${op < 1 ? ` stroke-opacity="${f3(op)}"` : ''} stroke-width="${w(w0)}" stroke-linecap="${s.cap ?? 'butt'}" stroke-linejoin="round"/>`)
    else {
      const cum = [0]; pts.forEach((p, i) => { if (i) cum.push(cum[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])) })
      const tot = cum[cum.length - 1] || 1
      out.push(`<path d="${polyD(strokeOutline(pts, (i) => w(w0) + ((w(w1) - w(w0)) * cum[i]) / tot, s.cap ?? 'butt'))}" fill="${fill}"${opAttr(op)}/>`)
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${px} ${px}" width="${px}" height="${px}"><rect width="${px}" height="${px}" rx="${f3(px * 0.2)}" fill="${o.bg ?? DARK}"/>${out.join('')}</svg>`
}
