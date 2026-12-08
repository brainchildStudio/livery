// 심볼 원본(MarkSrc): 획 · 모노그램 · 엠블럼 · 워드마크 · 올린 SVG. LOGO-CARD 3절
import type { Mark } from './stroke.ts'
import { cleanSvg } from './svg-clean.ts'
import { parseMarkV2, type MarkV2 } from './stroke-v2.ts'

export type MarkFont = 'geist' | 'pretendard'
export type StrokesSrc = Mark & { kind: 'strokes' }
export interface MonogramSrc { kind: 'monogram'; text: string; font: MarkFont }
export interface EmblemSrc { kind: 'emblem'; text: string; font: MarkFont; ring: 'thin' | 'bold' }
export interface WordmarkSrc { kind: 'wordmark'; text: string; font: MarkFont }
export interface SvgSrc { kind: 'svg'; name: string; svg: string }
/** 면 중심 v2 마크(STROKE-V2.md). 색은 역할로 쓰고 브랜드 색에서 채움 */
export type ShapesSrc = MarkV2 & { kind: 'shapes' }
export type MarkSrc = StrokesSrc | ShapesSrc | MonogramSrc | EmblemSrc | WordmarkSrc | SvgSrc
export type MarkKind = MarkSrc['kind']
export type TextSrc = MonogramSrc | EmblemSrc | WordmarkSrc

export type BgTone = 'dark' | 'light' | 'brand'
export interface BgOpt { kind: 'solid' | 'gradient'; grad: 'linear' | 'radial'; angle: number; tone?: BgTone } // tone 없으면 dark
export const DEFAULT_BG: BgOpt = { kind: 'solid', grad: 'linear', angle: 135 }

export const isShapes = (m: MarkSrc | null | undefined): m is ShapesSrc => m?.kind === 'shapes'
export const asShapes = (m: MarkV2): ShapesSrc => ({ ...m, kind: 'shapes' })
export const isStrokes = (m: MarkSrc | null | undefined): m is StrokesSrc => m?.kind === 'strokes'
/** 획 종류면 AI 가 다루는 Mark(종류 표시 뺀 것), 아니면 null */
export function strokesOf(m: MarkSrc | null | undefined): Mark | null {
  return isStrokes(m) ? { id: m.id, reason: m.reason, strokes: m.strokes } : null
}
/** AI 가 다루는 안(획 또는 면). 글자·올린 SVG 는 null */
export const aiMarkOf = (m: MarkSrc | null | undefined): AnyMark | null => (isShapes(m) ? m : strokesOf(m))
/** AI 가 내는 안: 획(v1) 또는 면(v2) */
export type AnyMark = Mark | ShapesSrc
export const isV2Mark = (m: AnyMark): m is ShapesSrc => (m as ShapesSrc).kind === 'shapes'
/** 안을 심볼 원본으로 */
export const srcOf = (m: AnyMark): MarkSrc => (isV2Mark(m) ? m : asStrokes(m))
export const asStrokes = (m: Mark): StrokesSrc => ({ kind: 'strokes', id: m.id, reason: m.reason, strokes: m.strokes })

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const okPt = (v: unknown) => Array.isArray(v) && v.length === 2 && v.every(finite)
const okStrokeOp = (o: unknown) => Array.isArray(o) && ((o[0] === 'L' && o.length === 3) || (o[0] === 'A' && o.length === 6)) && o.slice(1).every(finite)
/** 획(v1) 모양 확인: 좌표·각도는 모두 유한한 숫자여야 함(SVG path 에 그대로 들어가므로) */
function readStrokesV1(raw: Record<string, unknown>): StrokesSrc | null {
  if (!Array.isArray(raw.strokes)) return null
  const strokes: Mark['strokes'] = []
  for (const s of raw.strokes as unknown[]) {
    if (!isObj(s) || !okPt(s.start) || !Array.isArray(s.ops) || !s.ops.every(okStrokeOp)) return null
    if (s.lit !== undefined && !(Array.isArray(s.lit) && s.lit.length === 4 && s.lit.every(finite))) return null
    const st = { start: [...(s.start as [number, number])] as [number, number], ops: (s.ops as Mark['strokes'][number]['ops']).map((o) => [...o] as typeof o) }
    strokes.push(s.lit ? { ...st, lit: [...(s.lit as [number, number, number, number])] as [number, number, number, number] } : st)
  }
  return { kind: 'strokes', id: typeof raw.id === 'string' ? raw.id : '', reason: String(raw.reason ?? ''), strokes }
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const FONTS: string[] = ['geist', 'pretendard']

/** 저장된 값을 읽음. 종류 없는 옛 기록·옛 백업은 획으로 봄. 못 읽으면 null */
export function readMark(raw: unknown): MarkSrc | null {
  if (!isObj(raw)) return null
  if (raw.kind === 'shapes' || raw.version === 2) { const v = parseMarkV2(raw); return v ? asShapes(v) : null }
  if (raw.kind === undefined || raw.kind === 'strokes') return readStrokesV1(raw)
  const font = FONTS.includes(raw.font as string) ? (raw.font as MarkFont) : 'geist'
  switch (raw.kind) {
    case 'monogram': return typeof raw.text === 'string' ? { kind: 'monogram', text: raw.text, font } : null
    case 'wordmark': return typeof raw.text === 'string' ? { kind: 'wordmark', text: raw.text, font } : null
    case 'emblem': return typeof raw.text === 'string' ? { kind: 'emblem', text: raw.text, font, ring: raw.ring === 'bold' ? 'bold' : 'thin' } : null
    case 'svg': { // 저장소·백업에서 온 SVG 도 올릴 때와 같은 정리를 다시 거침(새로 써서 내보내는 방식이라 거르고 남는 것이 없음)
      if (typeof raw.svg !== 'string') return null
      try { return { kind: 'svg', name: String(raw.name ?? 'symbol.svg'), svg: cleanSvg(raw.svg).svg } } catch { return null }
    }
    default: return null
  }
}

/** 점 목록 → 그 한계 상자 */
export function boxOfPoints(pts: [number, number][]): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
  return [x0, y0, x1, y1]
}
