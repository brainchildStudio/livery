// IA 3절 모델(Brand·Proposal·Version). 엔진의 Brand 는 toEngine 으로 만든다
import { SAMPLES, normHex, type Brand as EngineBrand, type Colors } from '../engine/brand.ts'
import { clampText, cleanText, graphemes, NAME_MAX } from '../engine/glyph.ts'
import { DEFAULT_BG, readMark, strokesOf, type AnyMark, type BgOpt, type BgTone, type MarkSrc } from '../engine/mark.ts'

export type Finish = EngineBrand['finish']
export type FontPair = { head: string; body: string }
export const BG_TONES: { id: BgTone; label: string }[] = [
  { id: 'dark', label: '어두운 바탕' }, { id: 'light', label: '밝은 바탕' }, { id: 'brand', label: '주색 바탕' },
]
export const BG_KINDS: { id: BgOpt['kind']; label: string }[] = [{ id: 'solid', label: '단색' }, { id: 'gradient', label: '그라데이션' }]
export const FINISHES: { id: Finish; label: string }[] = [
  { id: 'clay', label: '클레이' }, { id: 'glass', label: '유리' }, { id: 'glaze', label: '유약' }, { id: 'satin', label: '사틴' },
]
export const FONT_PAIRS: FontPair[] = [
  { head: 'Geist', body: 'Pretendard' },
  { head: 'Pretendard', body: 'Pretendard' },
  { head: 'Geist', body: 'Geist' },
]
export const ROLES: { id: keyof Colors; label: string }[] = [
  { id: 'primary', label: '주' }, { id: 'secondary', label: '보조' }, { id: 'ink', label: '글자' }, { id: 'paper', label: '바탕' },
]

export interface Snapshot { mark: MarkSrc | null; colors: Colors; type: FontPair; finish: Finish; bg?: BgOpt }
export interface BrandRec extends Snapshot {
  id: string
  name: string
  line: string
  field: string
  mood: string[]
  no?: string
  versionId: string | null
  createdAt: number
  updatedAt: number
}
export interface Proposal {
  id: string
  brandId: string
  batch: number
  mark: AnyMark
  reason: string
  errors: string[] // 비어 있지 않으면 검사 탈락
  kind?: 'propose' | 'vary'
}
/** AI 고치기 한 번(IA 3절 Review). mark 는 그 번에 보여 준 획(초안, 고침) */
export interface Review {
  round: 0 | 1
  shots: ['1024', '32']
  found: string[]
  fixed: boolean
  mark: AnyMark
}
export interface Version {
  id: string
  brandId: string
  parent?: string
  by: 'ai' | 'me' | 'fix'
  note: string
  snapshot: Snapshot
  at: number
  reviews?: Review[]
}

export const uid = () => crypto.randomUUID().slice(0, 8)
/** zip 폴더 이름·CSS 변수 이름. 한글 같은 글자도 남겨 어느 브랜드인지 알아볼 수 있게 함 */
export const slugify = (s: string) => [...s.normalize('NFC').trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-/, '')].slice(0, NAME_MAX).join('').replace(/-$/, '')

const FALLBACK_COLORS: Colors = { primary: '#6366f1', secondary: '#a5b4fc', ink: '#111111', paper: '#fafafa' }
/** 색은 #rrggbb 만 통과. 아니면 null(가져오기는 거절, 저장소 읽기는 safeColors 로 기본색) */
export function checkColors(c: unknown): Colors | null {
  if (!c || typeof c !== 'object') return null
  const r = c as Record<string, unknown>
  const primary = normHex(r.primary), secondary = normHex(r.secondary), ink = normHex(r.ink), paper = normHex(r.paper)
  if (!primary || !secondary || !ink || !paper) return null
  if (r.accent === undefined) return { primary, secondary, ink, paper }
  const accent = normHex(r.accent)
  return accent ? { primary, secondary, ink, paper, accent } : null
}
const safeColors = (c: unknown): Colors => {
  const r = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>
  const pick = (k: keyof Colors) => normHex(r[k]) ?? FALLBACK_COLORS[k]!
  return { primary: pick('primary'), secondary: pick('secondary'), ink: pick('ink'), paper: pick('paper'), ...(normHex(r.accent) ? { accent: normHex(r.accent)! } : {}) }
}
/** 제안·고치기에 든 마크를 읽어 다시 세움(획 또는 면만, 좌표는 유한한 숫자만). 못 읽으면 null */
export function readAnyMark(raw: unknown): AnyMark | null {
  const m = readMark(raw)
  if (!m) return null
  if (m.kind === 'shapes') return m
  return strokesOf(m)
}
export const normProposal = (p: Proposal): Proposal | null => {
  const mark = readAnyMark(p.mark)
  return mark ? { ...p, mark, errors: Array.isArray(p.errors) ? p.errors.map(String) : [], reason: String(p.reason ?? '') } : null
}

/** 저장돼 있던 값을 지금 모양으로: 종류 없는 옛 마크는 획으로, 바탕 없으면 기본 단색, 색은 #rrggbb 만(저장소·백업이 읽을 때 한 번 거침) */
export const normSnapshot = <T extends Snapshot>(s: T): T => ({ ...s, mark: s.mark ? readMark(s.mark) : null, colors: safeColors(s.colors), bg: s.bg ?? { ...DEFAULT_BG } })
export const normVersion = (v: Version): Version => ({
  ...v, snapshot: normSnapshot(v.snapshot),
  ...(v.reviews ? { reviews: v.reviews.flatMap((r) => { const mark = readAnyMark(r.mark); return mark ? [{ ...r, mark }] : [] }) } : {}),
})

export const snapshotOf = (b: Snapshot): Snapshot => structuredClone({ mark: b.mark, colors: b.colors, type: b.type, finish: b.finish, bg: b.bg ?? DEFAULT_BG })

function hsl(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => {
    const k = (n + h / 30) % 12
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(c * 255).toString(16).padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}
/** 이름에서 색 기본값(색 역할 넷)을 뽑음. 같은 이름이면 같은 색 */
export function defaultColors(name: string): Colors {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360
  return { primary: hsl(h, 0.72, 0.55), secondary: hsl(h, 0.85, 0.8), ink: hsl(h, 0.3, 0.09), paper: hsl(h, 0.35, 0.96) }
}

export function newBrand(name: string, line: string): BrandRec {
  const now = Date.now()
  name = cleanText(name).trim()
  return {
    id: uid(), name, line: line.trim(), field: '', mood: [], mark: null, bg: { ...DEFAULT_BG },
    colors: defaultColors(name), type: FONT_PAIRS[0], finish: 'clay', versionId: null, createdAt: now, updatedAt: now,
  }
}

export function fromSample(slug: string): BrandRec | null {
  const s = SAMPLES.find((x) => x.slug === slug)
  if (!s) return null
  const now = Date.now()
  return {
    id: uid(), name: s.name, line: s.line, field: s.field, mood: s.mood, no: s.no, mark: structuredClone(s.mark), bg: { ...DEFAULT_BG },
    colors: { ...s.colors }, type: { ...s.type }, finish: s.finish, versionId: null, createdAt: now, updatedAt: now,
  }
}

/** 이름을 바꿀 때: 옛 이름 그대로였던 워드마크 글자는 함께 바꿈(16자로 잘린 경우 포함) */
export function followName(mark: MarkSrc | null, from: string, to: string): MarkSrc | null {
  if (mark?.kind !== 'wordmark') return mark
  const text = clampText('wordmark', to)
  return text && clampText('wordmark', mark.text) === clampText('wordmark', from) ? { ...mark, text } : mark
}

/** 마크가 아직 없으면 null */
export function toEngine(b: BrandRec): EngineBrand | null {
  if (!b.mark) return null
  // 고치기 전에 저장된 안 보이는 글자·긴 이름도 로고와 킷에서는 정리해서 씀
  const name = graphemes(cleanText(b.name)).slice(0, NAME_MAX).join('')
  return {
    slug: slugify(name) || b.id, name, line: b.line, field: b.field, mood: b.mood,
    colors: b.colors, type: b.type, finish: b.finish, mark: b.mark, no: b.no, bg: b.bg,
  }
}
