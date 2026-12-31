// ST 설정: AI 연결(브리지 상태·여는 법·모델), 언어, 이 기기 데이터(지우기·백업), 정보. 기능 뼈대만, 디자인은 다음 단계
import { useEffect, useRef, useState } from 'react'
import { SAMPLES } from '../../engine/brand.ts'
import { iconFlatSVG } from '../../engine/svg.ts'
import { Link } from '../../router'
import { exportBackup, importBackup, parseBackup } from '../backup.ts'
import { BRIDGE_COMMAND, BRIDGE_COMMAND_DEV, defaultModel, setPrefs, useBridge, useFakeAi, usableAgent, type AgentId } from '../bridge.ts'
import { SERVICE } from '../brand-meta.ts'
import { ensureFonts } from '../fonts.ts'
import { setLang, t, useLang } from '../i18n.ts'
import { getStore } from '../session.ts'
import { LangToggle } from './parts.tsx'
import { ConnectGuide, Copy, TokenField } from './connect.tsx'
import './settings.css'

const AGENTS: { id: AgentId; label: string }[] = [{ id: 'claude', label: 'Claude Code' }, { id: 'codex', label: 'Codex' }]

/** "2.1.337 (Claude Code)" 처럼 괄호가 붙은 버전 문자열에서 숫자 부분만 */
const cleanVersion = (v: string | null | undefined) => (v ? (v.match(/\d+(?:\.\d+)+/)?.[0] ?? v.replace(/\s*\(.*?\)/g, '').trim()) : '')
const SECTIONS = ['ai', 'lang', 'data', 'about'] as const

export function SettingsScreen() {
  const { status, prefs, refresh } = useBridge()
  const lang = useLang()
  const L = (ko: string, en: string) => (lang === 'en' ? en : ko)
  const [count, setCount] = useState<number | null>(null)
  const [msg, setMsg] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const countBrands = async () => setCount((await (await getStore()).listBrands()).length)
  useEffect(() => { ensureFonts(); void countBrands() }, [])

  const fake = useFakeAi()
  const using = usableAgent(status, prefs)
  const info = status.state === 'on' && using ? status.agents[using] : null
  const modelId = using === prefs.agent ? prefs.model : using ? defaultModel(using) : ''
  const modelLabel = info?.models.find((m) => m.id === modelId)?.label ?? (modelId || t('CLI 기본값'))
  const agentLabel = AGENTS.find((a) => a.id === using)?.label ?? ''
  const pickAgent = (agent: AgentId) => setPrefs({ agent, model: defaultModel(agent) })
  const state: 'checking' | 'off' | 'error' | 'on' | 'none' = fake ? 'on' : status.state === 'on' && !using ? 'none' : status.state

  const download = async () => {
    const data = await exportBackup(await getStore())
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url; a.download = `livery-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click()
    URL.revokeObjectURL(url)
    setMsg(`${t('브랜드')} ${data.brands.length}${t('개 내보냄')}`)
  }
  const upload = async (f: File | undefined) => {
    if (!f) return
    try {
      const r = await importBackup(await getStore(), parseBackup(await f.text()))
      setMsg(`${t('브랜드')} ${r.brands}${t('개 가져옴')}`); await countBrands()
    } catch (e) { setMsg(t(e instanceof Error ? e.message : String(e))) }
    if (file.current) file.current.value = ''
  }
  const clear = async () => { await (await getStore()).clearAll(); setConfirmClear(false); setMsg(t('이 기기 데이터 지움')); await countBrands() }

  const headline = { checking: t('확인 중'), off: L('꺼짐', 'Off'), error: t('오류'), on: L('켜짐', 'On'), none: L('켜짐, AI 없음', 'On, no AI found') }[state]
  const navNames: Record<(typeof SECTIONS)[number], string> = { ai: t('AI 연결'), lang: t('언어'), data: t('이 기기 데이터'), about: t('정보') }

  return (
    <div className="st2-root" data-state={state}>
      <header className="st2-bar">
        <Link to="/" className="st2-brand">
          <span className="st2-logo" dangerouslySetInnerHTML={{ __html: iconFlatSVG(SAMPLES[0], 26) }} aria-hidden />
          <b>{SERVICE.name}</b>
        </Link>
        <span className="st2-crumb" aria-current="page">{t('설정')}</span>
        <div className="st2-bar-r">
          <Link to="/" className="st2-back">{L('홈으로', 'Back to home')}</Link>
          <LangToggle />
        </div>
      </header>

      <div className="st2-wrap">
        <nav className="st2-nav" aria-label={t('설정')}>
          <h1>{t('설정')}</h1>
          <ul>
            {SECTIONS.map((id) => <li key={id}><a href={`#st2-${id}`}>{navNames[id]}</a></li>)}
          </ul>
        </nav>

        <main className="st2-main">
          <section className="st2-sec" id="st2-ai" aria-labelledby="st2-ai-h">
            <header className="st2-sec-h">
              <h2 id="st2-ai-h">{t('AI 연결')}</h2>
              <p>{t('브리지는 이 컴퓨터의 Claude Code, Codex를 부르는 작은 프로그램. 로그인, API 키, 우리 서버 없음')}</p>
            </header>

            <div className="st2-live" role="status" aria-live="polite">
              <span className="st2-pulse" aria-hidden />
              <div className="st2-live-t">
                <small>{L('브리지', 'Bridge')}</small>
                <strong>{headline}</strong>
              </div>
              <button type="button" className="st2-ghost" onClick={refresh} disabled={fake}>{t('다시 확인')}</button>
            </div>

            {state === 'on' && info && !fake ? (
              <dl className="st2-facts">
                <div><dt>AI</dt><dd>{agentLabel}</dd></div>
                <div><dt>{t('모델')}</dt><dd>{modelLabel}</dd></div>
                {cleanVersion(info.version) ? <div><dt>{L('버전', 'Version')}</dt><dd className="mono">{cleanVersion(info.version)}</dd></div> : null}
              </dl>
            ) : null}
            {fake ? <p className="st2-note">{t('켜짐 (개발용 가짜 AI)')}</p> : null}
            {state === 'error' && status.state === 'error' ? <p className="st2-err">{t(status.message)}</p> : null}
            {state === 'none' ? <p className="st2-err">{t('켜짐. 설치된 Claude Code, Codex 없음')}</p> : null}

            {state !== 'on' ? (
              <ConnectGuide />
            ) : (
              <details className="st2-reopen">
                <summary>{L('다시 여는 법', 'How to start it again')}</summary>
                <Copy text={BRIDGE_COMMAND} />
                <p className="st2-note">{t('터미널에서 실행한 채로 두기')}</p>
                {import.meta.env.DEV ? <p className="st2-note">{L('개발 중이면', 'When developing:')} <code>{BRIDGE_COMMAND_DEV}</code></p> : null}
                <TokenField />
              </details>
            )}

            <div className="st2-pick" aria-disabled={state !== 'on'}>
              <h3 id="st2-pick-h">{t('AI 고르기')}</h3>
              <div className="st2-tiles" role="radiogroup" aria-labelledby="st2-pick-h">
                {AGENTS.map((a) => {
                  const ag = status.state === 'on' ? status.agents[a.id] : undefined
                  const installed = status.state === 'on' && !!ag?.installed
                  const sel = prefs.agent === a.id
                  return (
                    <button key={a.id} type="button" role="radio" aria-checked={sel} disabled={status.state === 'on' && !installed} onClick={() => pickAgent(a.id)} className="st2-tile">
                      <span className="st2-tile-n">{a.label}</span>
                      <span className="st2-tile-s">
                        {status.state !== 'on' ? L('연결 뒤 확인', 'Checked once connected') : installed ? (cleanVersion(ag?.version) ? `v${cleanVersion(ag?.version)}` : L('설치됨', 'Installed')) : t('설치 안 됨')}
                      </span>
                    </button>
                  )
                })}
              </div>
              <label className="st2-field">
                <span>{t('모델')}</span>
                <select value={prefs.model} onChange={(e) => setPrefs({ agent: prefs.agent, model: e.target.value })}>
                  {(status.state === 'on' ? status.agents[prefs.agent]?.models ?? [] : []).map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                  {status.state !== 'on' ? <option value={prefs.model}>{prefs.model ? prefs.model[0].toUpperCase() + prefs.model.slice(1) : t('CLI 기본값')}</option> : null}
                </select>
              </label>
              <p className="st2-note">{t('기본값: Claude Code는 Sonnet, Codex는 CLI 기본값')}</p>
            </div>
          </section>

          <section className="st2-sec" id="st2-lang" aria-labelledby="st2-lang-h">
            <header className="st2-sec-h"><h2 id="st2-lang-h">{t('언어')}</h2></header>
            <div className="st2-seg" role="radiogroup" aria-labelledby="st2-lang-h">
              <button type="button" role="radio" aria-checked={lang === 'ko'} onClick={() => setLang('ko')}>한국어</button>
              <button type="button" role="radio" aria-checked={lang === 'en'} onClick={() => setLang('en')}>English</button>
            </div>
          </section>

          <section className="st2-sec" id="st2-data" aria-labelledby="st2-data-h">
            <header className="st2-sec-h">
              <h2 id="st2-data-h">{t('이 기기 데이터')}</h2>
              <p>{t('브라우저에만 저장됨')}</p>
            </header>
            <p className="st2-count"><strong>{count ?? '-'}</strong><span>{t('저장된 브랜드')}{count === null ? '' : ` ${count}${t('개')}`}</span></p>
            <div className="st2-row">
              <button type="button" className="st2-solid" onClick={download}>{t('브랜드 백업 내보내기')}</button>
              <button type="button" className="st2-ghost" onClick={() => file.current?.click()}>{t('백업 가져오기')}</button>
              <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => upload(e.target.files?.[0])} />
            </div>
            {msg ? <p className="st2-msg" role="status">{msg}</p> : null}
            <div className="st2-danger" data-open={confirmClear}>
              {confirmClear ? (
                <div role="alertdialog" aria-labelledby="st2-clear-h">
                  <p id="st2-clear-h"><b>{t('지우기 확인. 되돌릴 수 없음')}</b></p>
                  <p className="st2-note">{L(`브랜드 ${count ?? 0}개가 이 기기에서 사라짐. 먼저 백업을 내보내 두기`, `${count ?? 0} brand(s) will be removed from this device. Export a backup first`)}</p>
                  <div className="st2-row">
                    <button type="button" className="st2-del" onClick={clear}>{L('지우기', 'Erase')}</button>
                    <button type="button" className="st2-ghost" onClick={() => setConfirmClear(false)} autoFocus>{t('취소')}</button>
                  </div>
                </div>
              ) : (
                <button type="button" className="st2-del-o" onClick={() => setConfirmClear(true)}>{t('이 기기 데이터 지우기')}</button>
              )}
            </div>
          </section>

          <section className="st2-sec" id="st2-about" aria-labelledby="st2-about-h">
            <header className="st2-sec-h"><h2 id="st2-about-h">{t('정보')}</h2></header>
            <dl className="st2-facts rows">
              <div><dt>{t('라이선스')}</dt><dd>MIT</dd></div>
              <div><dt>{t('글꼴')}</dt><dd>Geist, Pretendard <span className="st2-dim">SIL Open Font License 1.1</span></dd></div>
              <div><dt>GitHub</dt><dd><span className="st2-dim">{t('공개 때 연결')}</span></dd></div>
            </dl>
            <p className="st2-foot">BrainChild Studio No.{SERVICE.studioNo}</p>
          </section>
        </main>
      </div>
    </div>
  )
}
