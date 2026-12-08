import { useState } from 'react'
import { BRAND, CHECKS, MARKS, SCORE_WITH, SCORE_ZERO, type Scene } from './data'
import { LeftPanel, RightPanel, Checks } from './Panels'
import { Center, SceneView, VIEWS } from './Stage'
import { LiveryLogo, Mark } from './Symbol'

const STEPS = ['Describe', 'Refine', 'Export']

export function stepOf(scene: Scene, exporting?: boolean): number {
  if (exporting) return 2
  if (['empty', 'proposing', 'proposed', 'partial', 'letters', 'upload', 'need-ai'].includes(scene.key) || scene.cards === 'blank') return 0
  return 1
}

/* ---------- 위 줄 ---------- */
export function TopBar({ scene, step }: { scene: Scene; step: number }) {
  const noMark = scene.cards === 'blank' || scene.cards === 'filling'
  const left = scene.zero ? 0 : CHECKS.length
  return (
    <header className="ed-top">
      <a className="ed-logo-link" href="/wire/HM" aria-label="홈">
        <LiveryLogo />
        <b>Livery</b>
      </a>
      <ol className="ed-steps" aria-label="단계">
        {STEPS.map((s, i) => (
          <li key={s} className={`${i < step ? 'is-done' : ''} ${i === step ? 'is-now' : ''}`}>
            <span>{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <span className="ed-grow" />
      <div className="ed-namechip" aria-label="브랜드 이름">
        <i className="ed-dot" />
        {BRAND.name}
        <em>/ {noMark ? '판 없음' : `판 ${BRAND.version}`}</em>
      </div>
      <span className="ed-grow" />
      <div className="ed-scorebox" aria-label="점수와 점검">
        <span>
          점수 <b className="tab">{noMark ? '-' : scene.zero ? SCORE_ZERO : SCORE_WITH}</b>
        </span>
        <span>
          점검 <b className="tab">{noMark ? '-' : left}</b>
          {!noMark && left > 0 && <i className="ed-dot is-warn" />}
          {!noMark && left === 0 && <i className="ed-dot is-ok" />}
        </span>
      </div>
      <button className={`ed-btn is-primary ${noMark ? 'is-off' : ''}`} disabled={noMark}>
        Export
      </button>
    </header>
  )
}

/* ---------- 아래 상태 줄 ---------- */
export function StatusBar({ scene }: { scene: Scene }) {
  const noAi = scene.sheet === 'need-ai'
  const blank = scene.cards === 'blank' || scene.cards === 'filling'
  return (
    <footer className="ed-status">
      <span>
        <i className="ed-dot is-ok" />이 기기에 저장됨
      </span>
      <i className="ed-sep" />
      <span>{blank ? '판 없음' : `판 ${BRAND.version}`}</span>
      <i className="ed-sep" />
      <span>{blank ? '점검 없음' : scene.zero ? '남은 점검 0' : `남은 점검 ${CHECKS.length}`}</span>
      <span className="ed-grow" />
      <span className={noAi ? 'is-err' : ''}>
        <i className={`ed-dot ${noAi ? 'is-err' : 'is-ok'}`} />
        {noAi ? 'AI 연결 없음' : 'AI 연결됨 · Claude Code'}
      </span>
      <i className="ed-sep" />
      <span className="ed-lang">
        <b>KO</b> EN
      </span>
    </footer>
  )
}

/* ---------- 시트: AI 연결 필요 ---------- */
function NeedAiSheet() {
  return (
    <div className="ed-scrim" role="dialog" aria-modal="true" aria-label="AI 연결 필요">
      <div className="ed-sheet is-sm">
        <header>
          <h2>AI 연결 필요</h2>
          <button className="ed-x-btn" aria-label="닫기">
            ×
          </button>
        </header>
        <p>제안은 이 컴퓨터의 Claude Code 나 Codex 가 씀. 로그인과 API 키는 필요 없음.</p>
        <ul className="ed-detect">
          <li className="is-on">
            <i className="ed-dot is-ok" />
            <b>Claude Code</b>
            <span>찾음</span>
          </li>
          <li>
            <i className="ed-dot" />
            <b>Codex</b>
            <span>찾지 못함</span>
          </li>
        </ul>
        <div className="ed-field">
          <span>브리지 켜는 명령</span>
          <div className="ed-cmd">
            <code>node bridge/index.mjs</code>
            <button className="ed-btn is-sm">복사</button>
          </div>
        </div>
        <div className="ed-wait" role="status">
          <i className="ed-spin" aria-hidden />
          연결 기다리는 중. 연결되면 누르던 제안을 이어 받음
        </div>
        <footer>
          <button className="ed-btn">AI 없이 시작</button>
          <button className="ed-btn is-primary">연결 확인</button>
        </footer>
      </div>
    </div>
  )
}

/* ---------- 폰 폭 ---------- */
function Phone({ scene }: { scene: Scene }) {
  const [sheet, setSheet] = useState<'marks' | 'refine'>('marks')
  const [view, setView] = useState(scene.view)
  return (
    <div className="ed-phonepage">
      <div className="ed-phone">
        <header className="ed-ptop">
          <LiveryLogo size={20} />
          <div className="ed-namechip is-sm">
            <i className="ed-dot" />
            {BRAND.name}
            <em>/ 판 {BRAND.version}</em>
          </div>
          <span className="ed-scorebox is-sm">
            <b className="tab">{SCORE_WITH}</b>
            <i className="ed-dot is-warn" />
            <b className="tab">{CHECKS.length}</b>
          </span>
          <button className="ed-btn is-primary is-sm">Export</button>
        </header>
        <div className="ed-pviews" role="tablist" aria-label="보기">
          {VIEWS.map((v) => (
            <button key={v.id} role="tab" aria-selected={view === v.id} className={view === v.id ? 'is-on' : ''} onClick={() => setView(v.id)}>
              {v.label}
            </button>
          ))}
        </div>
        <div className="ed-pscene">
          <div className="ed-pscale">
            <SceneView scene={scene} view={view} dark={false} flat={false} />
          </div>
        </div>
        <div className="ed-ptools" role="toolbar" aria-label="도구">
          <button>되돌리기</button>
          <button className="ed-ai-btn">
            AI 고치기<em>AI</em>
          </button>
          <span className="ed-seg is-sm">
            <button>평면</button>
            <button className="is-on">3D</button>
          </span>
          <button>실제 크기</button>
        </div>
        <section className="ed-psheet" aria-label="시트">
          <i className="ed-grab" aria-hidden />
          <div className="ed-seg is-block" role="tablist">
            <button role="tab" aria-selected={sheet === 'marks'} className={sheet === 'marks' ? 'is-on' : ''} onClick={() => setSheet('marks')}>
              Marks
            </button>
            <button role="tab" aria-selected={sheet === 'refine'} className={sheet === 'refine' ? 'is-on' : ''} onClick={() => setSheet('refine')}>
              Refine<em className="ed-count">{CHECKS.length}</em>
            </button>
          </div>
          {sheet === 'marks' ? (
            <>
              <ul className="ed-pcards">
                {MARKS.map((m, i) => (
                  <li key={m.id} className={i === 0 ? 'is-picked' : ''}>
                    <button aria-label={`${i + 1}번 안`}>
                      <Mark strokes={m.strokes} size={44} color="#e8eaf0" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="ed-row ed-pre">
                <div className="ed-input is-typed">{BRAND.sentence}</div>
                <button className="ed-btn is-primary">다시 제안</button>
              </div>
            </>
          ) : (
            <div className="ed-pchecks">
              <Checks zero={false} />
            </div>
          )}
        </section>
        <footer className="ed-pstatus">
          <i className="ed-dot is-ok" />
          이 기기에 저장됨 · 판 {BRAND.version} · AI 연결됨
        </footer>
      </div>
    </div>
  )
}

/* ---------- 편집기 ---------- */
export function Editor({ scene, exporting }: { scene: Scene; exporting?: boolean }) {
  if (scene.mobile)
    return (
      <div className="ed">
        <Phone scene={scene} />
      </div>
    )
  return (
    <div className="ed">
      <TopBar scene={scene} step={stepOf(scene, exporting)} />
      <div className="ed-body">
        <LeftPanel scene={scene} />
        <Center scene={scene} />
        <RightPanel scene={scene} />
      </div>
      <StatusBar scene={scene} />
      {scene.sheet === 'need-ai' && <NeedAiSheet />}
    </div>
  )
}
