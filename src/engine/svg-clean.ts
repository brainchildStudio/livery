// 올린 SVG 정리(LOGO-CARD 4-4). 글을 한 줄씩 읽어 허용한 요소·속성만 다시 써서 내보냄(지우는 방식이 아니라 새로 쓰는 방식)
// script · foreignObject · image · use · 스타일 시트 · on* 속성 · 외부 href 는 다시 쓸 때 그대로 사라짐. text 는 거절, 색은 한 색(currentColor)
export const SVG_MAX_BYTES = 200 * 1024
export const SVG_MAX_SHAPES = 300

export class SvgReject extends Error {}
export interface Cleaned { svg: string; warnings: string[] }

const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'polygon', 'polyline', 'line'])
const GEOM = ['d', 'points', 'x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r', 'x1', 'y1', 'x2', 'y2']
const INHERIT = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'fill-rule', 'stroke-miterlimit']
const SAFE_NUM = /^[\w\s.,()+\-%]*$/
const ENUM: Record<string, string[]> = { 'stroke-linecap': ['butt', 'round', 'square'], 'stroke-linejoin': ['miter', 'round', 'bevel', 'arcs', 'miter-clip'], 'fill-rule': ['nonzero', 'evenodd'] }
const TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<(\/?)([A-Za-z][\w:.-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g
const ATTR = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g

const num = (s: string) => s.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)?.map(Number) ?? []

function attrsOf(src: string): Record<string, string> {
  const a: Record<string, string> = {}
  for (const m of src.matchAll(ATTR)) a[m[1].toLowerCase()] = m[2] ?? m[3] ?? ''
  const st = a.style
  if (st) for (const decl of st.split(';')) { const i = decl.indexOf(':'); if (i > 0) a[decl.slice(0, i).trim().toLowerCase()] = decl.slice(i + 1).trim() }
  return a
}

export function cleanSvg(raw: string): Cleaned {
  if (new TextEncoder().encode(raw).length > SVG_MAX_BYTES) throw new SvgReject('파일이 200KB 를 넘음')
  if (!/<svg[\s>]/i.test(raw)) throw new SvgReject('SVG 파일이 아님')
  if (/<\s*(?:[\w-]+:)?(?:text|tspan|textpath)[\s>/]/i.test(raw)) throw new SvgReject('글자가 들어 있음. 글자를 윤곽선으로 바꿔 올리기')

  type Frame = { keep: boolean; props: Record<string, string> }
  const stack: Frame[] = []
  const out: string[] = []
  const colors = new Set<string>()
  let shapes = 0, root: Record<string, string> | null = null

  for (const m of raw.matchAll(TOKEN)) {
    if (m[2] === undefined) continue
    const closing = m[1] === '/', name = m[2].toLowerCase().replace(/^svg:/, ''), body = m[3], selfClose = /\/\s*$/.test(body)
    if (closing) {
      const f = stack.pop()
      if (f?.keep && name === 'g') out.push('</g>')
      continue
    }
    const parent = stack[stack.length - 1]
    const a = attrsOf(body)
    let keep = !!parent ? parent.keep : name === 'svg'
    if (!parent && name === 'svg') root = a
    else if (name !== 'g' && !SHAPES.has(name)) keep = false
    if (a.display === 'none' || a.visibility === 'hidden') keep = false
    const props = { ...(parent?.props ?? { fill: 'black' }) }
    for (const k of INHERIT) if (a[k] !== undefined) props[k] = a[k]
    if (keep && (name === 'g' || SHAPES.has(name))) {
      const tr = a.transform && SAFE_NUM.test(a.transform) ? ` transform="${a.transform}"` : ''
      if (name === 'g') out.push(`<g${tr}>`)
      else {
        const fill = /^(none|transparent)$/i.test(props.fill) ? 'none' : 'currentColor'
        const stroke = props.stroke && !/^(none|transparent)$/i.test(props.stroke) ? 'currentColor' : 'none'
        for (const v of [props.fill, props.stroke]) if (v && !/^(none|transparent|currentcolor)$/i.test(v)) colors.add(v.trim().toLowerCase())
        let el = `<${name}`, hasGeom = false
        for (const k of GEOM) if (a[k] !== undefined && SAFE_NUM.test(a[k])) { el += ` ${k}="${a[k]}"`; if (k === 'd' || k === 'points' || k === 'r' || k === 'rx' || k === 'width' || k === 'x2') hasGeom = true }
        el += ` fill="${fill}"`
        if (stroke !== 'none') {
          el += ' stroke="currentColor"'
          const w = props['stroke-width']; if (w && SAFE_NUM.test(w)) el += ` stroke-width="${w}"`
          for (const k of ['stroke-linecap', 'stroke-linejoin'] as const) if (ENUM[k].includes(props[k])) el += ` ${k}="${props[k]}"`
        }
        if (ENUM['fill-rule'].includes(props['fill-rule'])) el += ` fill-rule="${props['fill-rule']}"`
        out.push(`${el}${tr}/>`)
        if (hasGeom || name === 'line') shapes++
      }
    }
    if (!selfClose) stack.push({ keep, props })
    else if (keep && name === 'g') out.push('</g>')
  }
  if (!root) throw new SvgReject('SVG 파일이 아님')
  if (shapes < 1) throw new SvgReject('그릴 경로가 없음')
  if (shapes > SVG_MAX_SHAPES) throw new SvgReject(`경로가 ${SVG_MAX_SHAPES}개를 넘음`)
  let vb = root.viewbox && /^[\d\s.,+\-eE]+$/.test(root.viewbox) ? num(root.viewbox) : []
  if (vb.length !== 4) { const w = num(root.width ?? '')[0], h = num(root.height ?? '')[0]; vb = w && h ? [0, 0, w, h] : [] }
  if (vb.length !== 4 || !vb.every(Number.isFinite) || !(vb[2] > 0 && vb[3] > 0)) throw new SvgReject('그림 상자의 크기를 알 수 없음')
  const warnings: string[] = []
  if (colors.size > 1) warnings.push('여러 색이 한 색으로 바뀜')
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}">${out.join('')}</svg>`, warnings }
}

const INNER = /^(?:<\/g>|<g(?: transform="[\w\s.,()+\-%]*")?>|<(?:path|rect|circle|ellipse|polygon|polyline|line)(?: (?:d|points|x|y|width|height|rx|ry|cx|cy|r|x1|y1|x2|y2|fill|stroke|stroke-width|stroke-linecap|stroke-linejoin|fill-rule|transform)="[\w\s.,()+\-%]*")*\/>)*$/

/** cleanSvg 가 만든 꼴에서 그림 상자와 속을 꺼냄. 정리된 꼴이 아니면(저장소·백업에서 온 날것) 던짐 */
export function svgParts(svg: string): { vb: [number, number, number, number]; inner: string } {
  const m = /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="([\d\s.,+\-eE]+)">([\s\S]*)<\/svg>$/.exec(svg)
  const vb = m ? num(m[1]) : []
  if (!m || vb.length !== 4 || !vb.every(Number.isFinite) || !INNER.test(m[2])) throw new Error('정리되지 않은 SVG')
  return { vb: vb as [number, number, number, number], inner: m[2] }
}
