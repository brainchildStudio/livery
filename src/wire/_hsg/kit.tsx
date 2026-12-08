import type { CSSProperties, ReactNode } from 'react'

// HM·ST·GD 와이어가 같이 쓰는 조각. 이 폴더는 index.tsx 가 없어 registry 에 잡히지 않는다.
// 심볼은 56 격자 획 데이터(굵기 6 고정)로 두고 SVG 로 그린다.

export type Op = ['L', number, number] | ['A', number, number, number, number, number]
export interface Stroke {
  start: [number, number]
  ops: Op[]
}

const rad = (a: number) => (a * Math.PI) / 180

export function pathOf(s: Stroke): string {
  let d = `M${s.start[0]} ${s.start[1]}`
  for (const op of s.ops) {
    if (op[0] === 'L') {
      d += ` L${op[1]} ${op[2]}`
    } else {
      const [, cx, cy, r, a0, a1] = op
      const x = cx + r * Math.cos(rad(a1))
      const y = cy + r * Math.sin(rad(a1))
      d += ` A${r} ${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${a1 > a0 ? 1 : 0} ${x.toFixed(2)} ${y.toFixed(2)}`
    }
  }
  return d
}

export function Mark({
  strokes,
  size = 56,
  color = 'currentColor',
  width = 6,
  label,
  style,
}: {
  strokes: Stroke[]
  size?: number | string
  color?: string
  width?: number
  label?: string
  style?: CSSProperties
}) {
  return (
    <svg
      viewBox="0 0 56 56"
      width={size}
      height={size}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <g fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
        {strokes.map((s, i) => (
          <path key={i} d={pathOf(s)} />
        ))}
      </g>
    </svg>
  )
}

// ---- 심볼 데이터 (56 격자, 굵기 6) ----

// Livery 자기 마크: 도색 줄무늬 두 줄이 꺾여 L
export const LIVERY_MARK: Stroke[] = [
  { start: [22, 6], ops: [['L', 22, 30], ['A', 30, 30, 8, 180, 90]] },
  { start: [30, 38], ops: [['L', 50, 38]] },
  { start: [8, 6], ops: [['L', 8, 30], ['A', 30, 30, 22, 180, 90], ['L', 50, 52]] },
]

const MOSS: Stroke[] = [
  { start: [28, 48], ops: [['L', 28, 10]] },
  { start: [16, 24], ops: [['L', 28, 35], ['L', 40, 24]] },
  { start: [18, 12], ops: [['L', 28, 22], ['L', 38, 12]] },
]
const TIDE: Stroke[] = [
  {
    start: [7, 20],
    ops: [['A', 14, 20, 7, 180, 360], ['A', 28, 20, 7, 180, 0], ['A', 42, 20, 7, 180, 360]],
  },
  {
    start: [7, 37],
    ops: [['A', 14, 37, 7, 180, 360], ['A', 28, 37, 7, 180, 0], ['A', 42, 37, 7, 180, 360]],
  },
]
const KITE: Stroke[] = [
  { start: [28, 8], ops: [['L', 44, 26], ['L', 28, 44], ['L', 12, 26], ['L', 28, 8]] },
  { start: [28, 44], ops: [['L', 22, 50]] },
]
const KETTLE: Stroke[] = [
  { start: [12, 44], ops: [['L', 12, 30], ['A', 28, 30, 16, 180, 360], ['L', 44, 44], ['L', 12, 44]] },
  { start: [44, 32], ops: [['L', 51, 25]] },
]
const ORBIT: Stroke[] = [
  { start: [44, 28], ops: [['A', 28, 28, 16, 0, 180], ['A', 28, 28, 16, 180, 360]] },
  { start: [28, 28], ops: [['L', 28.1, 28]] },
]
const NODE: Stroke[] = [{ start: [14, 46], ops: [['L', 14, 10], ['L', 42, 46], ['L', 42, 10]] }]

// 가상의 이름만 쓴다. 실제 회사 이름 아님.
export interface SampleBrand {
  id: string
  name: string
  line: string
  mood: string[]
  strokes: Stroke[]
  primary: string
  secondary: string
  ink: string
  paper: string
}

export const EXAMPLES: SampleBrand[] = [
  {
    id: 'mossgrain',
    name: 'Mossgrain',
    line: '동네 빵집 정기배송',
    mood: ['따뜻함', '단단함', '자연'],
    strokes: MOSS,
    primary: '#2f6a4f',
    secondary: '#e8b04a',
    ink: '#13201a',
    paper: '#eef3ee',
  },
  {
    id: 'tidewell',
    name: 'Tidewell',
    line: '하루 물 마시기 기록',
    mood: ['가벼움', '맑음', '부드러움'],
    strokes: TIDE,
    primary: '#0f8f9e',
    secondary: '#f26b5b',
    ink: '#0c1a22',
    paper: '#eaf6f7',
  },
  {
    id: 'kitepost',
    name: 'Kitepost',
    line: '동네 당일 배송',
    mood: ['장난스러움', '빠름', '선명함'],
    strokes: KITE,
    primary: '#e5533d',
    secondary: '#ffd166',
    ink: '#1d1420',
    paper: '#fbf1ec',
  },
]

export interface SavedBrand {
  id: string
  name: string
  line: string
  when: string
  strokes: Stroke[]
  primary: string
  paper: string
}

export const SAVED: SavedBrand[] = [
  { id: 'b1', name: 'Brightkettle', line: '동네 로스터리 원두 구독', when: '2시간 전', strokes: KETTLE, primary: '#b4532a', paper: '#f7ece4' },
  { id: 'b2', name: 'Orbitry', line: '위성 사진 구독 서비스', when: '어제', strokes: ORBIT, primary: '#4a5bd8', paper: '#eceefb' },
  { id: 'b3', name: 'Nodebook', line: '개발자용 연결 노트', when: '12월 3일', strokes: NODE, primary: '#1f2937', paper: '#e9ecf1' },
]

// ---- 색 ----
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

// ---- 판 공통 크롬 ----
export type AiState = 'on' | 'off' | 'error'

const AI_TEXT: Record<AiState, string> = {
  on: 'AI 연결됨 · Claude Code',
  off: 'AI 연결 없음',
  error: 'AI 연결 오류',
}

export function AppBar({ crumb, ai, children }: { crumb: string; ai: AiState; children?: ReactNode }) {
  return (
    <header className="hsg-bar">
      <div className="hsg-bar-l">
        <a href="/wire/HM" className="hsg-logo">
          <Mark strokes={LIVERY_MARK} size={22} color="#7488ff" width={7} />
          Livery
        </a>
        <span className="hsg-sep" aria-hidden>/</span>
        <span className="hsg-crumb">{crumb}</span>
      </div>
      <div className="hsg-bar-r">
        {children}
        <a href="/wire/ST" className={`hsg-ai ${ai}`}>
          <i aria-hidden />
          {AI_TEXT[ai]}
        </a>
        <a href="/wire/ST" className="hsg-btn ghost sm">설정</a>
      </div>
    </header>
  )
}

export function StatusBar({ ai, extra }: { ai: AiState; extra?: string }) {
  return (
    <footer className="hsg-status">
      <span className="ok">
        <i aria-hidden />
        이 기기에 저장됨
      </span>
      {extra && <span>{extra}</span>}
      <span className="sp" />
      <span className={`ai ${ai}`}>{AI_TEXT[ai]}</span>
      <span>KO</span>
    </footer>
  )
}
