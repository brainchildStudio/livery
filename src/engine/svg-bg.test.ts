import { describe, expect, it } from 'vitest'
import { DARK, SAMPLES } from './brand.ts'
import { iconBg, iconFlatSVG } from './svg.ts'

describe('앱 아이콘 바탕(bg.tone)', () => {
  const b = SAMPLES[0]
  it('tone 에 따라 바탕색이 바뀜', () => {
    expect(iconBg(b)).toBe(DARK)
    expect(iconBg({ ...b, bg: { kind: 'solid', grad: 'linear', angle: 0, tone: 'light' } })).toBe(b.colors.paper)
    expect(iconBg({ ...b, bg: { kind: 'solid', grad: 'linear', angle: 0, tone: 'brand' } })).toBe(b.colors.primary)
    expect(iconFlatSVG({ ...b, bg: { kind: 'solid', grad: 'linear', angle: 0, tone: 'brand' } }, 64)).toContain(`fill="${b.colors.primary}"`)
  })
  it('그라데이션은 고른 바탕색으로 끝남', () => {
    const svg = iconFlatSVG({ ...b, bg: { kind: 'gradient', grad: 'linear', angle: 90, tone: 'light' } }, 64)
    expect(svg).toContain('url(#lvbg)')
    expect(svg).toContain(`stop-color="${b.colors.paper}"`)
  })
})
