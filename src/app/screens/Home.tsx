// HM 홈: 새 브랜드, 이 기기의 브랜드 목록, 예시로 열기
import { Component, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { SAMPLES } from '../../engine/brand.ts'
import { cleanText, NAME_MAX } from '../../engine/glyph.ts'
import { iconFlatSVG } from '../../engine/svg.ts'
import { Link, navigate, useSearch } from '../../router'
import { useBridge } from '../bridge.ts'
import { SERVICE } from '../brand-meta.ts'
import { createBrand, openSample } from '../flow.ts'
import { getLang, t } from '../i18n.ts'
import { ensureFonts } from '../fonts.ts'
import { toEngine, type BrandRec } from '../model.ts'
import { getStore } from '../session.ts'
import { LangToggle } from './parts.tsx'
import { Icon3D } from './home-icon.tsx'
import './home.css'

const DAY = 86400000
/** 고친 날: 오늘, 어제, N일 전, 그 뒤는 월 일 */
function editedAt(ts: number): string {
  const d = new Date(ts), now = new Date()
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / DAY)
  if (days <= 0) return t('오늘')
  if (days === 1) return t('어제')
  if (days < 7) return `${days}${t('일 전')}`
  return getLang() === 'en' ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : `${d.getMonth() + 1}월 ${d.getDate()}일`
}

/** 카드 하나를 그리다 던져도 홈 전체가 멈추지 않게, 그 칸만 지울 수 있는 칸으로 바꿈 */
class CardGuard extends Component<{ fallback: ReactNode; children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  render() { return this.state.broken ? this.props.fallback : this.props.children }
}

function BrandCard({ b }: { b: BrandRec }) {
  return (
    <Link to={`/b/${b.id}`}>
      <Icon3D brand={toEngine(b)} cacheKey={`b:${b.id}:${b.updatedAt}`} px={56} size={256} className="lv-ico" />
      <b>{b.name}</b>
      <span className="lv-line">{b.line}</span>
      <small>{t('고친 날')} {editedAt(b.updatedAt)}</small>
    </Link>
  )
}

export function HomeScreen() {
  const [name, setName] = useState('')
  const [line, setLine] = useState('')
  const [list, setList] = useState<BrandRec[] | null>(null)
  const [pick, setPick] = useState(0)
  // 실제 브리지 상태. 확인 중에는 배너를 띄우지 않음. 주소의 ?ai=off 는 화면 캡처용으로 남김
  const bridge = useBridge()
  const aiOff = useSearch().get('ai') === 'off' || (bridge.status.state !== 'checking' && !bridge.ok)

  useEffect(() => { ensureFonts(); getStore().then((s) => s.listBrands()).then(setList) }, [])

  // start: AI 연결 없이 만든 브랜드가 편집기에서 열리는 자리(글자 탭 또는 프롬프트 복사 칸)
  const make = async (start?: 'glyph' | 'prompt') => {
    if (!cleanText(name).trim()) return
    const rec = await createBrand(await getStore(), name, line)
    navigate(`/b/${rec.id}${start ? `?start=${start}` : ''}`)
  }
  const create = (e: FormEvent) => {
    e.preventDefault()
    void make(aiOff ? 'glyph' : undefined)
  }
  const sample = async (slug: string) => {
    const rec = await openSample(await getStore(), slug)
    if (rec) navigate(`/b/${rec.id}`)
  }
  const remove = async (id: string) => {
    if (!window.confirm(t('지우기 확인. 되돌릴 수 없음'))) return
    await (await getStore()).deleteBrand(id)
    setList((l) => l?.filter((b) => b.id !== id) ?? null)
  }
  const cur = SAMPLES[pick] ?? SAMPLES[0]
  const empty = list !== null && list.length === 0
  const ready = !!cleanText(name).trim()

  return (
    <div className="lv-home" data-ai={aiOff ? 'off' : 'on'}>
      <header className="lv-bar">
        <Link to="/" className="lv-brand">
          <span className="lv-logo" dangerouslySetInnerHTML={{ __html: iconFlatSVG(SAMPLES[0], 26) }} aria-hidden />
          <b>{SERVICE.name}</b>
          <span className="lv-no">BrainChild Studio No.{SERVICE.studioNo}</span>
        </Link>
        <div className="lv-bar-r">
          <Link to="/settings" className="lv-ai"><i aria-hidden />{aiOff ? t('AI 연결 없음') : t('AI 연결됨')}</Link>
          <LangToggle />
        </div>
      </header>

      <main className="lv-main">
        <section className="lv-hero">
          <div className="lv-copy">
            <p className="lv-flow"><span>Sentence</span><span>AI</span><span>Livery</span><span>Kit</span></p>
            <h1>{t('심볼은 AI가,')}<br /><em>{t('킷은 Livery가.')}</em></h1>
            <p className="lv-sub">{t('이름과 한 문장이면 심볼 6안 도착. 앱 아이콘, 파비콘, 공유 카드까지 한 벌로 묶음')}</p>

            <form className="lv-form" onSubmit={create} aria-labelledby="new">
              <h2 id="new" className="sr">{t('새 브랜드')}</h2>
              <label>
                <span>{t('이름')}</span>
                <input name="name" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} placeholder="Mossgrain" autoComplete="off" />
              </label>
              <label>
                <span>{t('한 문장')}<small>{line.length}/80</small></span>
                <input name="line" value={line} maxLength={80} onChange={(e) => setLine(e.target.value)} placeholder={t('동네 빵집의 정기배송, 따뜻하고 단단한 느낌')} autoComplete="off" />
              </label>
              <div className="lv-act">
                {aiOff ? (
                  <>
                    <button type="submit" className="lv-go" disabled={!ready} data-start="glyph">{t('글자로 시작')}</button>
                    <button type="button" className="lv-go lv-alt" disabled={!ready} data-start="prompt" onClick={() => make('prompt')}>{t('프롬프트 복사로 시작')}</button>
                    <p>{t('AI 연결 없이 시작. 6안 자동 제안은 연결 뒤')} <Link to="/settings">{t('설정에서 연결하기')}</Link></p>
                  </>
                ) : (
                  <>
                    <button type="submit" className="lv-go" disabled={!ready}>{t('심볼 제안 받기')}</button>
                    <p>{t('로그인 없음 · 기기에만 저장')}</p>
                  </>
                )}
              </div>
            </form>
          </div>

          <section className="lv-stage" aria-labelledby="ex">
            <div className="lv-stage-head">
              <h2 id="ex">{t('예시로 열어 보기')}</h2>
              <span className="lv-tag">{t('AI 없이')}</span>
            </div>
            <div className="lv-glow" style={{ ['--tint' as string]: cur.colors.primary }} aria-hidden />
            <div className="lv-hero-icon" key={cur.slug}>
              <Icon3D brand={cur} cacheKey={`s:${cur.slug}`} px={280} size={512} />
              <i className="lv-floor" aria-hidden />
            </div>
            <div className="lv-hero-meta">
              <b>{cur.name}</b>
              <span>{t(cur.line)}</span>
            </div>
            <button type="button" className="lv-open" onClick={() => sample(cur.slug)} data-sample={cur.slug}>{t('열어 보기')}</button>
            <ul className="lv-thumbs" role="tablist" aria-label={t('예시 고르기')}>
              {SAMPLES.map((s, i) => (
                <li key={s.slug}>
                  <button type="button" role="tab" aria-selected={i === pick} aria-label={s.name} onClick={() => setPick(i)} onDoubleClick={() => sample(s.slug)}>
                    <Icon3D brand={s} cacheKey={`s:${s.slug}`} px={52} size={512} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </section>

        <section className="lv-mine" aria-labelledby="mine">
          <div className="lv-sec-head">
            <h2 id="mine">{t('이 기기의 브랜드')}</h2>
            {list && list.length > 0 && <span className="lv-n">{list.length}</span>}
            <small>{t('이 기기에만 저장')}</small>
          </div>
          {list === null ? null : empty ? (
            <p className="lv-empty ap-empty">{t('저장된 브랜드 없음')}<span>{t('만든 브랜드는 이곳에 쌓임. 처음이면 위 예시부터 열어 보기')}</span></p>
          ) : (
            <ul className="lv-list">
              {list.map((b) => (
                <li key={b.id}>
                  <CardGuard fallback={
                    <div className="lv-broken">
                      <span><b>{b.name}</b><small>{t('열 수 없는 브랜드')}</small></span>
                      <button type="button" onClick={() => void remove(b.id)}>{t('삭제')}</button>
                    </div>
                  }>
                    <BrandCard b={b} />
                  </CardGuard>
                </li>
              ))}
            </ul>
          )}
        </section>

        <footer className="lv-foot">
          {import.meta.env.DEV ? <Link to="/design/ia">{t('설계 판')}</Link> : null}
          <span>BrainChild Studio</span>
        </footer>
      </main>
    </div>
  )
}
