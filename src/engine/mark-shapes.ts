// 글자·올린 SVG 심볼의 3D 용 면(획 종류는 scene3d 가 직접 다룸). 점 목록만 돌려줘 scene3d 와 서로 부르지 않음
// 56 격자 좌표(y 아래쪽). 브라우저에서만 돎(SVGLoader 가 DOMParser 를 씀)
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import type { MarkSrc } from './mark.ts'
import { inkBox, markSVG } from './mark-svg.ts'
import { svgParts } from './svg-clean.ts'

type Pt = [number, number]
export interface FlatShape { outer: Pt[]; holes: Pt[][] }
export interface FlatLine { pts: Pt[]; width: number }
export interface MarkShapes { shapes: FlatShape[]; lines: FlatLine[]; box: [number, number, number, number] }

const DIV = 12

/** 글자 윤곽선·올린 SVG 를 면(과 선)으로. 획 종류는 null */
export function markShapes(m: MarkSrc): MarkShapes | null {
  if (m.kind === 'strokes' || m.kind === 'shapes') return null
  const box = inkBox(m)
  let doc: string
  if (m.kind === 'svg') {
    const { vb, inner } = svgParts(m.svg), k = (box[2] - box[0]) / vb[2]
    doc = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><g color="#000" transform="translate(${box[0]} ${box[1]}) scale(${k}) translate(${-vb[0]} ${-vb[1]})">${inner}</g></svg>`
  } else doc = markSVG(m, { color: '#000' })
  const data = new SVGLoader().parse(doc)
  const shapes: FlatShape[] = [], lines: FlatLine[] = []
  for (const path of data.paths) {
    const st = (path.userData?.style ?? {}) as { fill?: string; stroke?: string; strokeWidth?: number }
    if (st.fill !== undefined && st.fill !== 'none') {
      for (const sh of SVGLoader.createShapes(path)) {
        const e = sh.extractPoints(DIV)
        shapes.push({ outer: e.shape.map((p) => [p.x, p.y] as Pt), holes: e.holes.map((h) => h.map((p) => [p.x, p.y] as Pt)) })
      }
    }
    if (st.stroke !== undefined && st.stroke !== 'none') {
      for (const sp of path.subPaths) lines.push({ pts: sp.getPoints(DIV).map((p) => [p.x, p.y] as Pt), width: (st.strokeWidth ?? 1) })
    }
  }
  return { shapes, lines, box }
}
