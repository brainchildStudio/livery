// ED 편집기 와이어 고정 데이터. 예시 브랜드 하나, 56 격자 획 6안, 상태 21개.
// 획 문법은 LIVERY-IA 3절 Stroke 와 같다: 격자 56, 각도는 도, y 는 아래쪽.

export type Op = ['L', number, number] | ['A', number, number, number, number, number]
export interface Stroke {
  start: [number, number]
  ops: Op[]
}

const f = (n: number) => String(Math.round(n * 100) / 100)
const rad = (d: number) => (d * Math.PI) / 180

/** 획 하나를 SVG path 로. 호는 180도 이하 조각으로 나눠 그린다 */
export function strokePath(s: Stroke): string {
  let cur = s.start
  let d = `M${f(cur[0])} ${f(cur[1])}`
  for (const op of s.ops) {
    if (op[0] === 'L') {
      d += ` L${f(op[1])} ${f(op[2])}`
      cur = [op[1], op[2]]
      continue
    }
    const [, cx, cy, r, a0, a1] = op
    const at = (a: number): [number, number] => [cx + r * Math.cos(rad(a)), cy + r * Math.sin(rad(a))]
    const sp = at(a0)
    if (Math.hypot(cur[0] - sp[0], cur[1] - sp[1]) > 0.01) d += ` L${f(sp[0])} ${f(sp[1])}`
    const total = a1 - a0
    const n = Math.max(1, Math.ceil(Math.abs(total) / 180))
    for (let i = 1; i <= n; i++) {
      const p = at(a0 + (total / n) * i)
      d += ` A${r} ${r} 0 0 ${total > 0 ? 1 : 0} ${f(p[0])} ${f(p[1])}`
      cur = p
    }
  }
  return d
}

export interface MarkDef {
  id: string
  strokes: Stroke[]
  reason: string
}

export const MARKS: MarkDef[] = [
  { id: 'a', reason: '세로획과 반원 하나로 만든 P', strokes: [{ start: [20, 46], ops: [['L', 20, 10], ['A', 20, 24, 14, -90, 90]] }] },
  { id: 'b', reason: '반원 둘이 이어져 책장 넘김', strokes: [{ start: [28, 10], ops: [['A', 28, 19, 9, -90, 90], ['A', 28, 37, 9, -90, -270]] }] },
  {
    id: 'c',
    reason: '지붕 모양 안에 가로획 하나',
    strokes: [
      { start: [12, 42], ops: [['L', 28, 12], ['L', 44, 42]] },
      { start: [19, 32], ops: [['L', 37, 32]] },
    ],
  },
  {
    id: 'd',
    reason: '열린 고리와 가로획 하나',
    strokes: [
      { start: [28, 28], ops: [['A', 28, 28, 16, 30, 330]] },
      { start: [30, 28], ops: [['L', 44, 28]] },
    ],
  },
  { id: 'e', reason: '꺾인 한 획이 책장 모양', strokes: [{ start: [10, 38], ops: [['L', 19, 18], ['L', 28, 38], ['L', 37, 18], ['L', 46, 38]] }] },
  { id: 'f', reason: '삼각형 하나, 가장 단순한 안', strokes: [{ start: [28, 10], ops: [['L', 46, 42], ['L', 10, 42], ['L', 28, 10]] }] },
]

/** Livery 로고(앱 자체). 도색 줄무늬 두 줄이 꺾여 L */
export const LIVERY_LOGO: Stroke[] = [
  { start: [22, 6], ops: [['L', 22, 30], ['A', 30, 30, 8, 180, 90], ['L', 50, 38]] },
  { start: [8, 6], ops: [['L', 8, 30], ['A', 30, 30, 22, 180, 90], ['L', 50, 52]] },
]

export const BRAND = {
  name: 'Pellam',
  line: '동네 책방이 고른 책을 달마다 한 권씩',
  sentence: '동네 책방이 고른 책을 달마다 한 권씩 보내는 구독 서비스',
  mood: ['차분함', '단단함'],
  colors: { primary: '#E4572E', secondary: '#2E4A62', ink: '#15171C', paper: '#F3F1EC' },
  head: 'Bricolage Grotesque',
  body: 'Pretendard',
  version: 5,
}

export const SWATCH_SETS = ['#E4572E', '#2E4A62', '#3F7D5B', '#C9A227', '#7A4FB5', '#D9487B', '#2D6FD1', '#222831']

/* ---------- 변형 4 (굵기 축) ---------- */
export const VARIANTS = [
  { label: '굵기 4', width: 4 },
  { label: '굵기 5', width: 5 },
  { label: '굵기 7', width: 7 },
  { label: '굵기 8', width: 8 },
]
export const AXES = ['굵기', '끝', '기울기', '닫힘']

/* ---------- 점검 ---------- */
export interface Check {
  id: string
  sev: 'err' | 'warn'
  title: string
  where: string
  fix: 'safe' | 'ai'
  fixLabel: string
  /** 작은 크기 그림에 표시할 크기 */
  px: number
}
export const CHECKS: Check[] = [
  { id: 'contrast', sev: 'err', title: '대비 3.1 대 1', where: '주색 위에 바탕색, 기준 4.5 대 1', fix: 'safe', fixLabel: '바탕색 한 단계 밝게', px: 32 },
  { id: 'small', sev: 'warn', title: '16px 뭉개짐', where: '16px 에서 획 사이 1.4px', fix: 'safe', fixLabel: '굵기 6 에서 5 로', px: 16 },
  { id: 'space', sev: 'warn', title: '여백 부족', where: '안쪽 여백 3, 권장 8 이상', fix: 'ai', fixLabel: 'AI 고치기로', px: 32 },
]
export const PASSED = ['획 겹침 없음', '단색 판 읽힘']
export const ALL_RULES = ['16px 뭉개짐', '대비', '획 겹침', '여백', '단색 판']
export const SCORE_WITH = 86
export const SCORE_ZERO = 100

/* ---------- AI 기록 ---------- */
export const ROUNDS = [
  { name: '초안', width: 8, cap: 'butt' as const, found: ['32px 에서 획 사이가 붙음', '끝이 평평해 작은 크기에서 거침'], note: '찾은 것 2' },
  { name: '고침', width: 7, cap: 'round' as const, found: ['16px 에서 반원 안쪽이 아직 좁음'], note: '찾은 것 1' },
  { name: '최종', width: 6, cap: 'round' as const, found: [], note: '찾은 것 없음' },
]

/* ---------- 판 ---------- */
export interface Ver {
  n: number
  by: 'AI' | '나' | '고침'
  note: string
  at: string
  width: number
  cap: 'round' | 'butt'
}
export const VERSIONS: Ver[] = [
  { n: 5, by: 'AI', note: 'AI 고치기, 끝 모양', at: '14:32', width: 6, cap: 'round' },
  { n: 4, by: '고침', note: '안전한 고침, 여백 맞춤', at: '14:20', width: 6, cap: 'butt' },
  { n: 3, by: '나', note: '색, 주색 바꿈', at: '14:11', width: 7, cap: 'butt' },
  { n: 2, by: 'AI', note: '6안에서 1번 고름', at: '14:02', width: 7, cap: 'butt' },
  { n: 1, by: 'AI', note: '6안 도착', at: '13:58', width: 8, cap: 'butt' },
]

/* ---------- 상태 ---------- */
export type LeftTab = 'ai' | 'letters' | 'upload'
export type RightTab = 'props' | 'checks' | 'ai' | 'versions'
export type ViewId = 'mark' | 'icon' | 'logo' | 'small' | 'og' | 'home'
export type Cards = 'blank' | 'filling' | 'done' | 'partial' | 'vary'

export interface Scene {
  key: string
  left: LeftTab
  cards: Cards
  view: ViewId
  right: RightTab
  zero?: boolean
  rendering?: boolean
  actual?: boolean
  sheet?: 'need-ai'
  mobile?: boolean
  /** 판 미리보기 중 */
  preview?: boolean
  /** 글자·올리기로 만든 마크 */
  alt?: 'mono' | 'svg'
}

const S = (key: string, o: Partial<Scene> = {}): Scene => ({ key, left: 'ai', cards: 'done', view: 'mark', right: 'props', ...o })

export const SCENES: Scene[] = [
  S('proposed'),
  S('empty', { cards: 'blank' }),
  S('proposing', { cards: 'filling' }),
  S('partial', { cards: 'partial' }),
  S('vary', { cards: 'vary' }),
  S('letters', { left: 'letters', cards: 'done', alt: 'mono' }),
  S('upload', { left: 'upload', cards: 'done', alt: 'svg' }),
  S('view-icon', { cards: 'vary', view: 'icon' }),
  S('view-logo', { cards: 'vary', view: 'logo' }),
  S('view-small', { cards: 'vary', view: 'small' }),
  S('view-og', { cards: 'vary', view: 'og' }),
  S('view-home', { cards: 'vary', view: 'home' }),
  S('rendering', { cards: 'vary', view: 'icon', rendering: true }),
  S('actual', { cards: 'vary', view: 'icon', actual: true }),
  S('props', { cards: 'vary', view: 'icon', right: 'props' }),
  S('checks-zero', { cards: 'vary', right: 'checks', zero: true }),
  S('checks', { cards: 'vary', right: 'checks' }),
  S('ai-log', { cards: 'vary', right: 'ai' }),
  S('versions', { cards: 'vary', right: 'versions', preview: true }),
  S('need-ai', { cards: 'blank', sheet: 'need-ai' }),
  S('mobile', { cards: 'vary', mobile: true }),
]

export const STATES: { key: string; label: string }[] = [
  { key: 'proposed', label: 'F2 · 6안 도착' },
  { key: 'empty', label: 'F2 · 제안 전' },
  { key: 'proposing', label: 'F2 · 제안 중, 6칸 차오름' },
  { key: 'partial', label: 'F2 · 일부 탈락' },
  { key: 'vary', label: 'F4 · 고른 안과 변형 4' },
  { key: 'letters', label: 'F3 · 글자 탭' },
  { key: 'upload', label: 'F3 · 올리기 탭' },
  { key: 'view-icon', label: 'F8 · 앱 아이콘 3D' },
  { key: 'view-logo', label: 'F8 · 로고' },
  { key: 'view-small', label: 'F8 · 작은 크기' },
  { key: 'view-og', label: 'F8 · 공유 카드' },
  { key: 'view-home', label: 'F8 · 홈 화면 격자' },
  { key: 'rendering', label: 'F8 · 3D 그리는 중' },
  { key: 'actual', label: 'F8 · 실제 크기' },
  { key: 'props', label: 'F5 · 오른쪽 속성' },
  { key: 'checks-zero', label: 'F6 · 점검 0개' },
  { key: 'checks', label: 'F6 · 점검 있음' },
  { key: 'ai-log', label: 'F7 · AI 기록' },
  { key: 'versions', label: 'F11 · 판 목록' },
  { key: 'need-ai', label: 'F12 · AI 연결 필요 시트' },
  { key: 'mobile', label: '폰 폭' },
]

/** EX 시트 뒤에 깔리는 편집기 */
export const EX_BASE: Scene = S('ex-base', { cards: 'vary', view: 'icon', right: 'checks' })
export const EX_BASE_ZERO: Scene = { ...EX_BASE, zero: true }
