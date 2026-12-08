// 자체 심볼 모음(선 결 첫 판). 분류마다 JSON 한 파일, 항목은 획 JSON
import type { Stroke } from '../engine/stroke.ts'
import geometry from './marks/geometry.json'
import rhythm from './marks/rhythm.json'
import metaphor from './marks/metaphor.json'

export type LibCat = 'geometry' | 'letter' | 'rhythm' | 'nature' | 'metaphor' | 'module'
export interface LibMark {
  id: string
  cat: LibCat
  name: { en: string; ko: string }
  look: string[]
  by: 'hand' | 'ai-picked'
  at: string
  desc: string
  strokes: Stroke[]
}

export const LIBRARY = [...geometry, ...rhythm, ...metaphor] as unknown as LibMark[]

// 면 마크(v2) 샘플. 파일 하나가 마크 하나(src/library/marks-v2). 이름은 id 에서, 설명은 reason 에서 가져옴
import type { MarkV2 } from '../engine/stroke-v2.ts'
export interface LibMarkV2 { id: string; cat: 'shapes'; name: { en: string; ko: string }; look: string[]; by: 'hand'; at: string; desc: string; mark: MarkV2 }
const v2Files = import.meta.glob('./marks-v2/*.json', { eager: true, import: 'default' }) as Record<string, MarkV2>
export const LIBRARY_V2: LibMarkV2[] = Object.values(v2Files)
  .sort((a, b) => a.id.localeCompare(b.id))
  .map((mark) => ({
    id: mark.id, cat: 'shapes', by: 'hand', at: '2026-12-08', look: ['solid'], desc: mark.reason, mark,
    name: { en: mark.id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' '), ko: mark.reason },
  }))
