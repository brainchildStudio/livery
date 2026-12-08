// ED 편집기: 왼쪽 심볼 제안, 가운데 보기 탭, 오른쪽 속성·점검·판, 아래 상태 줄. EX 시트는 /export 일 때 위에 열림
// 폰 폭(860px 이하)은 가운데 장면 + 아래 시트(심볼·다듬기). 스타일은 editor.css
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { DARK, onColor, type Brand as EngineBrand } from '../../engine/brand.ts'
import { faviconSmallSVG, iconFlatSVG, lockupSVG } from '../../engine/svg.ts'
import { DEFAULT_BG, aiMarkOf, isV2Mark, srcOf, strokesOf } from '../../engine/mark.ts'
import { markSVG } from '../../engine/mark-svg.ts'
import { Link, navigate, useSearch } from '../../router'
import { SERVICE } from '../brand-meta.ts'
import { brandChecks } from '../checks.ts'
import { editBrand, instructFor, isDirty, pickProposal, proposeFor, rerollSlot, restoreVersion, revert, reviewFor, saveVersion, varyFor } from '../flow.ts'
import { ensureFonts, lockupOutline } from '../fonts.ts'
import { setLang, t, useLang } from '../i18n.ts'
import { BG_KINDS, BG_TONES, FINISHES, FONT_PAIRS, ROLES, toEngine, type BrandRec, type Proposal, type Review, type Version } from '../model.ts'
import { renderIconURL, renderOgURL } from '../render.ts'
import { reviewShots } from '../shots.ts'
import { useBridge } from '../bridge.ts'
import { getAdapter, getStore } from '../session.ts'
import { takeJob, type Job } from '../resume.ts'
import { ConnectSheet } from './ConnectSheet.tsx'
import { CardView } from './CardView.tsx'
import { ExportSheet } from './ExportSheet.tsx'
import { ManualAi } from './ManualAi.tsx'
import { GlyphTab, UploadTab } from './SymbolTabs.tsx'
import { useAsync } from './parts.tsx'
import './editor.css'
import './ai-ui.css'

const VIEWS = [['mark', '심볼'], ['icon', '앱 아이콘 3D'], ['logo', '로고'], ['small', '작은 크기'], ['og', '공유 카드'], ['home', '홈 화면'], ['card', '명함']] as const
type View = (typeof VIEWS)[number][0]
const KIND_LABEL = { strokes: '획', shapes: '면', monogram: '모노그램', emblem: '엠블럼', wordmark: '워드마크', svg: '올린 SVG' } as const
const LIGHT_ART = '#f4f1ec'
const DIM_ART = '#6b625f'
const dataSvg = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
const two = (n: number) => String(n).padStart(2, '0')

function Spinner({ label }: { label: string }) {
  return <p className="ev-busy" role="status"><i aria-hidden />{label}</p>
}

function Card({ p, i, selected, onPick, onAgain, busy }: { p: Proposal; i: number; selected: boolean; onPick: () => void; onAgain?: () => void; busy?: boolean }) {
  const failed = p.errors.length > 0
  return (
    <li className={`ev-card card${failed ? ' failed' : ''}${selected ? ' selected' : ''}`} data-failed={failed || undefined}>
      <button type="button" className="ev-art" tabIndex={-1} aria-hidden disabled={failed} onClick={onPick}
        dangerouslySetInnerHTML={{ __html: markSVG(srcOf(p.mark), { color: failed ? DIM_ART : LIGHT_ART, size: 72 }) }} />
      <span className="ev-no">{two(i + 1)}</span>
      {selected ? <span className="ev-now">{t('지금')}</span> : null}
      <p className="ev-reason">{t(p.reason)}</p>
      {failed
        ? <>
          <p className="ev-why"><b>{t('검사 탈락')}</b>{p.errors[0]}</p>
          {onAgain ? <button type="button" className="ev-ghost ai2-again" disabled={busy} onClick={onAgain}>{busy ? t('다시 받는 중') : t('이 칸만 다시')}</button> : null}
        </>
        : <button type="button" className="ev-pick" onClick={onPick}>{selected ? t('고른 안') : t('고르기')}</button>}
    </li>
  )
}

function Scene({ b, view, dark }: { b: EngineBrand; view: View; dark: boolean }) {
  const key = JSON.stringify(b)
  const icon = useAsync(() => (view === 'icon' ? renderIconURL(b) : Promise.resolve('')), [key, view])
  const og = useAsync(() => (view === 'og' ? renderOgURL(b) : Promise.resolve('')), [key, view])
  const outline = useAsync(() => (view === 'logo' ? lockupOutline(b.name) : Promise.resolve(null)), [b.name, view])
  const theme = dark ? 'dark' : 'light'
  if (view === 'mark') return <div className="ev-mark" dangerouslySetInnerHTML={{ __html: markSVG(b.mark, { color: b.colors.primary, accent: b.colors.secondary, size: 320 }) }} />
  if (view === 'icon') return icon.value ? <img className="shot" alt="" src={icon.value} width={420} height={420} /> : <Spinner label={t('3D 그리는 중')} />
  if (view === 'og') return og.value ? <img className="shot" alt="" src={og.value} width={720} height={378} /> : <Spinner label={t('3D 그리는 중')} />
  if (view === 'logo') {
    const ol = outline.value
    if (!ol) return <Spinner label={t('만드는 중')} />
    return (
      <div className="ev-logos">
        <div dangerouslySetInnerHTML={{ __html: lockupSVG(b, 'horizontal', theme, ol).replace('<svg ', '<svg width="360" ') }} />
        <div dangerouslySetInnerHTML={{ __html: lockupSVG(b, 'vertical', theme, ol).replace('<svg ', '<svg width="200" ') }} />
      </div>
    )
  }
  if (view === 'small') {
    return (
      <div className="ev-smalls">
        {[16, 32, 64].map((px) => (
          <figure key={px}>
            <img alt="" src={dataSvg(faviconSmallSVG(b, px))} width={px} height={px} />
            <img alt="" src={dataSvg(faviconSmallSVG(b, px))} width={px * 4} height={px * 4} />
            <figcaption style={{ color: onColor(dark ? DARK : b.colors.paper) }}>{px}px</figcaption>
          </figure>
        ))}
      </div>
    )
  }
  const tiles = [b.colors.secondary, b.colors.ink, b.colors.paper, b.colors.primary, b.colors.secondary, b.colors.ink, b.colors.paper, b.colors.primary]
  return (
    <div className="ev-home">
      {tiles.slice(0, 4).map((c, i) => <span key={`a${i}`} style={{ background: c }} />)}
      <span className="mine" dangerouslySetInnerHTML={{ __html: iconFlatSVG(b, 72) }} />
      {tiles.slice(4).map((c, i) => <span key={`b${i}`} style={{ background: c }} />)}
    </div>
  )
}

function Logo() {
  return (
    <svg className="ev-logo" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
      <path d="M3 2v13a7 7 0 0 0 7 7h12" />
      <path d="M9.5 2v8a4 4 0 0 0 4 4H22" />
    </svg>
  )
}

function Lang() {
  const lang = useLang()
  return (
    <div className="ev-lang" role="group" aria-label="language">
      <button type="button" aria-pressed={lang === 'ko'} onClick={() => setLang('ko')}>KO</button>
      <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
    </div>
  )
}

function Soon({ children }: { children: string }) {
  return <button type="button" className="ev-soon" disabled title={t('준비 중')}>{children}</button>
}

export function EditorScreen({ id, exportOpen }: { id: string; exportOpen: boolean }) {
  const search = useSearch()
  const view = (VIEWS.find(([v]) => v === search.get('view'))?.[0] ?? 'mark') as View
  const vParam = search.get('v')
  const [rec, setRec] = useState<BrandRec | null | undefined>(undefined)
  const [proposals, setProposals] = useState<Proposal[]>([])
  const [slots, setSlots] = useState<number | null>(null) // 제안 중이면 지금까지 도착한 칸 수
  const [variants, setVariants] = useState<Proposal[]>([])
  const [varying, setVarying] = useState(false)
  const [versions, setVersions] = useState<Version[]>([])
  const [dirty, setDirty] = useState(false)
  const [tab, setTab] = useState<'attr' | 'check' | 'ai' | 'ver'>('attr')
  const [src, setSrc] = useState<'ai' | 'glyph' | 'upload'>('ai')
  const [aiMsg, setAiMsg] = useState<{ kind: 'need' | 'error'; text: string } | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [reviews, setReviews] = useState<Review[] | null>(null)
  const bridge = useBridge()
  const [parked, setParked] = useState<Job | null>(null) // F12: 연결이 없어 맡겨 둔 일
  const [againId, setAgainId] = useState<string | null>(null)
  const [instruction, setInstruction] = useState('')
  const [instructing, setInstructing] = useState(false)
  const [dark, setDark] = useState(false)
  const [sheet, setSheet] = useState<'marks' | 'refine' | null>(null) // 폰 폭에서만 보이는 아래 시트
  const started = useRef('')

  useEffect(() => { void ensureFonts() }, [])

  const refresh = useCallback(async (r: BrandRec) => {
    const s = await getStore()
    setVersions(await s.listVersions(r.id))
    setDirty(await isDirty(s, r))
  }, [])
  const apply = useCallback(async (r: BrandRec) => { setRec(r); await refresh(r) }, [refresh])

  const propose = useCallback(async (r: BrandRec) => {
    const s = await getStore()
    const ai = await getAdapter()
    if (!ai) { setAiMsg({ kind: 'need', text: '' }); setParked({ kind: 'propose' }); return }
    setAiMsg(null); setSlots(0)
    try {
      const list = await proposeFor(s, ai, r, (_c, i) => setSlots(i + 1))
      setProposals(list)
    } catch (e) { setAiMsg({ kind: 'error', text: e instanceof Error ? e.message : String(e) }) }
    setSlots(null)
  }, [])

  const runVary = async (r: BrandRec) => {
    const ai = await getAdapter()
    if (!ai) { setAiMsg({ kind: 'need', text: '' }); setParked({ kind: 'vary' }); return }
    setAiMsg(null); setVarying(true)
    try { setVariants(await varyFor(await getStore(), ai, r)) } catch (e) { setAiMsg({ kind: 'error', text: e instanceof Error ? e.message : String(e) }) }
    setVarying(false)
  }
  const runReview = async (r: BrandRec) => {
    const ai = await getAdapter(), eb0 = toEngine(r)
    if (!ai || !eb0) { setAiMsg({ kind: 'need', text: '' }); if (!ai) setParked({ kind: 'review' }); return }
    setAiMsg(null); setReviewing(true); setReviews([]); setTab('ai'); setSheet((x) => (x ? 'refine' : x))
    try {
      const out = await reviewFor(await getStore(), ai, r, (mark) => reviewShots({ ...eb0, mark: srcOf(mark) }), setReviews)
      await apply(out.rec); setReviews(out.reviews)
    } catch (e) { setAiMsg({ kind: 'error', text: e instanceof Error ? e.message : String(e) }) }
    setReviewing(false)
  }

  const runInstruct = async (r: BrandRec, text: string) => {
    const ai = await getAdapter()
    if (!ai) { setAiMsg({ kind: 'need', text: '' }); setParked({ kind: 'instruct', text }); return }
    setAiMsg(null); setInstructing(true); setTab('ai')
    try { await apply(await instructFor(await getStore(), ai, r, text)); setInstruction('') } catch (e) { setAiMsg({ kind: 'error', text: e instanceof Error ? e.message : String(e) }) }
    setInstructing(false)
  }
  const runAgain = async (r: BrandRec, id: string) => {
    const ai = await getAdapter()
    if (!ai) { setAiMsg({ kind: 'need', text: '' }); setParked({ kind: 'again', id }); return }
    setAiMsg(null); setAgainId(id)
    try { setProposals(await rerollSlot(await getStore(), ai, r, proposals, id)) } catch (e) { setAiMsg({ kind: 'error', text: e instanceof Error ? e.message : String(e) }) }
    setAgainId(null)
  }
  const runJob = (job: Job, r: BrandRec) => {
    if (job.kind === 'propose') void propose(r)
    else if (job.kind === 'vary') void runVary(r)
    else if (job.kind === 'review') void runReview(r)
    else if (job.kind === 'instruct') void runInstruct(r, job.text)
    else void runAgain(r, job.id)
  }
  // 연결되면 맡겨 둔 일을 한 번만 이어 감. 상태 확인 결과가 올 때마다 봄(맡기는 순간의 낡은 값으로는 돌리지 않음)
  const jobRef = useRef(runJob)
  jobRef.current = runJob
  const park = useRef({ job: null as Job | null, rec: null as BrandRec | null })
  park.current = { job: parked, rec: rec ?? null }
  useEffect(() => {
    const { job, rec: r } = park.current
    const step = takeJob(job, bridge.ok)
    if (!step.run || !r) return
    setParked(step.parked)
    jobRef.current(step.run, r)
  }, [bridge.status]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (parked) bridge.refresh() }, [parked]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    (async () => {
      const s = await getStore()
      const r = await s.getBrand(id)
      if (!r) { setRec(null); return }
      setRec(r); await refresh(r)
      const all = await s.listProposals(id)
      const last = (k: Proposal['kind']) => { const x = all.filter((p) => (p.kind ?? 'propose') === k); const b = Math.max(0, ...x.map((p) => p.batch)); return x.filter((p) => p.batch === b) }
      setProposals(last('propose')); setVariants(last('vary'))
      if (!r.mark) setSheet('marks')
      if (!r.mark && all.length === 0 && started.current !== id) { started.current = id; void propose(r) }
    })()
  }, [id, refresh, propose])

  if (rec === undefined) return <div className="ev-root"><div className="ev"><Spinner label={t('불러오는 중')} /></div></div>
  if (rec === null) {
    return (
      <div className="ev-root"><div className="ev ev-missing">
        <p className="ev-empty">{t('이 기기에 없는 브랜드')}</p>
        <Link to="/" className="ev-export">{t('홈으로')}</Link>
      </div></div>
    )
  }

  const preview = vParam ? versions.find((v) => v.id === vParam) : undefined
  const shown: BrandRec = preview ? { ...rec, ...preview.snapshot } : rec
  const eb = toEngine(shown)
  const checks = brandChecks(shown)
  const locked = !!preview
  const go = (v: View) => navigate(`/b/${id}?view=${v}${vParam ? `&v=${vParam}` : ''}`, true)
  const edit = async (patch: Parameters<typeof editBrand>[2]) => { const s = await getStore(); await apply(await editBrand(s, rec, patch)) }
  const setMark = async (m: NonNullable<BrandRec['mark']>) => { const s = await getStore(); await apply(await editBrand(s, rec, { mark: m })) }
  const aiOk = !!aiMarkOf(rec.mark) // 글자·올린 SVG 심볼에는 AI 고치기·지시를 쓰지 않음
  const pick = async (p: Proposal) => { const s = await getStore(); await apply(await pickProposal(s, rec, p)); setVariants([]) }
  const sameMark = (p: Proposal) => (isV2Mark(p.mark) ? shown.mark?.kind === 'shapes' && shown.mark.id === p.mark.id : !!strokesOf(shown.mark) && JSON.stringify(strokesOf(shown.mark)!.strokes) === JSON.stringify(p.mark.strokes))
  const ver = versions.find((v) => v.id === rec.versionId)
  const failedCount = proposals.filter((p) => p.errors.length).length
  const proposing = slots !== null
  const boardBg = dark ? DARK : shown.colors.paper
  const tone = onColor(boardBg)
  const dotted = view === 'mark'
  const clock = (at: number) => new Date(at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="ev-root" style={{ '--accent': SERVICE.accent } as CSSProperties}>
      <div className="ev">
        <header className="ev-top">
          <Link to="/" className="ev-brand" aria-label={t('홈')}><Logo /><span>{SERVICE.name}</span></Link>
          <ol className="ev-steps">
            <li className="done"><i>1</i>{t('설명')}</li>
            <li className={rec.mark ? 'on' : ''}><i>2</i>{t('다듬기')}</li>
            <li className={exportOpen ? 'on' : ''}><i>3</i>{t('내보내기')}</li>
          </ol>
          <b className="ev-chip"><i className={checks.length ? 'warn' : 'ok'} aria-hidden />{rec.name}<small>{ver ? `/ ${t(ver.note)}` : `/ ${t('판 없음')}`}</small></b>
          <span className="ev-count" data-checks={checks.length}>{t('남은 점검')} <b>{checks.length}</b></span>
          {rec.mark
            ? <Link to={`/b/${id}/export`} className="ev-export">{t('내보내기')}</Link>
            : <span className="ev-export is-off" aria-disabled>{t('내보내기')}</span>}
        </header>

        <aside className="ev-panel ap-ed-left" data-open={sheet === 'marks' || undefined} aria-label={t('심볼 제안')}>
          <div className="ev-ph">
            <h2>{t('심볼')}<small>{proposing ? `${slots} / 6` : proposals.length || ''}</small></h2>
            <span className="ev-tag">{t('이 기기')}</span>
          </div>
          <nav className="ev-tabs" role="tablist" aria-label={t('심볼 고르는 길')}>
            <button type="button" role="tab" aria-selected={src === 'ai'} onClick={() => setSrc('ai')}>{t('AI 제안')}</button>
            <button type="button" role="tab" aria-selected={src === 'glyph'} onClick={() => setSrc('glyph')}>{t('글자')}</button>
            <button type="button" role="tab" aria-selected={src === 'upload'} onClick={() => setSrc('upload')}>{t('올리기')}</button>
          </nav>
          <div className="ev-scroll">
            {src === 'glyph' ? <GlyphTab mark={shown.mark} name={rec.name} locked={locked} onSet={setMark} /> : null}
            {src === 'upload' ? <UploadTab mark={shown.mark} locked={locked} onSet={setMark} /> : null}
            {src !== 'ai' ? null : proposing ? (
              <>
                <p className="ev-state"><b>{t('제안 중')} {slots} / 6</b></p>
                <i className="ev-bar" aria-hidden><u style={{ width: `${((slots ?? 0) / 6) * 100}%` }} /></i>
                <ul className="ev-cards">{Array.from({ length: 6 }, (_, i) => (
                  <li key={i} className={`ev-card card slot${i < (slots ?? 0) ? ' got' : ''}`}>
                    <div className="ev-art" />
                    <span className="ev-no">{two(i + 1)}</span>
                    <p className="ev-reason">{i < (slots ?? 0) ? t('도착') : t('자리 잡는 중')}</p>
                  </li>
                ))}</ul>
              </>
            ) : proposals.length === 0 ? (
              <div className="ev-blank">
                <p className="ev-state"><b>{t('제안 전')}</b></p>
                <p>{t('한 줄 설명으로 심볼 6안을 받음')}</p>
              </div>
            ) : (
              <>
                <p className="ev-state"><b>{failedCount ? `${t('6안 중 검사 탈락')} ${failedCount}` : t('6안 도착')}</b></p>
                <ul className="ev-cards">{proposals.map((p, i) => <Card key={p.id} p={p} i={i} selected={sameMark(p)} onPick={() => pick(p)} onAgain={locked ? undefined : () => runAgain(rec, p.id)} busy={againId !== null} />)}</ul>
              </>
            )}

            {src === 'ai' && aiOk ? (
              <section className="ev-vary">
                <div className="ev-ph sub">
                  <h3>{t('변형 4안')}</h3>
                  <button type="button" className="ev-ghost" disabled={varying || locked} onClick={() => runVary(rec)}>{t('변형 만들기')}</button>
                </div>
                {varying ? <Spinner label={t('만드는 중')} /> : variants.length === 0
                  ? <p className="ev-hint">{t('굵기, 끝, 기울기, 닫힘 네 가지로 변형')}</p>
                  : <ul className="ev-cards">{variants.map((p, i) => <Card key={p.id} p={p} i={i} selected={sameMark(p)} onPick={() => pick(p)} />)}</ul>}
              </section>
            ) : null}
          </div>
          {aiMsg ? (
            <p className="ev-why ai2-note">
              {aiMsg.kind === 'need'
                ? <><b>{t('AI 연결 필요')}</b><Link to="/settings">{t('설정에서 연결 방법 보기')}</Link></>
                : <><b>{t('AI 오류')}</b>{aiMsg.text}</>}
            </p>
          ) : null}
          {src === 'ai' ? <ManualAi rec={rec} disabled={locked || proposing} onDone={(list) => { setProposals(list) }} /> : null}
          <div className="ev-again" hidden={src !== 'ai'}>
            <label>{t('한 줄 설명')}
              <textarea readOnly value={rec.line} rows={2} placeholder={t('설명 없음')} />
            </label>
            <button type="button" className="ev-main" disabled={proposing || locked} onClick={() => propose(rec)}>{t('다시 제안')}</button>
          </div>
        </aside>

        <main className="ev-mid">
          <div className="ev-views">
            <nav className="ev-tabs" role="tablist" aria-label={t('보기')}>
              {VIEWS.map(([v, label]) => <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => go(v)}>{t(label)}</button>)}
            </nav>
            <div className="ev-seg ev-theme" role="group" aria-label={t('바탕')}>
              <button type="button" aria-pressed={!dark} onClick={() => setDark(false)}>{t('밝은 바탕')}</button>
              <button type="button" aria-pressed={dark} onClick={() => setDark(true)}>{t('어두운 바탕')}</button>
            </div>
          </div>
          {preview ? (
            <p className="ev-banner">
              <span>{t('지난 판 미리보기')} · {t(preview.note)}</span>
              <button type="button" className="ev-main sm" onClick={async () => { await apply(await restoreVersion(await getStore(), rec, preview)); navigate(`/b/${id}?view=${view}`, true) }}>{t('이 판으로 돌아가기')}</button>
              <Link to={`/b/${id}?view=${view}`} className="ev-ghost">{t('닫기')}</Link>
            </p>
          ) : null}
          <div className={`ev-stage${view === 'card' ? ' cd-stage' : ''}`}>
            {view === 'card' ? <CardView id={rec.id} eb={eb} /> : <>
            <p className="ev-cap"><i className={checks.length ? 'warn' : 'ok'} aria-hidden /><b>{rec.name}</b><span>/ {ver ? t(ver.note) : t('판 없음')}</span><code>{view === 'og' ? '1200 × 630' : '1024 × 1024'}</code></p>
            <div className={`ev-board${dotted ? ' grid' : ''}${view === 'og' ? ' wide' : ''}${dark ? ' dk' : ''}${eb ? '' : ' none'}`} data-view={view} style={eb ? { background: boardBg, color: tone } : undefined}>
              {eb
                ? <Scene b={eb} view={view} dark={dark} />
                : proposing ? <Spinner label={t('제안 중')} /> : <p className="ev-empty">{t('심볼을 고르면 여기에 보임')}</p>}
            </div>
            {eb && view === 'mark' ? <p className="ev-spec"><code>56 {t('격자')} · {eb.mark.kind === 'strokes' ? `${t('획')} ${eb.mark.strokes.length}` : eb.mark.kind === 'shapes' ? `${t('면')} ${(eb.mark.fills ?? []).length}` : t(KIND_LABEL[eb.mark.kind])}</code></p> : null}
            </>}
          </div>
          <div className="ev-tools" role="toolbar" aria-label={t('도구')}>
            <Soon>−</Soon><span className="ev-zoom">100%</span><Soon>+</Soon>
            <i className="ev-sep" aria-hidden />
            <button type="button" disabled={locked || !dirty} onClick={async () => apply(await revert(await getStore(), rec))}>{t('저장 판으로')}</button>
            <button type="button" disabled={locked || !aiOk || reviewing} onClick={() => runReview(rec)}>{reviewing ? t('AI가 보는 중') : t('AI 고치기')}</button>
            <i className="ev-sep" aria-hidden />
            <div className="ev-seg sm"><button type="button" aria-pressed disabled>{t('평면')}</button><button type="button" disabled>3D</button></div>
            <Soon>{t('돌리기')}</Soon>
            <Soon>{t('실제 크기')}</Soon>
          </div>
        </main>

        <aside className="ev-panel" data-open={sheet === 'refine' || undefined} aria-label={t('다듬기')}>
          <div className="ev-ph"><h2>{t('다듬기')}</h2></div>
          <nav className="ev-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'attr'} onClick={() => setTab('attr')}>{t('속성')}</button>
            <button type="button" role="tab" aria-selected={tab === 'check'} onClick={() => setTab('check')}>{t('점검')}{checks.length ? <em className="ev-n">{checks.length}</em> : null}</button>
            <button type="button" role="tab" aria-selected={tab === 'ai'} onClick={() => setTab('ai')}>AI</button>
            <button type="button" role="tab" aria-selected={tab === 'ver'} onClick={() => setTab('ver')}>{t('판')}</button>
          </nav>
          <div className="ev-scroll">
            {tab === 'attr' ? (
              <div className="ev-attr">
                {!rec.mark ? <p className="ev-hint">{t('심볼을 고르면 다듬기 시작')}</p> : null}
                <section>
                  <h3>{t('색')}<small>{t('역할 넷')}</small></h3>
                  <div className="ev-roles">
                    {ROLES.map((r) => (
                      <label key={r.id} className="ev-role">
                        <input type="color" aria-label={t(r.label)} disabled={locked} value={shown.colors[r.id]} onChange={(e) => edit({ colors: { ...rec.colors, [r.id]: e.target.value } })} />
                        <span>{t(r.label)}<code>{shown.colors[r.id]}</code></span>
                      </label>
                    ))}
                  </div>
                </section>
                <section>
                  <h3>{t('재질')}</h3>
                  <div className="ev-seg" role="group">
                    {FINISHES.map((f) => <button key={f.id} type="button" aria-pressed={shown.finish === f.id} disabled={locked} onClick={() => edit({ finish: f.id })}>{t(f.label)}</button>)}
                  </div>
                </section>
                <section>
                  <h3>{t('아이콘 바탕')}<small>{t('앱 아이콘 · 3D')}</small></h3>
                  <div className="ev-seg" role="group" aria-label={t('바탕색')}>
                    {BG_TONES.map((o) => <button key={o.id} type="button" aria-pressed={(shown.bg?.tone ?? 'dark') === o.id} disabled={locked} onClick={() => edit({ bg: { ...(shown.bg ?? DEFAULT_BG), tone: o.id } })}>{t(o.label)}</button>)}
                  </div>
                  <div className="ev-seg ev-bgkind" role="group" aria-label={t('바탕 종류')}>
                    {BG_KINDS.map((o) => <button key={o.id} type="button" aria-pressed={(shown.bg?.kind ?? 'solid') === o.id} disabled={locked} onClick={() => edit({ bg: { ...(shown.bg ?? DEFAULT_BG), kind: o.id } })}>{t(o.label)}</button>)}
                  </div>
                </section>
                <section>
                  <h3>{t('글꼴 짝')}<small>{t('제목 · 본문')}</small></h3>
                  <div className="ev-fonts">
                    {FONT_PAIRS.map((p) => (
                      <button key={p.head + p.body} type="button" aria-pressed={shown.type.head === p.head && shown.type.body === p.body} disabled={locked} onClick={() => edit({ type: p })}>
                        <span className="aa" style={{ fontFamily: `'${p.head}', 'Pretendard Variable', sans-serif` }}>Aa</span>
                        <span>{p.head} + {p.body}</span>
                      </button>
                    ))}
                  </div>
                </section>
                <section className="soon">
                  <h3>{t('획')}<small>{t('준비 중')}</small></h3>
                  <div className="ev-rows">
                    <div><span>{t('굵기')}</span><i /></div>
                    <div><span>{t('끝 모양')}</span><i /></div>
                    <div><span>{t('모서리')}</span><i /></div>
                  </div>
                </section>
                <section className="soon">
                  <h3>{t('각도 · 빛')}<small>{t('준비 중')}</small></h3>
                  <div className="ev-rows">
                    <div><span>{t('각도')}</span><i /></div>
                    <div><span>{t('빛')}</span><i /></div>
                  </div>
                </section>
              </div>
            ) : null}
            {tab === 'check' ? (
              <div className="ev-checks">
                <div className="ev-score"><b>{checks.length}</b><span>{t('남은 점검')}</span></div>
                {checks.length === 0
                  ? <p className="ev-okline"><i aria-hidden />{t('남은 점검 없음')}</p>
                  : <ul className="ev-checklist">{checks.map((c, i) => <li key={i}><i className="warn" aria-hidden />{c}</li>)}</ul>}
                <button type="button" className="ev-ghost wide" disabled title={t('준비 중')}>{t('안전한 것 고치기')}</button>
                <p className="ev-hint">{t('남은 점검이 있어도 킷 받기는 막지 않음')}</p>
              </div>
            ) : null}
            {tab === 'ai' ? (
              <div className="ev-checks">
                {!aiOk && rec.mark ? <p className="ev-hint">{t('AI 고치기와 변형은 획·면 심볼에서만')}</p> : null}
                <button type="button" className="ev-main wide" disabled={locked || !aiOk || reviewing} onClick={() => runReview(rec)}>{reviewing ? t('AI가 보는 중') : t('AI 고치기')}</button>
                <form className="ai2-ins" onSubmit={(e) => { e.preventDefault(); if (instruction.trim()) void runInstruct(rec, instruction) }}>
                  <label>{t('지시 한 줄')}
                    <input value={instruction} onChange={(e) => setInstruction(e.target.value)} disabled={locked || !aiOk || instructing} placeholder={t('예: 더 둥글게')} maxLength={120} />
                  </label>
                  <button type="submit" className="ev-ghost" disabled={locked || !aiOk || instructing || !instruction.trim()}>{instructing ? t('적용하는 중') : t('적용')}</button>
                </form>
                {instructing ? <Spinner label={t('지시를 따라 고치는 중')} /> : <p className="ev-hint">{t('적용하면 새 판으로 저장됨. 마음에 안 들면 판에서 되돌리기')}</p>}
                {reviewing ? <Spinner label={`${t('보여 주는 중')} ${(reviews?.length ?? 0) + 1} / 2`} /> : null}
                {(reviews ?? ver?.reviews ?? []).length === 0
                  ? <p className="ev-hint">{t('1024px 그림과 실제 32px 그림을 AI에게 보여 주고 고친 획을 받음. 최대 두 번')}</p>
                  : (
                    <ol className="ai2-log">
                      {(reviews ?? ver?.reviews ?? []).map((r, i) => (
                        <li key={i}>
                          <b>{r.round === 0 ? t('초안') : t('고침')}</b>
                          <i className="ai2-mini" dangerouslySetInnerHTML={{ __html: markSVG(srcOf(r.mark), { color: '#f4f1ec', size: 40 }) }} />
                          {r.found.length ? <ul>{r.found.map((f, k) => <li key={k}>{f}</li>)}</ul> : <p>{t('찾은 것 없음')}</p>}
                          <small>{r.fixed ? t('고친 획 적용') : t('고치지 않음')}</small>
                        </li>
                      ))}
                    </ol>
                  )}
                {aiMsg?.kind === 'error' ? <p className="ev-why"><b>{t('AI 오류')}</b>{aiMsg.text}</p> : null}
              </div>
            ) : null}
            {tab === 'ver' ? (
              <div className="ev-vers">
                <div className="ev-pair">
                  <button type="button" className="ev-main" disabled={locked || !rec.mark} onClick={async () => apply(await saveVersion(await getStore(), rec.id, 'me', t('내가 고침')))}>{t('판 저장')}</button>
                  <button type="button" className="ev-ghost" disabled={locked} onClick={async () => apply(await revert(await getStore(), rec))}>{t('되돌리기')}</button>
                </div>
                {versions.length === 0 ? <p className="ev-hint">{t('저장된 판 없음')}</p> : (
                  <ol className="ev-versions">
                    {versions.map((v) => (
                      <li key={v.id} className={v.id === rec.versionId ? 'now' : ''}>
                        <Link to={`/b/${id}?view=${view}&v=${v.id}`}>
                          <span className="by" data-by={v.by}>{v.by === 'ai' ? 'AI' : v.by === 'fix' ? t('자동 고침') : t('내가 고침')}</span>
                          <b>{t(v.note)}</b>
                          <small>{clock(v.at)}</small>
                        </Link>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            ) : null}
          </div>
        </aside>

        <footer className="ev-status" role="status">
          <span><i className="ok" aria-hidden />{t('이 기기에 저장됨')}</span>
          <span>{t('지금 판')} <b>{ver ? t(ver.note) : t('없음')}</b>{dirty ? ` (${t('고치는 중')})` : ''}</span>
          <span>{t('남은 점검')} <b>{checks.length}</b></span>
          <span data-ai-status={bridge.ok ? 'on' : 'off'}><i className={bridge.ok ? 'ok' : 'warn'} aria-hidden />{bridge.ok ? t('AI 연결됨') : <Link to="/settings">{t('AI 연결 없음')}</Link>}</span>
          <Lang />
        </footer>

        <nav className="ev-dock" aria-label={t('시트')}>
          <button type="button" aria-pressed={sheet === 'marks'} onClick={() => setSheet(sheet === 'marks' ? null : 'marks')}>{t('심볼')}{proposals.length ? <em className="ev-n">{proposals.length}</em> : null}</button>
          <button type="button" aria-pressed={sheet === 'refine'} onClick={() => setSheet(sheet === 'refine' ? null : 'refine')}>{t('다듬기')}{checks.length ? <em className="ev-n warn">{checks.length}</em> : null}</button>
        </nav>
        {sheet ? <button type="button" className="ev-scrim" aria-label={t('닫기')} onClick={() => setSheet(null)} /> : null}
      </div>

      {parked ? <ConnectSheet job={parked} status={bridge.status} rec={rec} onRefresh={bridge.refresh} onClose={() => setParked(null)} onManual={(list) => { setProposals(list); setParked(null) }} /> : null}
      {exportOpen ? <div className="ev-sheet-host"><ExportSheet rec={shown} checks={checks} /></div> : null}
    </div>
  )
}
