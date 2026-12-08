import { describe, expect, test } from 'vitest'
import { screen } from './index'

describe('HM 와이어', () => {
  test('등록 id 와 상태 key 순서는 WIRE-STATES.md 와 같다', () => {
    expect(screen.id).toBe('HM')
    expect(screen.states.map((s) => s.key)).toEqual('first,list,noai,new'.split(','))
  })
  test('label 은 Flow 단계 번호로 시작하고 em-dash 가 없다', () => {
    for (const s of screen.states) {
      expect(s.label).toMatch(/^F\d+-\d+ /)
      expect(s.label).not.toContain('—')
    }
  })
})
