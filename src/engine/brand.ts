import type { BgOpt, MarkSrc, StrokesSrc } from './mark.ts'

/** 색은 #rrggbb 한 가지만 받음(SVG·CSS·HTML 속성에 그대로 들어가므로). 아니면 null */
export const normHex = (v: unknown): string | null => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null)
export interface Colors { primary: string; secondary: string; ink: string; paper: string; accent?: string }
export interface Brand {
  slug: string
  name: string
  line: string
  field: string
  mood: string[]
  colors: Colors
  type: { head: string; body: string }
  finish: 'clay' | 'glass' | 'glaze' | 'satin'
  mark: MarkSrc
  bg?: BgOpt // 평면 앱 아이콘 바탕(없으면 단색)
  no?: string // 스튜디오 번호(Livery 자신만)
}

/** 손으로 쓴 예시는 모두 획 종류 */
export type SampleBrand = Brand & { mark: StrokesSrc }

export const DARK = '#121110'

export const FONTS: Record<string, { family: string; license: string; url: string; weights: string }> = {
  Geist: { family: 'Geist', license: 'SIL OFL 1.1', url: 'https://github.com/vercel/geist-font', weights: '400 · 500 · 600 · 700' },
  'Geist Mono': { family: 'Geist Mono', license: 'SIL OFL 1.1', url: 'https://github.com/vercel/geist-font', weights: '400 · 500' },
  Pretendard: { family: 'Pretendard', license: 'SIL OFL 1.1', url: 'https://github.com/orioncactus/pretendard', weights: '400 · 500 · 600 · 700' },
}

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
export function luminance(h: string): number {
  const [r, g, b] = hex(h).map(lin)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** WCAG 대비 비율 */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
/** 흰 글자·검은 글자 중 더 잘 읽히는 쪽 */
export const onColor = (bg: string) => (contrast(bg, '#ffffff') >= contrast(bg, '#111111') ? '#ffffff' : '#111111')

// 손으로 쓴 예시 셋. 획은 모두 56 격자, 선 굵기 6, 틈 10 기준
export const SAMPLES: SampleBrand[] = [
  {
    slug: 'livery', name: 'Livery', no: '07', field: '브랜드 킷 서비스', mood: ['통일감', '차분함', '정확함'],
    line: 'Your AI draws the mark. Livery makes the kit.',
    colors: { primary: '#e4489b', secondary: '#ffa6d4', ink: '#1a1215', paper: '#f7f1f3' },
    type: { head: 'Geist', body: 'Pretendard' }, finish: 'clay',
    mark: {
      kind: 'strokes', id: 'livery-stripes', reason: '도색 줄무늬 두 줄이 같은 곡선으로 꺾여 L 을 이룸. 안쪽 줄 위쪽이 불빛',
      strokes: [
        { start: [22, 6], ops: [['L', 22, 30], ['A', 30, 30, 8, 180, 90]], lit: [22, 6, 22, 30] },
        { start: [30, 38], ops: [['L', 50, 38]] },
        { start: [8, 6], ops: [['L', 8, 30], ['A', 30, 30, 22, 180, 90], ['L', 50, 52]] },
      ],
    },
  },
  {
    slug: 'pellam', name: 'Pellam', field: '반려식물 관리 앱', mood: ['싱싱함', '가벼움', '또렷함'],
    line: '물 주는 날을 놓치지 않는 식물 일지',
    colors: { primary: '#9bd62c', secondary: '#e3ff8f', ink: '#141a0c', paper: '#f4f7ea' },
    type: { head: 'Geist', body: 'Pretendard' }, finish: 'glaze',
    mark: {
      kind: 'strokes', id: 'pellam-p', reason: 'P 자를 한 줄로 열어 둠. 열린 끝이 새순처럼 빛남',
      strokes: [{ start: [3, 53], ops: [['L', 3, 3], ['L', 26, 3], ['A', 26, 19, 16, -90, 90], ['L', 14, 35]], lit: [0, 53, 0, 36] }],
    },
  },
  {
    slug: 'tidewell', name: 'Tidewell', field: '물때·낚시 기록 앱', mood: ['고요함', '깊이', '믿음직함'],
    line: '물때와 조과를 한 곳에 적어 두는 낚시 수첩',
    colors: { primary: '#3a73ff', secondary: '#9fd6ff', ink: '#0d1426', paper: '#eef3fb' },
    type: { head: 'Geist', body: 'Pretendard' }, finish: 'glass',
    mark: {
      kind: 'strokes', id: 'tidewell-wave', reason: '위의 물결과 아래의 우물. 우물 가장자리만 수면처럼 빛남',
      strokes: [
        { start: [4, 14], ops: [['A', 12, 14, 8, 180, 360], ['A', 28, 14, 8, 180, 0], ['A', 44, 14, 8, 180, 360]] },
        { start: [16, 37], ops: [['L', 16, 41], ['A', 28, 41, 12, 180, 0], ['L', 40, 37]], lit: [0, 53, 0, 37] },
      ],
    },
  },
]

const toHsl = (h: string): [number, number, number] => {
  const [r, g, b] = hex(h), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
  if (!d) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1))
  const hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [(hh * 60 + 360) % 360, s, l]
}
const fromHsl = (h: number, s: number, l: number) => {
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => { const k = (n + h / 30) % 12; return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, '0') }
  return `#${f(0)}${f(8)}${f(4)}`
}
/** 강조색(accent). 없으면 주색에서 색상을 크게 돌려 또렷한 한 색을 만듦(색상 +150도) */
export function accentOf(c: Colors): string {
  if (c.accent) return c.accent
  const [h, s, l] = toHsl(c.primary)
  return fromHsl((h + 150) % 360, Math.max(0.7, Math.min(s, 0.95)), l < 0.45 ? 0.62 : 0.55)
}
