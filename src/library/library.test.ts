import { describe, expect, it } from 'vitest'
import { validateMark } from '../engine/stroke.ts'
import { validateMarkV2 } from '../engine/check-v2.ts'
import { LIBRARY, LIBRARY_V2 } from './index.ts'

describe('자체 심볼 모음', () => {
  it('항목이 있고 id 가 겹치지 않음', () => {
    expect(LIBRARY.length).toBeGreaterThanOrEqual(15)
    expect(new Set(LIBRARY.map((m) => m.id)).size).toBe(LIBRARY.length)
  })
  it('모든 항목이 엔진 검사를 통과함', () => {
    for (const m of LIBRARY) {
      const r = validateMark(m.strokes)
      expect(r.errors.map((e) => e.message), m.id).toEqual([])
    }
  })
  it('이름·설명·결 태그가 채워져 있음', () => {
    for (const m of LIBRARY) {
      expect(m.name.en && m.name.ko && m.desc && m.look.length, m.id).toBeTruthy()
    }
  })
  it('면 마크 샘플 34개가 들어 있고 오류 없이 통과함', () => {
    expect(LIBRARY_V2.length).toBe(34)
    expect(new Set(LIBRARY_V2.map((m) => m.id)).size).toBe(34)
    for (const m of LIBRARY_V2) expect(validateMarkV2(m.mark).errors.map((e) => e.message), m.id).toEqual([])
  })
})
