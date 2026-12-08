import { useState } from 'react'
import { BRAND, MARKS, type Scene, type Stroke, type ViewId } from './data'
import { AppIcon, Mark, Mono, Uploaded } from './Symbol'

export const VIEWS: { id: ViewId; label: string }[] = [
  { id: 'mark', label: '심볼' },
  { id: 'icon', label: '앱 아이콘' },
  { id: 'logo', label: '로고' },
  { id: 'small', label: '작은 크기' },
  { id: 'og', label: '공유 카드' },
  { id: 'home', label: '홈 화면' },
]

const { primary, secondary, ink, paper } = BRAND.colors

/** 지금 마크(첫 안). 글자·올리기로 시작하면 그것 */
function useCurrent(scene: Scene) {
  const strokes: Stroke[] = MARKS[0].strokes
  const glyph = (size: number, color: string, extra: { width?: number } = {}) =>
    scene.alt === 'mono' ? <Mono size={size} color={color} /> : scene.alt === 'svg' ? <Uploaded size={size} color={color} /> : <Mark strokes={strokes} size={size} color={color} {...extra} />
  return { strokes, glyph }
}

/* ---------- 보기 여섯 ---------- */
function MarkView({ scene, dark }: { scene: Scene; dark: boolean }) {
  const { glyph } = useCurrent(scene)
  const lines = Array.from({ length: 8 }, (_, i) => i * 8)
  return (
    <div className="ed-sq" style={{ background: dark ? ink : paper, color: dark ? paper : ink }}>
      <svg className="ed-grid" viewBox="0 0 56 56" aria-hidden>
        {lines.map((v) => (
          <g key={v}>
            <line x1={v} y1="0" x2={v} y2="56" />
            <line x1="0" y1={v} x2="56" y2={v} />
          </g>
        ))}
        <circle cx="28" cy="28" r="20" />
      </svg>
      <div className="ed-sq-mark">{glyph(300, dark ? paper : ink)}</div>
      <span className="ed-sq-cap">56 격자 · 굵기 6 · 획 {scene.alt ? '-' : 1}</span>
    </div>
  )
}

function IconView({ scene, flat }: { scene: Scene; flat: boolean }) {
  const { strokes } = useCurrent(scene)
  if (scene.actual) {
    const sizes = [180, 120, 87, 60, 40]
    return (
      <div className="ed-actual">
        <div className="ed-actual-row">
          {sizes.map((s) => (
            <figure key={s}>
              <AppIcon strokes={strokes} size={s} flat={flat} alt={scene.alt} tilt={false} />
              <figcaption>{s}px</figcaption>
            </figure>
          ))}
        </div>
        <p className="ed-actual-note">화면 배율 100%, 실제 픽셀 크기. 눈금은 CSS px</p>
      </div>
    )
  }
  return (
    <div className="ed-iconview">
      <div className={`ed-floor ${scene.rendering ? 'is-faint' : ''}`}>
        <AppIcon strokes={strokes} size={300} flat={flat || !!scene.rendering} alt={scene.alt} />
        <i className="ed-floor-shadow" />
      </div>
      {scene.rendering && (
        <div className="ed-render" role="status">
          <b>3D 그리는 중</b>
          <div className="ed-bar">
            <i style={{ width: '58%' }} />
          </div>
          <span>크기별 3 / 6 · 1024 · 512 · 256 그림</span>
          <button className="ed-btn is-sm">멈추기</button>
        </div>
      )}
    </div>
  )
}

function Lockup({ scene, stack, dark, scale = 1 }: { scene: Scene; stack?: boolean; dark?: boolean; scale?: number }) {
  const { glyph } = useCurrent(scene)
  const fg = dark ? paper : ink
  return (
    <div className={`ed-lockup ${stack ? 'is-stack' : ''}`} style={{ background: dark ? ink : paper, color: fg }}>
      <span style={{ color: dark ? paper : primary }}>{glyph(stack ? 96 * scale : 72 * scale, dark ? paper : primary)}</span>
      <b style={{ fontSize: (stack ? 30 : 36) * scale }}>{BRAND.name}</b>
    </div>
  )
}

function LogoView({ scene }: { scene: Scene }) {
  return (
    <div className="ed-logo">
      <figure className="is-wide">
        <Lockup scene={scene} />
        <figcaption>가로</figcaption>
      </figure>
      <figure>
        <Lockup scene={scene} stack />
        <figcaption>세로</figcaption>
      </figure>
      <figure>
        <Lockup scene={scene} dark stack scale={0.9} />
        <figcaption>어두운 바탕</figcaption>
      </figure>
    </div>
  )
}

function SmallView({ scene, dark }: { scene: Scene; dark: boolean }) {
  const { glyph } = useCurrent(scene)
  const bg = dark ? ink : paper
  const fg = dark ? paper : ink
  return (
    <div className="ed-small">
      <div className="ed-small-row">
        {[64, 32, 16].map((s) => (
          <figure key={s}>
            <div className="ed-small-tile" style={{ background: bg, color: fg }}>
              {glyph(s, fg)}
            </div>
            <figcaption>{s}px</figcaption>
          </figure>
        ))}
        <figure>
          <div className="ed-small-tile" style={{ background: bg, width: 120 }}>
            <span style={{ display: 'flex', gap: 3 }}>
              {glyph(16, fg)}
              {glyph(16, primary)}
            </span>
          </div>
          <figcaption>단색 판 16px</figcaption>
        </figure>
      </div>
      <div className="ed-tabstrip" aria-label="브라우저 탭 모형">
        <span className="ed-tab is-on">
          {glyph(16, fg === ink ? ink : paper)}
          <em>{BRAND.name}</em>
        </span>
        <span className="ed-tab">새 탭</span>
        <span className="ed-tab">책방 지도</span>
      </div>
      <p className="ed-small-note">16·32·64px 를 실제 크기로. 점검 탭의 「16px 뭉개짐」 위치가 여기에 표시됨</p>
    </div>
  )
}

function OgView({ scene, dark }: { scene: Scene; dark: boolean }) {
  const { strokes } = useCurrent(scene)
  return (
    <div className="ed-og" style={{ background: dark ? ink : paper, color: dark ? paper : ink }}>
      <div className="ed-og-text">
        <b style={{ color: dark ? paper : primary }}>{BRAND.name}</b>
        <p>{BRAND.line}</p>
        <span style={{ background: secondary, color: paper }}>구독 시작</span>
      </div>
      <AppIcon strokes={strokes} size={190} alt={scene.alt} tilt={false} flat />
      <i className="ed-og-size">1200 × 630</i>
    </div>
  )
}

const FILLER = ['메모', '지도', '날씨', '사진', '음악', '시계', '책', '건강', '파일', '설정', '계산기']
function HomeView({ scene }: { scene: Scene }) {
  const { strokes } = useCurrent(scene)
  const items: (string | null)[] = [...FILLER.slice(0, 6), null, ...FILLER.slice(6, 11)]
  return (
    <div className="ed-phone-home">
      <div className="ed-home-grid">
        {items.map((n, i) =>
          n === null ? (
            <div key="own" className="ed-home-own">
              <AppIcon strokes={strokes} size={64} alt={scene.alt} tilt={false} />
              <span>{BRAND.name}</span>
            </div>
          ) : (
            <div key={n + i} className="ed-home-filler">
              <i style={{ opacity: 0.55 + ((i * 7) % 5) / 14 }} />
              <span>{n}</span>
            </div>
          ),
        )}
      </div>
      <div className="ed-dock">
        {[0, 1, 2, 3].map((i) => (
          <i key={i} />
        ))}
      </div>
    </div>
  )
}

export function SceneView({ scene, view, dark, flat }: { scene: Scene; view: ViewId; dark: boolean; flat: boolean }) {
  switch (view) {
    case 'mark':
      return <MarkView scene={scene} dark={dark} />
    case 'icon':
      return <IconView scene={scene} flat={flat} />
    case 'logo':
      return <LogoView scene={scene} />
    case 'small':
      return <SmallView scene={scene} dark={dark} />
    case 'og':
      return <OgView scene={scene} dark={dark} />
    case 'home':
      return <HomeView scene={scene} />
  }
}

/* ---------- 가운데 칸 ---------- */
export function Center({ scene }: { scene: Scene }) {
  const [view, setView] = useState<ViewId>(scene.view)
  const [dark, setDark] = useState(false)
  const [flat, setFlat] = useState(false)
  const blank = scene.cards === 'blank'
  const sizeLabel = view === 'og' ? '1200 × 630' : '1024 × 1024'
  return (
    <main className="ed-center" aria-label="장면">
      <div className="ed-ctop">
        <div className="ed-vtabs" role="tablist" aria-label="보기">
          {VIEWS.map((v) => (
            <button key={v.id} role="tab" aria-selected={view === v.id} className={view === v.id ? 'is-on' : ''} onClick={() => setView(v.id)}>
              {v.label}
            </button>
          ))}
        </div>
        <span className="ed-grow" />
        <div className="ed-seg" role="group" aria-label="바탕">
          <button className={!dark ? 'is-on' : ''} onClick={() => setDark(false)}>
            밝은 바탕
          </button>
          <button className={dark ? 'is-on' : ''} onClick={() => setDark(true)}>
            어두운 바탕
          </button>
        </div>
      </div>

      <div className="ed-canvas">
        {!blank && (
          <div className="ed-clabel">
            <i className="ed-dot is-warn" />
            {BRAND.name} / 판 {BRAND.version}
            <em>{sizeLabel}</em>
          </div>
        )}
        {scene.preview && (
          <div className="ed-previewbar" role="status">
            <b>판 3 미리보기</b>
            <span>읽기 전용. 지금 판은 5</span>
            <button className="ed-btn is-sm is-accent">이 판으로</button>
            <button className="ed-btn is-sm">닫기</button>
          </div>
        )}
        {blank ? (
          <div className="ed-blank">
            <div className="ed-blank-sq">
              <svg viewBox="0 0 56 56" aria-hidden>
                <rect x="8" y="8" width="40" height="40" rx="3" />
                <path d="M28 8 V48 M8 28 H48" />
              </svg>
            </div>
            <p>
              <b>아직 마크 없음</b>
              왼쪽에서 제안을 받거나, 글자나 SVG 로 시작
            </p>
          </div>
        ) : (
          <SceneView scene={scene} view={view} dark={dark} flat={flat} />
        )}
      </div>

      <div className={`ed-toolbar ${blank ? 'is-dim' : ''}`} role="toolbar" aria-label="도구">
        <button aria-label="축소">−</button>
        <span className="ed-muted tab">100%</span>
        <button aria-label="확대">+</button>
        <i className="ed-sep" />
        <button aria-label="되돌리기">되돌리기</button>
        <button className="ed-ai-btn">
          AI 고치기<em>AI</em>
        </button>
        <i className="ed-sep" />
        <span className="ed-seg is-sm" role="group" aria-label="표현">
          <button className={flat ? 'is-on' : ''} onClick={() => setFlat(true)}>
            평면
          </button>
          <button className={!flat ? 'is-on' : ''} onClick={() => setFlat(false)}>
            3D
          </button>
        </span>
        <button disabled={!!scene.rendering}>돌리기</button>
        <button className={scene.actual ? 'is-on' : ''} aria-pressed={!!scene.actual}>
          실제 크기
        </button>
        <i className="ed-sep" />
        <span className="ed-mono">Y 35° X 8° Z 0°</span>
      </div>
    </main>
  )
}
