import { useState } from 'react'
import type { WireScreen } from '../registry'
import { AppBar, StatusBar, type AiState } from '../_hsg/kit'
import '../_hsg/hsg.css'
import './st.css'

export const ST_STATES = [
  { key: 'off', label: 'F12-2 브리지 꺼짐' },
  { key: 'on', label: 'F12-3 켜짐 (모델 이름)' },
  { key: 'error', label: 'F12-4 오류' },
]

const BRIDGE_CMD = 'git clone https://github.com/brainchildStudio/livery && cd livery && node bridge/index.mjs'

type Dot = 'ok' | 'idle' | 'bad'
interface Bridge {
  name: string
  icon: string
  stat: string
  dot: Dot
  using: boolean
}

function bridgesOf(s: string): Bridge[] {
  if (s === 'on') {
    return [
      { name: 'Claude Code', icon: 'CC', stat: '연결됨', dot: 'ok', using: true },
      { name: 'Codex', icon: 'Cx', stat: '감지 안 됨', dot: 'idle', using: false },
    ]
  }
  if (s === 'error') {
    return [
      { name: 'Claude Code', icon: 'CC', stat: '오류 · 로그인 만료', dot: 'bad', using: false },
      { name: 'Codex', icon: 'Cx', stat: '감지 안 됨', dot: 'idle', using: false },
    ]
  }
  return [
    { name: 'Claude Code', icon: 'CC', stat: '브리지 응답 없음', dot: 'idle', using: false },
    { name: 'Codex', icon: 'Cx', stat: '브리지 응답 없음', dot: 'idle', using: false },
  ]
}

function CopyCmd() {
  const [done, setDone] = useState(false)
  const copy = () => {
    void navigator.clipboard?.writeText(BRIDGE_CMD)
    setDone(true)
    window.setTimeout(() => setDone(false), 1600)
  }
  return (
    <div className="st-cmd">
      <code>
        <span aria-hidden>$</span> {BRIDGE_CMD}
      </code>
      <button type="button" className="hsg-btn ghost sm" onClick={copy} aria-live="polite">
        {done ? '복사됨' : '복사'}
      </button>
    </div>
  )
}

function Page({ state }: { state: string }) {
  const s = ST_STATES.some((x) => x.key === state) ? state : 'off'
  const ai: AiState = s === 'on' ? 'on' : s === 'error' ? 'error' : 'off'
  const bridges = bridgesOf(s)
  const badge = { off: '꺼짐', on: '켜짐', error: '오류' }[s as 'off' | 'on' | 'error']
  const [lang, setLang] = useState<'ko' | 'en'>('ko')

  return (
    <div className="hsg st">
      <AppBar crumb="설정" ai={ai} />
      <div className="st-wrap">
        <nav className="st-nav" aria-label="설정 구역">
          <h1>설정</h1>
          <a href="#ai" className="on" aria-current="true">AI 연결</a>
          <a href="#lang">언어</a>
          <a href="#data">데이터</a>
          <a href="#about">정보</a>
        </nav>

        <div className="st-body">
          <section className="st-sec" id="ai" aria-labelledby="st-ai-h">
            <header className="st-sec-h">
              <div>
                <h2 id="st-ai-h">AI 연결</h2>
                <p>이 컴퓨터의 Claude Code · Codex 를 로컬 브리지로 호출. 로그인과 API 키 없음</p>
              </div>
              <span className={`st-badge ${s}`}>
                <i aria-hidden />
                {badge}
              </span>
            </header>

            <ul className="st-bridges">
              {bridges.map((b) => (
                <li key={b.name} className={b.using ? 'using' : ''}>
                  <span className="st-bi" aria-hidden>
                    {b.icon}
                  </span>
                  <div className="st-bt">
                    <strong>{b.name}</strong>
                    <span className={`st-stat ${b.dot}`}>
                      <i aria-hidden />
                      {b.stat}
                    </span>
                  </div>
                  <span className={`st-use${b.using ? ' on' : ''}`}>{b.using ? '사용 중' : b.dot === 'idle' ? '' : '사용 안 함'}</span>
                </li>
              ))}
            </ul>

            {s === 'error' && (
              <div className="st-err" role="alert">
                <b>Claude Code 응답 오류</b>
                <code>claude: not logged in (exit 1)</code>
                <p>터미널에서 claude 실행 뒤 로그인, 이어서 다시 확인</p>
                <div className="st-err-a">
                  <button type="button" className="hsg-btn sm">다시 확인</button>
                  <button type="button" className="hsg-btn ghost sm">로그 복사</button>
                </div>
              </div>
            )}

            <div className="st-block">
              <div className="st-label">
                <span id="st-cmd-l">브리지 켜는 명령</span>
                <small>터미널에서 실행, 켜 둔 채로 유지</small>
              </div>
              <CopyCmd />
              {s !== 'error' && (
                <div className="st-recheck">
                  <button type="button" className="hsg-btn ghost sm">
                    {s === 'on' ? '연결 다시 확인' : '연결 확인'}
                  </button>
                  <span>{s === 'on' ? '마지막 확인 방금 전' : '켠 뒤 이 버튼으로 확인'}</span>
                </div>
              )}
            </div>

            <div className="st-block">
              <div className="st-label">
                <label htmlFor="st-model">모델</label>
                <small>{s === 'on' ? '선택한 이름이 편집기 아래 줄에 표시' : '연결 뒤 선택 가능'}</small>
              </div>
              <div className="st-select">
                <select id="st-model" defaultValue={s === 'on' ? 'sonnet' : 'auto'} disabled={s !== 'on'}>
                  <option value="auto">CLI 기본값</option>
                  <option value="sonnet">sonnet</option>
                  <option value="opus">opus</option>
                  <option value="haiku">haiku</option>
                </select>
                <span aria-hidden>▾</span>
              </div>
            </div>
          </section>

          <section className="st-sec" id="lang" aria-labelledby="st-lang-h">
            <header className="st-sec-h">
              <div>
                <h2 id="st-lang-h">언어</h2>
                <p>화면 문구 언어</p>
              </div>
              <div className="st-seg" role="radiogroup" aria-label="언어">
                <button type="button" role="radio" aria-checked={lang === 'ko'} onClick={() => setLang('ko')}>
                  한국어
                </button>
                <button type="button" role="radio" aria-checked={lang === 'en'} onClick={() => setLang('en')}>
                  English
                </button>
              </div>
            </header>
          </section>

          <section className="st-sec" id="data" aria-labelledby="st-data-h">
            <header className="st-sec-h">
              <div>
                <h2 id="st-data-h">데이터</h2>
                <p>브랜드는 이 기기의 브라우저에만 저장. 서버 없음</p>
              </div>
              <span className="st-size">브랜드 3개 · 1.2MB</span>
            </header>
            <ul className="st-rows">
              <li>
                <div>
                  <strong>백업 내보내기</strong>
                  <span>브랜드 전체를 JSON 파일 하나로 저장</span>
                </div>
                <button type="button" className="hsg-btn ghost sm">JSON 내보내기</button>
              </li>
              <li>
                <div>
                  <strong>백업 가져오기</strong>
                  <span>JSON 파일의 브랜드를 이 기기에 추가</span>
                </div>
                <button type="button" className="hsg-btn ghost sm">JSON 가져오기</button>
              </li>
              <li className="danger">
                <div>
                  <strong>이 기기 데이터 지우기</strong>
                  <span>브랜드·판 전부 삭제, 되돌릴 수 없음. 먼저 백업 권장</span>
                </div>
                <button type="button" className="hsg-btn danger sm">데이터 지우기</button>
              </li>
            </ul>
          </section>

          <section className="st-sec" id="about" aria-labelledby="st-about-h">
            <header className="st-sec-h">
              <div>
                <h2 id="st-about-h">정보</h2>
                <p>BrainChild Studio No.06</p>
              </div>
            </header>
            <dl className="st-dl">
              <div>
                <dt>버전</dt>
                <dd>0.0.0</dd>
              </div>
              <div>
                <dt>라이선스</dt>
                <dd>MIT</dd>
              </div>
              <div>
                <dt>글꼴 라이선스</dt>
                <dd>Pretendard · SIL OFL 1.1 / Geist · SIL OFL 1.1</dd>
              </div>
              <div>
                <dt>소스</dt>
                <dd>
                  <a href="https://github.com/brainchildStudio/livery" className="st-link" rel="noreferrer">
                    GitHub ↗
                  </a>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
      <StatusBar ai={ai} extra={s === 'on' ? '모델 sonnet' : undefined} />
    </div>
  )
}

export const screen: WireScreen = { id: 'ST', title: 'ST 설정', states: ST_STATES, Page }
