import { describe, expect, it } from 'vitest'
import { STATES } from './data'
import { screen as ex } from '../EX'

const ED_KEYS = [
  'proposed', 'empty', 'proposing', 'partial', 'vary', 'letters', 'upload',
  'view-icon', 'view-logo', 'view-small', 'view-og', 'view-home',
  'rendering', 'actual', 'props', 'checks-zero', 'checks', 'ai-log',
  'versions', 'need-ai', 'mobile',
]

describe('ED, EX 상태 키', () => {
  it('ED 는 WIRE-STATES 의 21개 키를 같은 순서로 가짐', () => {
    expect(STATES.map((s) => s.key)).toEqual(ED_KEYS)
  })
  it('EX 는 네 상태', () => {
    expect(ex.states.map((s) => s.key)).toEqual(['default', 'warn', 'packing', 'done'])
  })
})
