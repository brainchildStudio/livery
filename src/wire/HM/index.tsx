import type { WireScreen } from '../registry'
import { AppBar, EXAMPLES, Mark, SAVED, StatusBar, type AiState, type SampleBrand } from '../_hsg/kit'
import '../_hsg/hsg.css'
import './hm.css'

export const HM_STATES = [
  { key: 'first', label: 'F1-1 처음 (목록 없음, 예시가 가장 큼)' },
  { key: 'list', label: 'F11-1 목록 있음' },
  { key: 'noai', label: 'F12-1 AI 연결 없음 배너' },
  { key: 'new', label: 'F2-1 새 브랜드 칸 채우는 중' },
]

const MOODS = ['따뜻함', '단정함', '장난스러움', '묵직함', '가벼움', '날카로움', '부드러움', '기술적', '자연']
const DRAFT = {
  name: 'Roastwell',
  line: '동네 로스터리의 원두 구독, 갓 볶은 향이 나는 따뜻하고 단단한 느낌',
  moods: ['따뜻함', '단정함', '자연'],
}

function ExampleCard({ b }: { b: SampleBrand }) {
  return (
    <li>
      <a href="/wire/ED" className="hm-ex-card" aria-label={`${b.name} 예시 열기, AI 없이`}>
        <div
          className="hm-ex-tile"
          style={{ background: `radial-gradient(70% 70% at 50% 38%, ${b.primary}, ${b.ink} 120%)` }}
        >
          <Mark strokes={b.strokes} size="46%" color={b.paper} />
          <i className="hm-ex-floor" aria-hidden />
        </div>
        <div className="hm-ex-info">
          <strong>{b.name}</strong>
          <span>{b.line}</span>
          <em>AI 없이 열기</em>
        </div>
      </a>
    </li>
  )
}

function Page({ state }: { state: string }) {
  const s = HM_STATES.some((x) => x.key === state) ? state : 'first'
  const empty = s === 'first'
  const noai = s === 'noai'
  const filling = s === 'new'
  const ai: AiState = noai ? 'off' : 'on'
  const saved = empty ? [] : SAVED

  const examples = (
    <section className={`hm-ex${empty ? ' big' : ''}`} aria-labelledby="hm-ex-h">
      <div className="hm-ex-head">
        <h2 id="hm-ex-h" className="hm-h2">
          예시로 열어 보기
        </h2>
        <span className="hm-tag">AI 없이</span>
        <span className="hm-ex-note">저장 없이 보기, 마음에 들면 내 브랜드로 복사</span>
      </div>
      <ul className="hm-ex-list">
        {EXAMPLES.map((b) => (
          <ExampleCard key={b.id} b={b} />
        ))}
      </ul>
    </section>
  )

  return (
    <div className="hsg hm">
      <AppBar crumb="홈" ai={ai} />
      {noai && (
        <div className="hm-banner" role="status">
          <i aria-hidden />
          <p>
            <b>AI 연결 없음.</b> 새 브랜드 제안에는 연결 필요. 예시 열기와 저장된 브랜드 편집은 그대로 사용 가능.
          </p>
          <a href="/wire/ST" className="hsg-btn ghost sm">
            연결 방법
          </a>
        </div>
      )}

      <main className="hm-main">
        <header className="hm-head">
          <p className="hsg-eyebrow">Sentence → AI → Livery → Kit</p>
          <h1>새 브랜드</h1>
          <p className="hm-sub">이름과 한 문장이면 심볼 6안 도착</p>
        </header>

        <div className={`hm-grid${empty ? ' first' : ''}`}>
          <section className="hm-new" aria-labelledby="hm-new-h">
            <h2 id="hm-new-h" className="hm-h2">
              문장으로 시작
            </h2>
            <form onSubmit={(e) => e.preventDefault()}>
              <div className="hm-field">
                <label htmlFor="hm-name">이름</label>
                <input
                  id="hm-name"
                  type="text"
                  placeholder="예: Mossgrain"
                  defaultValue={filling ? DRAFT.name : ''}
                  autoComplete="off"
                />
              </div>
              <div className="hm-field">
                <label htmlFor="hm-line">한 문장</label>
                <textarea
                  id="hm-line"
                  rows={3}
                  maxLength={80}
                  placeholder="예: 동네 빵집의 정기배송, 따뜻하고 단단한 느낌"
                  defaultValue={filling ? DRAFT.line : ''}
                />
                <span className="hm-count" aria-hidden>
                  {filling ? DRAFT.line.length : 0}/80
                </span>
              </div>
              <div className="hm-field">
                <span className="hm-label" id="hm-mood-l">
                  느낌 <small>최대 3개</small>
                </span>
                <div className="hm-chips" role="group" aria-labelledby="hm-mood-l">
                  {MOODS.map((m) => {
                    const on = filling && DRAFT.moods.includes(m)
                    return (
                      <button key={m} type="button" className={`hm-chip${on ? ' on' : ''}`} aria-pressed={on}>
                        {m}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="hm-submit">
                <button type="submit" className="hsg-btn" disabled={!filling}>
                  6안 받기
                </button>
                {noai ? (
                  <p className="hm-hint warn">AI 연결 필요 · 설정에서 브리지 연결 확인</p>
                ) : (
                  <p className="hm-hint">
                    {filling ? 'Claude Code 로 이 컴퓨터에서 제안' : '이름과 한 문장 입력 뒤 활성화'}
                  </p>
                )}
              </div>
            </form>
          </section>

          <div className="hm-right">
          <section className="hm-saved" aria-labelledby="hm-saved-h">
            <div className="hm-saved-head">
              <h2 id="hm-saved-h" className="hm-h2">
                이 기기 브랜드 {saved.length > 0 && <span className="hm-n">{saved.length}</span>}
              </h2>
              <span className="hm-local">이 기기에만 저장</span>
            </div>
            {saved.length === 0 ? (
              <div className="hm-empty">
                <Mark
                  strokes={[{ start: [12, 28], ops: [['L', 44, 28]] }, { start: [28, 12], ops: [['L', 28, 44]] }]}
                  size={34}
                  color="#687087"
                  width={4}
                />
                <p>
                  <b>저장된 브랜드 없음</b>
                  만든 브랜드는 이곳에 쌓임. 처음이면 아래 예시부터 열어 보기
                </p>
              </div>
            ) : (
              <ul className="hm-list">
                {saved.map((b) => (
                  <li key={b.id}>
                    <a href="/wire/ED" className="hm-row">
                      <span className="hsg-tile hm-row-tile" style={{ background: b.primary }}>
                        <Mark strokes={b.strokes} size={30} color={b.paper} />
                      </span>
                      <span className="hm-row-txt">
                        <strong>{b.name}</strong>
                        <span>{b.line}</span>
                      </span>
                      <span className="hm-row-when">
                        <small>고친 날</small>
                        {b.when}
                      </span>
                      <span className="hm-row-go" aria-hidden>
                        →
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {!empty && examples}
          </div>
        </div>

        {empty && examples}
      </main>
      <StatusBar ai={ai} extra={`브랜드 ${saved.length}개`} />
    </div>
  )
}

export const screen: WireScreen = { id: 'HM', title: 'HM 홈', states: HM_STATES, Page }
