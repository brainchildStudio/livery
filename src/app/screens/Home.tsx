// HM 홈: 새 브랜드, 이 기기의 브랜드 목록, 예시로 열기
import { useEffect, useState, type FormEvent } from 'react'
import { SAMPLES } from '../../engine/brand.ts'
import { iconFlatSVG } from '../../engine/svg.ts'
import { Link, navigate, useSearch } from '../../router'
import { useBridge } from '../bridge.ts'
import { SERVICE } from '../brand-meta.ts'
import { createBrand, openSample } from '../flow.ts'
import { t } from '../i18n.ts'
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
  return `${d.getMonth() + 1}${t('월')} ${d.getDate()}${t('일')}`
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

  const create = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || aiOff) return
    const rec = await createBrand(await getStore(), name, line)
    navigate(`/b/${rec.id}`)
  }
  const sample = async (slug: string) => {
    const rec = await openSample(await getStore(), slug)
    if (rec) navigate(`/b/${rec.id}`)
  }
  const cur = SAMPLES[pick] ?? SAMPLES[0]
  const empty = list !== null && list.length === 0
  const ready = !!name.trim() && !aiOff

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

      {aiOff && (
        <div className="lv-banner" role="status">
          <i aria-hidden />
          <p><b>{t('AI 연결 없음.')}</b> {t('새 브랜드 제안에는 연결 필요. 예시 열기와 저장된 브랜드 편집은 그대로 사용 가능')} <Link to="/settings">{t('설정에서 연결하기')}</Link></p>
        </div>
      )}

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
                <input name="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Mossgrain" autoComplete="off" />
              </label>
              <label>
                <span>{t('한 문장')}<small>{line.length}/80</small></span>
                <input name="line" value={line} maxLength={80} onChange={(e) => setLine(e.target.value)} placeholder={t('동네 빵집의 정기배송, 따뜻하고 단단한 느낌')} autoComplete="off" />
              </label>
              <div className="lv-act">
                <button type="submit" className="lv-go" disabled={!ready}>{t('심볼 제안 받기')}</button>
                <p>{aiOff ? t('AI 연결 필요') : t('로그인 없음 · 기기에만 저장')}</p>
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
              <span>{cur.line}</span>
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
                  <Link to={`/b/${b.id}`}>
                    <Icon3D brand={toEngine(b)} cacheKey={`b:${b.id}:${b.updatedAt}`} px={56} size={256} className="lv-ico" />
                    <b>{b.name}</b>
                    <span className="lv-line">{b.line}</span>
                    <small>{t('고친 날')} {editedAt(b.updatedAt)}</small>
                  </Link>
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
