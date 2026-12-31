// ED 편집기: 왼쪽 심볼 제안, 가운데 보기 탭, 오른쪽 속성·점검·판, 아래 상태 줄. EX 시트는 /export 일 때 위에 열림
// 폰 폭(860px 이하)은 위에 그림, 아래에 고르는 칸(심볼·다듬기·내보내기)을 나란히 둠. 스타일은 editor.css
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FocusEvent, type FormEvent, type KeyboardEvent } from 'react'
import { DARK, onColor, type Brand as EngineBrand } from '../../engine/brand.ts'
import { faviconSmallSVG, iconFlatSVG, lockupSVG, markColors } from '../../engine/svg.ts'
import { DEFAULT_BG, aiMarkOf, isV2Mark, srcOf, strokesOf } from '../../engine/mark.ts'
import { markSVG } from '../../engine/mark-svg.ts'
import { Link, navigate, useSearch } from '../../router'
import { SERVICE } from '../brand-meta.ts'
import { brandChecks, failText } from '../checks.ts'
import { editBrand, followMark, instructFor, isDirty, pickProposal, proposeFor, rerollSlot, restoreVersion, revert, reviewFor, saveVersion, varyFor } from '../flow.ts'
import { ensureFonts, loadGlyphFonts, lockupOutline, nameMissing } from '../fonts.ts'
import { cleanText, drawable, NAME_MAX } from '../../engine/glyph.ts'
import { contrastRows } from '../../engine/guide.ts'
import { NoGlyphError } from '../../engine/outline.ts'
import { getLang, setLang, t, useLang } from '../i18n.ts'
import { BG_KINDS, BG_TONES, FINISHES, FONT_PAIRS, ROLES, followName, toEngine, type BrandRec, type Proposal, type Review, type Version } from '../model.ts'
import { renderIconURL, renderOgURL } from '../render.ts'
import { reviewShots } from '../shots.ts'
import { useBridge } from '../bridge.ts'
import { getAdapter, getStore } from '../session.ts'
import { takeJob, type Job } from '../resume.ts'
import { ConnectSheet } from './ConnectSheet.tsx'
import { CardView } from './CardView.tsx'
import { ExportSheet, type PartId } from './ExportSheet.tsx'
import { ManualAi, ManualPane } from './ManualAi.tsx'
import { GlyphTab, UploadTab } from './SymbolTabs.tsx'
import { Tabs, tabId, useAsync } from './parts.tsx'
import { useKeyboard, usePhone, useSafeArea } from './phone.ts'
import './editor.css'
import './ai-ui.css'

const VIEWS = [['mark', '심볼'], ['icon', '앱 아이콘 3D'], ['logo', '로고'], ['small', '작은 크기'], ['og', '공유 카드'], ['home', '홈 화면'], ['card', '명함']] as const
type View = (typeof VIEWS)[number][0]
const KIND_LABEL = { strokes: '획', shapes: '면', monogram: '모노그램', emblem: '엠블럼', wordmark: '워드마크', svg: '올린 SVG' } as const
const LINE_MAX = 80
const LIGHT_ART = '#f4f1ec'
const DIM_ART = '#6b625f'
const dataSvg = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
const two = (n: number) => String(n).padStart(2, '0')

function Spinner({ label }: { label: string }) {
  return <p className="ev-busy" role="status"><i aria-hidden />{label}</p>
}

/** 이름·설명 고치기 칸. 칸을 벗어나거나 Enter 를 누르면 저장. 치던 중에 칸이 사라져도(뒤로 가기, 화면 회전) 저장. 필수 칸(이름)은 비우면 원래 값으로 돌아감 */
function TextEdit({ value, onSave, area, required, disabled, label }: { value: string; onSave: (v: string) => void; area?: boolean; required?: boolean; disabled: boolean; label: string }) {
  const draft = useRef<string | null>(null) // 아직 저장하지 않은 글
  const clean = (v: string) => (required ? cleanText(v) : v).trim() // 필수 칸은 이름: 안 보이는 글자를 빼고 저장
  const leave = useRef(() => {})
  useEffect(() => {
    leave.current = () => {
      if (draft.current === null) return
      const v = clean(draft.current)
      draft.current = null
      if (v !== value && (v || !required)) onSave(v)
    }
  })
  useEffect(() => {
    // 새로고침·탭 닫기 때는 칸이 사라졌다는 신호가 오지 않으므로 화면이 가려질 때도 저장
    const hide = () => { if (document.visibilityState === 'hidden') leave.current() }
    document.addEventListener('visibilitychange', hide)
    return () => { document.removeEventListener('visibilitychange', hide); leave.current() }
  }, [])
  const props = {
    defaultValue: value,
    disabled,
    'aria-label': label,
    onInput: (e: FormEvent<HTMLInputElement | HTMLTextAreaElement>) => { draft.current = e.currentTarget.value },
    onBlur: (e: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      draft.current = null
      const v = clean(e.target.value)
      if (required && !v) { e.target.value = value; return }
      if (required) e.target.value = v
      if (v !== value) onSave(v)
    },
    onKeyDown: (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur() }
    },
  }
  return area
    ? <textarea key={value} rows={2} maxLength={LINE_MAX} placeholder={t('설명 없음')} {...props} />
    : <input key={value} className="sy-input" autoComplete="off" enterKeyHint="done" maxLength={required ? NAME_MAX : LINE_MAX} placeholder={required ? undefined : t('설명 없음')} {...props} />
}

function Card({ p, i, selected, locked, onPick, onAgain, busy }: { p: Proposal; i: number; selected: boolean; locked: boolean; onPick: () => void; onAgain?: () => void; busy?: boolean }) {
  const failed = p.errors.length > 0
  return (
    <li className={`ev-card card${failed ? ' failed' : ''}${selected ? ' selected' : ''}`} data-failed={failed || undefined}>
      <button type="button" className="ev-art" tabIndex={-1} aria-hidden disabled={failed || locked} onClick={onPick}
        dangerouslySetInnerHTML={{ __html: markSVG(srcOf(p.mark), { color: failed ? DIM_ART : LIGHT_ART, size: 72 }) }} />
      <span className="ev-no">{two(i + 1)}</span>
      {selected ? <span className="ev-now">{t('지금')}</span> : null}
      <p className="ev-reason">{t(p.reason)}</p>
      {failed
        ? <>
          <p className="ev-why"><b>{t('검사 탈락')}</b>{p.errors[0]}</p>
          {onAgain ? <button type="button" className="ev-ghost ai2-again" disabled={busy} onClick={onAgain}>{busy ? t('다시 받는 중') : t('이 칸만 다시')}</button> : null}
        </>
        : <button type="button" className="ev-pick" disabled={locked} onClick={onPick}>{selected ? t('고른 안') : t('고르기')}</button>}
    </li>
  )
}

/** 폰 카드: 칸 전체가 단추 하나. 탈락한 칸은 누르면 그 칸만 다시 받음(이유는 카드 묶음 아래에 한 줄로) */
function PhoneCard({ p, i, selected, locked, onPick, onAgain, busy }: { p: Proposal; i: number; selected: boolean; locked: boolean; onPick: () => void; onAgain?: () => void; busy?: boolean }) {
  const failed = p.errors.length > 0
  return (
    <li className={`ev-card card${failed ? ' failed' : ''}${selected ? ' selected' : ''}`} data-failed={failed || undefined}>
      <button type="button" className="ev-hit" aria-pressed={failed ? undefined : selected} disabled={failed ? !onAgain || busy : locked} onClick={failed ? onAgain : onPick}>
        <span className="ev-art" aria-hidden dangerouslySetInnerHTML={{ __html: markSVG(srcOf(p.mark), { color: failed ? DIM_ART : LIGHT_ART, size: 72 }) }} />
        <span className="ev-sr">{i + 1}</span>
        {failed
          ? <span className="ev-reason"><b>{t('검사 탈락')}</b>{onAgain ? <span>{busy ? t('다시 받는 중') : t('이 칸만 다시')}</span> : null}</span>
          : <span className="ev-reason">{t(p.reason)}</span>}
        {selected ? <span className="ev-now">{t('지금')}</span> : null}
      </button>
    </li>
  )
}
function PhoneFails({ list }: { list: Proposal[] }) {
  return <>{list.map((p, i) => (p.errors.length ? <p key={p.id} className="ev-why ev-fail"><b>{two(i + 1)} {t('검사 탈락')}</b>{t(p.errors[0])}</p> : null))}</>
}

function Scene({ b, view, dark }: { b: EngineBrand; view: View; dark: boolean }) {
  const key = JSON.stringify(b)
  const icon = useAsync(() => (view === 'icon' ? renderIconURL(b) : Promise.resolve('')), [key, view])
  const og = useAsync(() => (view === 'og' ? renderOgURL(b) : Promise.resolve('')), [key, view])
  const [tries, setTries] = useState(0)
  const outline = useAsync(() => (view === 'logo' ? lockupOutline(b.name).catch((e) => ({ fail: failText(e, '로고 글꼴 불러오기 실패'), retry: !(e instanceof NoGlyphError) })) : Promise.resolve(null)), [b.name, view, tries])
  const theme = dark ? 'dark' : 'light'
  if (view === 'mark') return <div className="ev-mark" dangerouslySetInnerHTML={{ __html: markSVG(b.mark, { ...markColors(b, dark), size: 320 }) }} />
  if (view === 'icon') return icon.value ? <img className="shot" alt="" src={icon.value} width={420} height={420} /> : <Spinner label={t('3D 그리는 중')} />
  if (view === 'og') return og.value ? <img className="shot" alt="" src={og.value} width={720} height={378} /> : <Spinner label={t('3D 그리는 중')} />
  if (view === 'logo') {
    const ol = outline.value
    if (!ol) return <Spinner label={t('만드는 중')} />
    if ('fail' in ol) {
      return (
        <div className="ev-logos">
          <p className="ev-empty" role="alert">{ol.fail}</p>
          {ol.retry ? <button type="button" className="ev-ghost" style={{ color: 'inherit' }} onClick={() => setTries((n) => n + 1)}>{t('다시 시도')}</button> : null}
        </div>
      )
    }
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
  // 홈의 「글자로 시작」「프롬프트 복사로 시작」에서 온 값(?start=). 처음 한 번만 읽음
  const [start] = useState(() => search.get('start'))
  const [src, setSrc] = useState<'ai' | 'glyph' | 'upload' | 'manual'>(start === 'glyph' ? 'glyph' : start === 'prompt' ? 'manual' : 'ai')
  const [aiMsg, setAiMsg] = useState<{ kind: 'need' | 'error'; text: string } | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [reviews, setReviews] = useState<Review[] | null>(null)
  const bridge = useBridge()
  const [parked, setParked] = useState<Job | null>(null) // F12: 연결이 없어 맡겨 둔 일
  const [againId, setAgainId] = useState<string | null>(null)
  const [instruction, setInstruction] = useState('')
  const [instructing, setInstructing] = useState(false)
  const [darkOn, setDark] = useState(false)
  const [paste, setPaste] = useState('') // 「AI 없이 쓰기」에 붙여 넣은 글
  const [parts, setParts] = useState<Set<PartId> | null>(null) // 내보내기에서 고른 킷 조각
  const [loadFail, setLoadFail] = useState(false)
  const [rewound, setRewound] = useState(0) // 되돌릴 때마다 올려 「글자」 탭이 심볼을 다시 읽게 함
  const [sheet, setSheet] = useState<'marks' | 'refine'>('marks') // 폰 폭에서 아래 칸에 보이는 쪽
  const phone = usePhone()
  const dark = darkOn && !phone // 폰에는 바탕 단추가 없어 밝은 바탕으로만 보임
  const kb = useKeyboard(phone)
  useSafeArea(phone)
  const started = useRef('')

  useEffect(() => { void ensureFonts().catch(() => undefined) }, [])
  const missing = useAsync(() => nameMissing(rec?.name ?? ''), [rec?.name]) // 글꼴을 못 읽으면 점검에서만 빠짐

  const follow = useRef<string | null>(null) // 이름은 바뀌었는데 워드마크 글자가 아직 못 따라왔을 때, 글자가 쓰인 옛 이름
  const refresh = useCallback(async (r: BrandRec) => {
    const s = await getStore()
    setVersions(await s.listVersions(r.id))
    setDirty(await isDirty(s, r))
  }, [])
  const apply = useCallback(async (r: BrandRec) => { setRec(r); await refresh(r) }, [refresh])
  // 폰에서는 알림이 심볼 칸 맨 위에 있어, 아래쪽 단추를 누른 뒤에도 보이게 함
  useEffect(() => { if (phone && aiMsg?.kind === 'error') document.querySelector('.ai2-note')?.scrollIntoView({ block: 'nearest' }) }, [phone, aiMsg])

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
    setAiMsg(null); setReviewing(true); setReviews([]); setTab('ai'); setSheet('refine')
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
    follow.current = null; setLoadFail(false)
    ;(async () => {
      const s = await getStore()
      const r = await s.getBrand(id)
      if (!r) { setRec(null); return }
      setRec(r); await refresh(r)
      const all = await s.listProposals(id)
      const last = (k: Proposal['kind']) => { const x = all.filter((p) => (p.kind ?? 'propose') === k); const b = Math.max(0, ...x.map((p) => p.batch)); return x.filter((p) => p.batch === b) }
      setProposals(last('propose')); setVariants(last('vary'))
      // 「AI 없이」 시작한 브랜드는 자동 제안을 걸지 않음. 연결이 없으면 다시 열 때 연결 시트를 저절로 띄우지 않음
      if (!r.mark && all.length === 0 && !start && started.current !== id && await getAdapter()) { started.current = id; void propose(r) }
    })().catch(() => setLoadFail(true)) // 심볼 글꼴을 못 받은 때 등
  }, [id, start, refresh, propose])

  if (loadFail && !rec) {
    return (
      <div className="ev-root"><div className="ev ev-missing">
        <p className="ev-empty" role="alert">{t('브랜드 불러오기 실패. 저장된 내용은 그대로')}</p>
        <button type="button" className="ev-export" onClick={() => location.reload()}>{t('다시 불러오기')}</button>
      </div></div>
    )
  }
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
  const checks = brandChecks(shown, missing.value ?? [])
  const locked = !!preview
  const at = (v: View, out = false) => `/b/${id}${out ? '/export' : ''}?view=${v}${vParam ? `&v=${vParam}` : ''}`
  // 폰에서는 내보내기가 아래 칸이라 연 채로 위의 그림만 바꿈. 명함은 화면을 다 써서 닫힘
  const go = (v: View) => navigate(at(v, phone && exportOpen && v !== 'card'), true)
  const openSheet = (x: 'marks' | 'refine') => { setSheet(x); if (exportOpen || view === 'card') navigate(at(view === 'card' ? 'mark' : view), true) }
  const edit = async (patch: Parameters<typeof editBrand>[2]) => { const s = await getStore(); await apply(await editBrand(s, rec, patch)) }
  // 다음 동작(다시 제안 등)이 새 값을 바로 쓰도록 화면 값을 먼저 바꾸고 저장
  const saveText = async (patch: { name?: string; line?: string }) => {
    setRec((r) => (r ? { ...r, ...patch } : r))
    const saved = edit(patch)
    if (patch.name === undefined) return saved
    // 옛 이름 그대로인 워드마크 글자는 새 이름으로 함께 바꿈. 그릴 수 없으면 그대로 두고 점검에 남음.
    // 글꼴을 읽느라 늦으므로 이름을 먼저 저장하고 심볼만 뒤따라 바꿈. 그 사이 이름을 또 바꾸면 심볼이 쓰인 이름에서 이어 감
    const from = rec.mark
    const written = follow.current ?? rec.name
    const mark = followName(from, written, patch.name)
    if (mark?.kind !== 'wordmark' || mark === from) return saved
    follow.current = written
    try {
      await saved
      await loadGlyphFonts(mark)
      const next = drawable(mark) ? await followMark(await getStore(), id, patch.name, from, mark) : null
      if (next) { follow.current = null; await apply(next); setRewound((n) => n + 1) }
    } catch { /* 글꼴을 못 읽으면 심볼은 그대로 */ }
  }
  const undo = async () => { follow.current = null; await apply(await revert(await getStore(), rec)); setRewound((n) => n + 1) }
  const goBack = async (v: Version) => { follow.current = null; await apply(await restoreVersion(await getStore(), rec, v)); setRewound((n) => n + 1); navigate(`/b/${id}?view=${view}`, true) }
  const setMark = async (m: NonNullable<BrandRec['mark']>) => { follow.current = null; const s = await getStore(); await apply(await editBrand(s, rec, { mark: m })) }
  const aiOk = !!aiMarkOf(rec.mark) // 글자·올린 SVG 심볼에는 AI 고치기·지시를 쓰지 않음
  const pick = async (p: Proposal) => { const s = await getStore(); await apply(await pickProposal(s, rec, p)); setVariants([]) }
  const sameMark = (p: Proposal) => (isV2Mark(p.mark) ? shown.mark?.kind === 'shapes' && shown.mark.id === p.mark.id : !!strokesOf(shown.mark) && JSON.stringify(strokesOf(shown.mark)!.strokes) === JSON.stringify(p.mark.strokes))
  const ver = versions.find((v) => v.id === rec.versionId)
  const failedCount = proposals.filter((p) => p.errors.length).length
  const proposing = slots !== null
  const boardBg = dark ? DARK : shown.colors.paper
  const tone = onColor(boardBg)
  const dotted = view === 'mark'
  // 「AI 없이 쓰기」는 폰에서만 탭. PC 폭에서는 AI 제안 탭 아래 접는 칸
  const path = src === 'manual' && !phone ? 'ai' : src
  const shownSheet = view === 'card' ? null : exportOpen ? 'export' : sheet // 폰: 지금 보이는 아래 칸
  // 폰: 점검과 내보내기에서는 두 바탕을 나란히 보임. 읽기 어려운 바탕은 대비 값도 함께
  const duo = phone && !!eb && view === 'mark' && (exportOpen || (sheet === 'refine' && tab === 'check'))
  const low = (pair: string) => { const c = eb && contrastRows(eb).find((x) => x.pair === pair); return c && c.level === '쓰지 않음' ? c.ratio : null }
  const clock = (at: number) => new Date(at).toLocaleTimeString(getLang() === 'en' ? 'en-US' : 'ko-KR', { hour: '2-digit', minute: '2-digit' })

  const CardOf = phone ? PhoneCard : Card
  const lineEdit = (area: boolean) => <TextEdit key={area ? 'area' : 'line'} area={area} label={t('한 줄 설명')} value={rec.line} disabled={locked} onSave={(line) => void saveText({ line })} />
  const note = aiMsg ? (
    <p className="ev-why ai2-note">
      {aiMsg.kind === 'need'
        ? <><b>{t('AI 연결 필요')}</b><Link to="/settings">{t('설정에서 연결 방법 보기')}</Link></>
        : <><b>{t('AI 오류')}</b>{t(aiMsg.text)}</>}
    </p>
  ) : null
  // 폰: 붙여 넣은 안은 AI 제안 탭의 카드로 보이므로 그 탭으로 옮김
  const showPasted = (list: Proposal[]) => { setProposals(list); setSrc('ai'); document.getElementById(tabId('ev-src', 'ai'))?.focus({ preventScroll: true }) }

  const textPart = (
    <section className="ev-texts">
      <h3>{t('이름과 설명')}</h3>
      <label>{t('이름')}<TextEdit required label={t('이름')} value={rec.name} disabled={locked} onSave={(name) => void saveText({ name })} /></label>
      <label>{t('한 줄 설명')}{lineEdit(true)}</label>
    </section>
  )
  const lookPart = (
    <>
      <section>
        <h3>{t('색')}<small>{t('역할 넷')}</small></h3>
        <div className="ev-roles">
          {ROLES.map((r) => (
            <label key={r.id} className="ev-role">
              <input type="color" aria-label={t(r.label)} disabled={locked} value={shown.colors[r.id]} onChange={(e) => edit({ colors: { [r.id]: e.target.value } })} />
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
    </>
  )

  return (
    <div className="ev-root" style={{ '--accent': SERVICE.accent } as CSSProperties}>
      <div className="ev" data-full={view === 'card' || undefined} data-old={preview ? true : undefined} data-kb={kb ? (kb.h < 330 ? 'tight' : 'open') : undefined}
        style={kb ? { '--kb-h': `${kb.h}px`, '--kb-top': `${kb.top}px` } as CSSProperties : undefined}>
        <header className="ev-top">
          <Link to="/" className="ev-brand" aria-label={t('홈')}><Logo /><span>{SERVICE.name}</span></Link>
          <ol className="ev-steps">
            <li className="done"><i>1</i>{t('설명')}</li>
            <li className={rec.mark ? 'on' : ''}><i>2</i>{t('다듬기')}</li>
            <li className={exportOpen ? 'on' : ''}><i>3</i>{t('내보내기')}</li>
          </ol>
          <b className="ev-chip"><i className={checks.length ? 'warn' : 'ok'} aria-hidden /><span>{rec.name}</span><small>{`${phone ? '' : '/ '}${ver ? t(phone && dirty ? '고치는 중' : ver.note) : t('판 없음')}`}</small></b>
          <span className="ev-count" data-checks={checks.length}>{t('남은 점검')} <b>{checks.length}</b></span>
          {rec.mark
            ? <Link to={`/b/${id}/export`} className="ev-export">{t('내보내기')}</Link>
            : <span className="ev-export is-off" aria-disabled>{t('내보내기')}</span>}
        </header>

        <aside className="ev-panel ap-ed-left" data-open={shownSheet === 'marks' || undefined} aria-label={t('심볼 제안')}>
          <div className="ev-ph">
            <h2>{t('심볼')}<small>{proposing ? `${slots} / 6` : proposals.length || ''}</small></h2>
            <span className="ev-tag">{t('이 기기')}</span>
          </div>
          <Tabs base="ev-src" label={t('심볼 고르는 길')} value={path} onPick={setSrc} items={[
            { id: 'ai', label: t('AI 제안'), panel: 'ev-src-panel' },
            { id: 'glyph', label: t('글자'), panel: 'ev-src-panel' },
            { id: 'upload', label: t('올리기'), panel: 'ev-src-panel' },
            ...(phone ? [{ id: 'manual' as const, label: t('AI 없이 쓰기'), panel: 'ev-manual-panel' }] : []),
          ]} />
          <div className="ev-scroll" role="tabpanel" id="ev-src-panel" aria-labelledby={tabId('ev-src', path)} hidden={path === 'manual'}>
            {phone && path === 'ai' ? note : null}
            {path === 'glyph' ? <GlyphTab key={`${rewound}:${vParam ?? ''}`} mark={shown.mark} name={rec.name} locked={locked} onSet={setMark} /> : null}
            {path === 'upload' ? <UploadTab key={`${rewound}:${vParam ?? ''}`} mark={shown.mark} locked={locked} onSet={setMark} /> : null}
            {path !== 'ai' ? null : proposing ? (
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
                <p className="ev-state"><b>{failedCount ? `${t('6안 중 검사 탈락')} ${failedCount}` : t('6안 도착')}</b>{phone ? <span className="ev-tag">{t('이 기기')}</span> : null}</p>
                <ul className="ev-cards">{proposals.map((p, i) => <CardOf key={p.id} p={p} i={i} locked={locked} selected={sameMark(p)} onPick={() => pick(p)} onAgain={locked ? undefined : () => runAgain(rec, p.id)} busy={againId !== null} />)}</ul>
                {phone ? <PhoneFails list={proposals} /> : null}
              </>
            )}

            {path === 'ai' && aiOk ? (
              <section className="ev-vary">
                <div className="ev-ph sub">
                  <h3>{t('변형 4안')}</h3>
                  <button type="button" className="ev-ghost" disabled={varying || locked} onClick={() => runVary(rec)}>{t('변형 만들기')}</button>
                </div>
                {varying ? <Spinner label={t('만드는 중')} /> : variants.length === 0
                  ? <p className="ev-hint">{t('굵기, 끝, 기울기, 닫힘 네 가지로 변형')}</p>
                  : <ul className="ev-cards">{variants.map((p, i) => <CardOf key={p.id} p={p} i={i} locked={locked} selected={sameMark(p)} onPick={() => pick(p)} />)}</ul>}
              </section>
            ) : null}
          </div>
          {phone ? null : note}
          {phone
            ? <ManualPane id="ev-manual-panel" labelledby={tabId('ev-src', 'manual')} hidden={path !== 'manual'} rec={rec} disabled={locked || proposing} onDone={showPasted} draft={[paste, setPaste]} />
            : path === 'ai' ? <ManualAi rec={rec} disabled={locked || proposing} onDone={(list) => { setProposals(list) }} defaultOpen={start === 'prompt' || src === 'manual'} draft={[paste, setPaste]} /> : null}
          <div className="ev-again" hidden={path !== 'ai'}>
            {phone
              ? <label className="ev-oneline"><span>{getLang() === 'en' ? t('한 줄') : t('한 줄 설명')}</span>{lineEdit(false)}</label>
              : <label>{t('한 줄 설명')}{lineEdit(true)}</label>}
            <button type="button" className="ev-main" disabled={proposing || locked} onClick={() => propose(rec)}>{t('다시 제안')}</button>
          </div>
        </aside>

        <main className="ev-mid">
          <div className="ev-views">
            <Tabs base="ev-view" label={t('보기')} value={view} onPick={go} items={VIEWS.map(([v, label]) => ({ id: v, label: t(label), panel: 'ev-view-panel' }))} />
            <div className="ev-seg ev-theme" role="group" aria-label={t('바탕')}>
              <button type="button" aria-pressed={!dark} onClick={() => setDark(false)}>{t('밝은 바탕')}</button>
              <button type="button" aria-pressed={dark} onClick={() => setDark(true)}>{t('어두운 바탕')}</button>
            </div>
          </div>
          {preview ? (
            <p className="ev-banner">
              <span>{t('지난 판 미리보기')} · {t(preview.note)}</span>
              <button type="button" className="ev-main sm" onClick={() => goBack(preview)}>{t('이 판으로 돌아가기')}</button>
              <Link to={`/b/${id}?view=${view}`} className="ev-ghost">{t('닫기')}</Link>
            </p>
          ) : null}
          <div className={`ev-stage${view === 'card' ? ' cd-stage' : ''}${duo ? ' duo' : ''}`} role="tabpanel" id="ev-view-panel" aria-labelledby={tabId('ev-view', view)}>
            {view === 'card' ? <CardView id={rec.id} eb={eb} /> : <>
            <p className="ev-cap"><i className={checks.length ? 'warn' : 'ok'} aria-hidden /><b>{rec.name}</b><span>/ {ver ? t(ver.note) : t('판 없음')}</span><code>{view === 'og' ? '1200 × 630' : '1024 × 1024'}</code></p>
            {duo && eb ? [false, true].map((dk) => {
              const bg = dk ? DARK : shown.colors.paper, ratio = low(dk ? '주색 / 어두운 바탕' : '주색 / 밝은 바탕')
              return (
                <figure key={String(dk)} className="ev-duo">
                  <div className={`ev-board grid${dk ? ' dk' : ''}`} data-view="mark" style={{ background: bg, color: onColor(bg) }}><Scene b={eb} view="mark" dark={dk} /></div>
                  <figcaption className={ratio ? 'low' : undefined}>{dk ? t('어두운 바탕') : t('밝은 바탕')}{ratio ? ` ${ratio} : 1` : ''}</figcaption>
                </figure>
              )
            }) : (
              <div className={`ev-board${dotted ? ' grid' : ''}${view === 'og' ? ' wide' : ''}${dark ? ' dk' : ''}${eb ? '' : ' none'}`} data-view={view} style={eb ? { background: boardBg, color: tone } : undefined}>
                {eb
                  ? <Scene b={eb} view={view} dark={dark} />
                  : proposing ? <Spinner label={t('제안 중')} /> : <p className="ev-empty">{t('심볼을 고르면 여기에 보임')}</p>}
              </div>
            )}
            {eb && view === 'mark' ? <p className="ev-spec"><code>56 {t('격자')} · {eb.mark.kind === 'strokes' ? `${t('획')} ${eb.mark.strokes.length}` : eb.mark.kind === 'shapes' ? `${t('면')} ${(eb.mark.fills ?? []).length}` : t(KIND_LABEL[eb.mark.kind])}</code></p> : null}
            </>}
          </div>
          <div className="ev-tools" role="toolbar" aria-label={t('도구')}>
            <button type="button" disabled={locked || !dirty} onClick={undo}>{t('저장 판으로')}</button>
            <button type="button" disabled={locked || !aiOk || reviewing} onClick={() => runReview(rec)}>{reviewing ? t('AI가 보는 중') : t('AI 고치기')}</button>
          </div>
        </main>

        <aside className="ev-panel" data-open={shownSheet === 'refine' || undefined} aria-label={t('다듬기')}>
          <div className="ev-ph"><h2>{t('다듬기')}</h2></div>
          <Tabs base="ev-ref" label={t('다듬기')} value={tab} onPick={setTab} items={[
            { id: 'attr', label: t('속성'), panel: 'ev-ref-panel' },
            { id: 'check', label: <>{t('점검')}{checks.length ? <em className="ev-n">{checks.length}</em> : null}</>, panel: 'ev-ref-panel' },
            { id: 'ai', label: 'AI', panel: 'ev-ref-panel' },
            { id: 'ver', label: t('판'), panel: 'ev-ref-panel' },
          ]} />
          <div className="ev-scroll" role="tabpanel" id="ev-ref-panel" aria-labelledby={tabId('ev-ref', tab)}>
            {tab === 'attr' ? (
              <div className="ev-attr">
                {!rec.mark ? <p className="ev-hint">{t('심볼을 고르면 다듬기 시작')}</p> : null}
                {phone ? <>{lookPart}{textPart}</> : <>{textPart}{lookPart}</>}
              </div>
            ) : null}
            {tab === 'check' ? (
              <div className="ev-checks">
                <div className="ev-score"><b>{checks.length}</b><span>{t('남은 점검')}</span></div>
                {checks.length === 0
                  ? <p className="ev-okline"><i aria-hidden />{t('남은 점검 없음')}</p>
                  : <ul className="ev-checklist">{checks.map((c, i) => <li key={i}><i className="warn" aria-hidden />{c}</li>)}</ul>}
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
                {aiMsg?.kind === 'error' ? <p className="ev-why"><b>{t('AI 오류')}</b>{t(aiMsg.text)}</p> : null}
              </div>
            ) : null}
            {tab === 'ver' ? (
              <div className="ev-vers">
                <div className="ev-pair">
                  <button type="button" className="ev-main" disabled={locked || !rec.mark} onClick={async () => apply(await saveVersion(await getStore(), rec.id, 'me', t('내가 고침')))}>{t('판 저장')}</button>
                  <button type="button" className="ev-ghost" disabled={locked} onClick={undo}>{t('되돌리기')}</button>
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

        {phone && exportOpen && view !== 'card' ? <div className="ev-sheet-host"><ExportSheet inline rec={shown} checks={checks} chosen={parts} onChoose={setParts}
          onChecks={() => { setTab('check'); openSheet('refine'); requestAnimationFrame(() => document.getElementById(tabId('ev-ref', 'check'))?.focus()) }} /></div> : null}
        <nav className="ev-dock" aria-label={t('아래 메뉴')}>
          <button type="button" aria-pressed={shownSheet === 'marks'} onClick={() => openSheet('marks')}>{t('심볼')}</button>
          <button type="button" aria-pressed={shownSheet === 'refine'} onClick={() => openSheet('refine')}>{t('다듬기')}{checks.length ? <em className="ev-n warn">{checks.length}</em> : null}</button>
          <button type="button" aria-pressed={shownSheet === 'export'} disabled={!rec.mark} onClick={() => { if (shownSheet !== 'export') navigate(`/b/${id}/export?view=${view === 'card' ? 'mark' : view}`) }}>{t('내보내기')}</button>
        </nav>
      </div>

      {parked ? <ConnectSheet job={parked} status={bridge.status} rec={rec} onRefresh={bridge.refresh} onClose={() => setParked(null)} onManual={(list) => { setProposals(list); setParked(null) }} /> : null}
      {exportOpen && !phone ? <div className="ev-sheet-host"><ExportSheet rec={shown} checks={checks} chosen={parts} onChoose={setParts} /></div> : null}
    </div>
  )
}
