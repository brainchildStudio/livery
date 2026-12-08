import { LIVERY_LOGO, BRAND, strokePath, type Stroke } from './data'

interface MarkProps {
  strokes: Stroke[]
  size?: number
  width?: number
  cap?: 'round' | 'butt'
  join?: 'round' | 'miter'
  color?: string
  skew?: number
  label?: string
  className?: string
}

/** 56 격자 획을 SVG 로. 굵기 6 이 기본 */
export function Mark({ strokes, size = 56, width = 6, cap = 'round', join = 'round', color = 'currentColor', skew = 0, label, className }: MarkProps) {
  return (
    <svg viewBox="0 0 56 56" width={size} height={size} className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <g
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeLinecap={cap}
        strokeLinejoin={join}
        transform={skew ? `translate(28 28) skewX(${skew}) translate(-28 -28)` : undefined}
      >
        {strokes.map((s, i) => (
          <path key={i} d={strokePath(s)} />
        ))}
      </g>
    </svg>
  )
}

/** 글자로 만든 마크(모노그램) */
export function Mono({ size = 56, color = 'currentColor', text = 'P' }: { size?: number; color?: string; text?: string }) {
  return (
    <svg viewBox="0 0 56 56" width={size} height={size} aria-hidden>
      <text x="28" y="40" textAnchor="middle" fontSize={text.length > 1 ? 22 : 40} fontWeight="700" fill={color} style={{ fontFamily: 'var(--ed-font)' }}>
        {text}
      </text>
    </svg>
  )
}

/** 올린 SVG 의 가짜 읽기 결과. 경로 셋으로 이루어진 도형 */
export function Uploaded({ size = 56, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg viewBox="0 0 56 56" width={size} height={size} aria-hidden fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="28" cy="28" r="16" />
      <path d="M28 14 V42" />
      <path d="M16 22 C 22 30, 34 30, 40 22" />
    </svg>
  )
}

export function LiveryLogo({ size = 22 }: { size?: number }) {
  return <Mark strokes={LIVERY_LOGO} size={size} width={5} color="var(--ed-accent)" label="Livery" />
}

/** 앱 아이콘. flat 이면 평면, 아니면 압출 층과 그림자로 3D 느낌만 낸 와이어 표현 */
export function AppIcon({ strokes, size = 200, flat = false, alt, tilt = true }: { strokes: Stroke[]; size?: number; flat?: boolean; alt?: 'mono' | 'svg'; tilt?: boolean }) {
  const { primary, paper, ink } = BRAND.colors
  const radius = size * 0.2237
  const glyph = (color: string, dy = 0, key?: number) => (
    <g key={key} transform={`translate(0 ${dy})`}>
      {alt === 'mono' ? <Mono color={color} /> : alt === 'svg' ? <Uploaded color={color} /> : <Mark strokes={strokes} color={color} />}
    </g>
  )
  const layers = [3.2, 2.4, 1.6, 0.8]
  return (
    <div
      className={`ed-appicon ${flat ? 'is-flat' : ''}`}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: flat ? primary : `linear-gradient(155deg, color-mix(in srgb, ${primary} 78%, #fff) 0%, ${primary} 46%, color-mix(in srgb, ${primary} 70%, #000) 100%)`,
        transform: !flat && tilt ? 'perspective(900px) rotateY(-14deg) rotateX(6deg)' : undefined,
      }}
    >
      <svg viewBox="0 0 56 56" width={size} height={size} aria-hidden style={{ overflow: 'visible' }}>
        <g transform="translate(5.6 5.6) scale(0.8)">
          {!flat && (
            <>
              <g opacity=".35" style={{ filter: 'blur(1.4px)' }}>
                {glyph(ink, 5)}
              </g>
              {layers.map((dy, i) => glyph(`color-mix(in srgb, ${primary} 55%, ${ink})`, dy, i))}
            </>
          )}
          {glyph(paper)}
        </g>
      </svg>
      {!flat && <i className="ed-gloss" style={{ borderRadius: radius }} />}
    </div>
  )
}
