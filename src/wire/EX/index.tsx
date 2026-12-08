import type { WireScreen } from '../registry'
import { BRAND, CHECKS, EX_BASE, MARKS } from '../ED/data'
import { Editor } from '../ED/Editor'
import { AppIcon, Mark } from '../ED/Symbol'
import '../ED/ed.css'
import './ex.css'

type Phase = 'default' | 'warn' | 'packing' | 'done'

export const STATES: { key: Phase; label: string }[] = [
  { key: 'default', label: 'F9 · 기본, 조각 전부 체크' },
  { key: 'warn', label: 'F9 · 남은 점검 경고' },
  { key: 'packing', label: 'F9 · 묶는 중' },
  { key: 'done', label: 'F9 · 끝' },
]

interface Piece {
  id: string
  name: string
  files: string
  extra?: string
}
const PIECES: Piece[] = [
  { id: 'mark', name: '심볼', files: 'SVG · PNG' },
  { id: 'logo', name: '로고', files: '가로·세로 · SVG · PNG' },
  { id: 'icon', name: '앱 아이콘', files: '3D 크기별 6장 · PNG', extra: '3D 렌더 포함' },
  { id: 'web', name: '웹', files: 'favicon · 공유 카드 · manifest' },
  { id: 'color', name: '색', files: '팔레트 이미지 · CSS 변수' },
  { id: 'font', name: '글꼴', files: '글꼴 이름 · 라이선스 안내' },
  { id: 'guide', name: '가이드', files: '웹 · PDF' },
  { id: 'json', name: 'brand.json', files: '색·글꼴·획 값' },
]
/** 묶는 중 진행: 앞 셋은 끝, 앱 아이콘이 3D 렌더 중, 나머지 대기 */
const PACK: Record<string, 'done' | 'now' | 'wait'> = { mark: 'done', logo: 'done', icon: 'now', web: 'wait', color: 'wait', font: 'wait', guide: 'wait', json: 'wait' }

const TREE = ['symbol/', 'logo/', 'app-icon/', 'web/', 'color/', 'font/', 'guide/', 'brand.json']
const ZIP = `${BRAND.name.toLowerCase()}-brand-kit.zip`

function Piece({ p, phase }: { p: Piece; phase: Phase }) {
  const st = phase === 'packing' ? PACK[p.id] : phase === 'done' ? 'done' : 'idle'
  return (
    <li className={`ex-piece is-${st}`}>
      <span className={`ex-check ${st === 'idle' ? 'is-on' : ''}`} aria-hidden>
        {st === 'idle' && '✓'}
        {st === 'done' && '✓'}
        {st === 'now' && <i className="ed-spin" />}
      </span>
      <div className="ex-piece-main">
        <b>{p.name}</b>
        <span>{p.files}</span>
        {st === 'now' && (
          <div className="ex-sub">
            <div className="ed-bar">
              <i style={{ width: '50%' }} />
            </div>
            <em>3D 크기별 3 / 6</em>
          </div>
        )}
      </div>
      {p.extra && st === 'idle' && <span className="ed-chip">{p.extra}</span>}
      {st === 'wait' && <em className="ex-wait">대기</em>}
    </li>
  )
}

function Sheet({ phase }: { phase: Phase }) {
  const packing = phase === 'packing'
  const done = phase === 'done'
  return (
    <div className="ed-scrim" role="dialog" aria-modal="true" aria-label="킷 받기">
      <div className="ed-sheet ex-sheet">
        <header>
          <h2>킷 받기</h2>
          <button className="ed-x-btn" aria-label="닫기" disabled={packing}>
            ×
          </button>
        </header>

        <div className="ex-brand">
          <span className="ex-brand-icon">
            <AppIcon strokes={MARKS[0].strokes} size={44} flat tilt={false} />
          </span>
          <div>
            <b>{BRAND.name}</b>
            <span>판 {BRAND.version} 기준 · 이 판에서 킷을 새로 만듦</span>
          </div>
          <span className="ex-zip ed-mono">{ZIP}</span>
        </div>

        {phase === 'warn' && (
          <div className="ex-warn" role="alert">
            <i className="ed-dot is-warn" />
            <div>
              <b>남은 점검 {CHECKS.length}개</b>
              <span>받기는 막지 않음. 가이드의 「쓰지 마세요」 쪽에 그대로 적힘</span>
            </div>
            <button className="ed-btn is-sm">점검 보기</button>
          </div>
        )}

        {done && (
          <div className="ex-done" role="status">
            <span className="ex-done-mark">✓</span>
            <div>
              <b>킷 저장됨</b>
              <span className="ed-mono">{ZIP}</span>
            </div>
          </div>
        )}

        <div className="ex-cols">
          <ul className="ex-pieces" aria-label="킷 조각">
            {PIECES.map((p) => (
              <Piece key={p.id} p={p} phase={phase} />
            ))}
          </ul>
          <aside className="ex-tree" aria-label="zip 안">
            <b className="ex-tree-h">zip 안</b>
            <ul>
              {TREE.map((t) => (
                <li key={t} className="ed-mono">
                  {t}
                </li>
              ))}
            </ul>
            <div className="ex-tree-art">
              <Mark strokes={MARKS[0].strokes} size={34} color="#e8eaf0" />
            </div>
          </aside>
        </div>

        <footer className="ex-foot">
          <span className="ed-muted">
            {packing ? '3D 렌더가 끝나는 대로 묶음' : done ? '조각 8개 묶음' : '조각 8개 선택'}
          </span>
          <span className="ed-grow" />
          {packing && <button className="ed-btn">멈추기</button>}
          {done ? (
            <>
              <button className="ed-btn">닫기</button>
              <button className="ed-btn is-primary">가이드 열기</button>
            </>
          ) : (
            <>
              {!packing && <button className="ed-btn">가이드 열기</button>}
              <button className={`ed-btn is-primary ${packing ? 'is-off' : ''}`} disabled={packing}>
                {packing ? '묶는 중' : '킷 받기'}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  )
}

function Page({ state }: { state: string }) {
  const phase: Phase = STATES.some((s) => s.key === state) ? (state as Phase) : 'default'
  return (
    <div className="ex">
      <div className="ex-back" aria-hidden inert>
        <Editor scene={{ ...EX_BASE, key: 'ex-base' }} exporting />
      </div>
      <div className="ed ex-layer">
        <Sheet phase={phase} />
      </div>
    </div>
  )
}

export const screen: WireScreen = { id: 'EX', title: 'EX 내보내기 시트', states: STATES, Page }
