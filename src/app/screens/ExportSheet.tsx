// EX 내보내기 시트: 킷 조각 고르기, 남은 점검 경고(막지 않음), zip 받기, 가이드 열기
// PC 는 화면 위에 뜨는 창, 폰(inline)은 편집기 아래 칸에 그대로 들어감. 위의 그림과 아래 메뉴를 함께 씀
import { useEffect, useMemo, useRef, useState } from 'react'
import { onColor } from '../../engine/brand.ts'
import { hasCardInfo, type CardOpts } from '../../engine/card.ts'
import { kitFolder, kitPaths } from '../../engine/files.ts'
import { symbolColor, symbolMono } from '../../engine/svg.ts'
import { zipKit, type Files } from '../../engine/zip.ts'
import { Link, navigate } from '../../router'
import { t } from '../i18n.ts'
import { getKit, KIT_PDF } from '../kit-build.ts'
import { getStore } from '../session.ts'
import { failText } from '../checks.ts'
import { toEngine, type BrandRec } from '../model.ts'
import './export.css'

export type PartId = 'symbol' | 'logo' | 'app-icon' | 'web' | 'color' | 'type' | 'guide' | 'card' | 'brand'
// 각 조각이 킷 안에서 맡는 경로(앞부분 일치). 브라우저에서는 PDF 가 빠짐
const PARTS: { id: PartId; label: string; sub: string; match: (p: string) => boolean; dir: string }[] = [
  { id: 'symbol', label: '심볼', sub: 'SVG · PNG', dir: 'symbol/', match: (p) => p.startsWith('symbol/') },
  { id: 'logo', label: '로고', sub: '가로 · 세로, 밝은 바탕 · 어두운 바탕', dir: 'logo/', match: (p) => p.startsWith('logo/') },
  { id: 'app-icon', label: '앱 아이콘', sub: '3D 크기별 · iOS · Android', dir: 'app-icon/', match: (p) => p.startsWith('app-icon/') },
  { id: 'web', label: '웹', sub: '파비콘 · 공유 카드 · 헤더 심볼', dir: 'web/', match: (p) => p.startsWith('web/') },
  { id: 'color', label: '색', sub: '팔레트 이미지 · CSS 변수', dir: 'color/', match: (p) => p.startsWith('color/') },
  { id: 'type', label: '글꼴', sub: '글꼴 이름 · 라이선스 안내', dir: 'type/', match: (p) => p.startsWith('type/') },
  { id: 'guide', label: '가이드', sub: '웹 가이드, PDF는 화면에서 인쇄', dir: 'guide/', match: (p) => p.startsWith('guide/') },
  { id: 'card', label: '명함', sub: '앞 · 뒷면 PNG, 인쇄용 PDF(재단 여백 3mm)', dir: 'card/', match: (p) => p.startsWith('card/') },
  { id: 'brand', label: 'brand.json', sub: '색 · 글꼴 · 획 값, README', dir: 'brand.json', match: (p) => p === 'brand.json' || p === 'README.txt' },
]
const ALL = new Set<PartId>(PARTS.map((p) => p.id))
const PATHS = kitPaths(true).filter((p) => p !== KIT_PDF)
const COUNT: Record<PartId, number> = Object.fromEntries(PARTS.map((p) => [p.id, PATHS.filter(p.match).length])) as Record<PartId, number>

const mb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

type State = 'idle' | 'building' | 'done' | 'error'

/** chosen: 고른 조각. null 은 전부. 시트를 닫거나 폰과 PC 배치가 바뀌어도 남도록 편집기가 들고 있음 */
export function ExportSheet({ rec, checks, inline, onChecks, chosen, onChoose }: { rec: BrandRec; checks: string[]; inline?: boolean; onChecks?: () => void; chosen: Set<PartId> | null; onChoose: (s: Set<PartId> | null) => void }) {
  const [state, setState] = useState<State>('idle')
  const [info, setInfo] = useState('')
  const picked = chosen ?? ALL
  const [result, setResult] = useState<{ url: string; name: string; count: number; size: number } | null>(null)
  const [card, setCard] = useState<CardOpts | null>(null) // 명함 정보가 있을 때만 card/ 가 들어감
  const eb = toEngine(rec)
  const closeRef = useRef<HTMLAnchorElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (inline) return
    closeRef.current?.focus()
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') navigate(`/b/${rec.id}`) }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [rec.id, inline])
  useEffect(() => { let live = true; getStore().then((st) => st.getCard(rec.id)).then((c) => { if (live) setCard(c && hasCardInfo(c.info) ? c : null) }); return () => { live = false } }, [rec.id])
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url) }, [result])

  const parts = PARTS.filter((p) => p.id !== 'card' || card)
  const nPicked = parts.filter((p) => picked.has(p.id)).length
  const files = parts.filter((p) => picked.has(p.id)).reduce((n, p) => n + COUNT[p.id], 0)
  const mark = useMemo(() => (eb ? symbolMono(eb, onColor(eb.colors.primary)) : ''), [eb])
  const markColor = useMemo(() => (eb ? symbolColor(eb) : ''), [eb])
  const root = eb ? `${eb.slug}-brand-kit` : 'brand-kit'
  const folder = eb ? kitFolder(eb) : 'brand-kit'
  const busy = state === 'building'

  const toggle = (id: PartId) => { const n = new Set(picked); if (n.has(id)) n.delete(id); else n.add(id); onChoose(n) }
  const allOn = parts.every((p) => picked.has(p.id))

  const save = (url: string, name: string) => {
    const a = document.createElement('a')
    a.href = url; a.download = name; document.body.append(a); a.click(); a.remove()
  }

  const download = async () => {
    if (!eb || !nPicked) return
    setState('building')
    try {
      const kit = await getKit(eb, card ?? undefined)
      const keep: Files = {}
      for (const [p, v] of Object.entries(kit.files)) if (parts.some((x) => picked.has(x.id) && x.match(p))) keep[p] = v
      const zip = allOn ? kit.zip : zipKit(kitFolder(eb), keep)
      const url = URL.createObjectURL(new Blob([zip.slice().buffer as ArrayBuffer], { type: 'application/zip' }))
      const name = `${kit.root}.zip`
      save(url, name)
      setResult({ url, name, count: Object.keys(keep).length, size: zip.length })
      setInfo(kit.missing.filter((p) => p !== KIT_PDF).length ? `${t('빠진 파일')} ${kit.missing.filter((p) => p !== KIT_PDF).join(', ')}` : '')
      setState('done')
    } catch (e) {
      setInfo(failText(e)); setState('error')
    }
  }

  const accent = eb?.colors.primary ?? '#e4489b'

  const cardHint = card ? null : <p className="xs-card-hint">{t('명함 정보를 넣으면 킷에 card 폴더가 들어감')} <Link to={`/b/${rec.id}?view=card`}>{t('명함 보기')}</Link></p>
  const pdfNote = <p className="xs-note xs-note-m"><span aria-hidden="true">i</span>{t('PDF는 이 브라우저에서 만들 수 없음. 가이드 화면에서 인쇄 · PDF로 저장')}</p>

  const sheet = (
      <section className={`ap-sheet xs-sheet${inline ? ' xs-in' : ''}`} role={inline ? 'region' : 'dialog'} aria-modal={inline ? undefined : true} aria-label={t('내보내기')} data-state={state} aria-busy={busy}>
        {inline ? <header className="xs-head"><h2 ref={titleRef} tabIndex={-1}>{t('킷 받기')}</h2>{eb ? <code>{root}.zip</code> : null}</header> : <>
        <header className="xs-head">
          <div>
            <p className="xs-eyebrow">{t('내보내기')}</p>
            <h2>{t('킷 받기')}</h2>
          </div>
          <Link to={`/b/${rec.id}`} className="xs-x" aria-label={t('닫기')}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3.5 3.5l9 9m0-9l-9 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          </Link>
        </header>
        <a ref={closeRef} tabIndex={-1} className="xs-focus" aria-hidden="true" />
        </>}

        {!eb ? <p className="xs-empty">{t('심볼을 먼저 고르기')}</p> : state === 'done' && result ? (
          <div className="xs-done" data-done>
            <div className="xs-done-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </div>
            <h3>{t('받기 완료')}</h3>
            <p className="xs-file">{result.name}</p>
            <p className="xs-meta">{result.count}{t('개 파일')} · {mb(result.size)}</p>
            {info ? <p className="xs-meta">{info}</p> : null}
            <ul className="xs-chips">{parts.filter((p) => picked.has(p.id)).map((p) => <li key={p.id}>{t(p.label)}</li>)}</ul>
            {picked.has('guide') ? (
              <p className="xs-pdf"><b>PDF</b>{t('가이드 화면에서 인쇄 · PDF로 저장')}</p>
            ) : null}
          </div>
        ) : (
          <div className="xs-body">
            <div className="xs-main">
              {inline ? null : <div className="xs-brand">
                <span className="xs-brand-mark" style={{ background: accent }} dangerouslySetInnerHTML={{ __html: mark }} />
                <div>
                  <b>{rec.name}</b>
                  <span>{rec.line || t('이 판 기준으로 킷 만들기')}</span>
                </div>
                <code>{root}.zip</code>
              </div>}

              {checks.length ? (
                <details className="ap-warn xs-warn" data-checks={checks.length}>
                  <summary>
                    <i aria-hidden="true" />
                    <span><b>{t('남은 점검')} {checks.length}</b><em>{inline ? `${checks[0]}. ${t('받기는 막지 않음')}` : t('받기는 막지 않음')}</em></span>
                    <u>{t('목록 보기')}</u>
                  </summary>
                  <ul>{checks.map((c, i) => <li key={i}>{c}</li>)}</ul>
                  {inline
                    ? <button type="button" className="xs-warn-link" onClick={onChecks}>{t('편집기에서 점검 보기')}</button>
                    : <Link to={`/b/${rec.id}`} className="xs-warn-link">{t('편집기에서 점검 보기')}</Link>}
                </details>
              ) : null}

              <div className="xs-list-head">
                <span>{t('킷 조각')}</span>
                <button type="button" className="xs-text" onClick={() => onChoose(allOn ? new Set() : null)} disabled={busy}>{allOn ? t('모두 해제') : t('모두 선택')}</button>
              </div>
              {inline ? null : cardHint}
              <ul className="xs-parts">
                {parts.map((p) => (
                  <li key={p.id}>
                    <label className={picked.has(p.id) ? 'on' : ''}>
                      <input type="checkbox" checked={picked.has(p.id)} onChange={() => toggle(p.id)} disabled={busy} />
                      <span className="xs-box" aria-hidden="true"><svg viewBox="0 0 12 12" width="12" height="12"><path d="M2.5 6.4l2.3 2.3L9.5 3.6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                      <span className="xs-txt"><b>{t(p.label)}</b><em>{t(p.sub)}</em></span>
                      <span className="xs-n">{COUNT[p.id]}</span>
                    </label>
                  </li>
                ))}
              </ul>
              {inline ? <>{cardHint}{pdfNote}</> : null}
            </div>

            <aside className="xs-side" aria-label={t('zip 안')}>
              <p className="xs-side-t">{t('zip 안')}</p>
              <div className="xs-tree" aria-hidden="true">
                <div className="xs-root">{folder}/</div>
                {parts.map((p) => <div key={p.id} className={picked.has(p.id) ? 'on' : ''}><span>{p.dir}</span><i>{COUNT[p.id]}</i></div>)}
              </div>
              <div className="xs-preview" dangerouslySetInnerHTML={{ __html: markColor }} aria-hidden="true" />
              <p className="xs-note"><span aria-hidden="true">i</span>{t('PDF는 이 브라우저에서 만들 수 없음. 가이드 화면에서 인쇄 · PDF로 저장')}</p>
            </aside>
          </div>
        )}

        {eb && state !== 'done' && !inline ? pdfNote : null}
        {state === 'error' ? <p className="xs-err" role="alert">{info}</p> : null}

        {busy ? <div className="xs-bar" role="progressbar" aria-label={t('묶는 중')}><i /></div> : null}

        <footer className="xs-foot">
          <p className="xs-sum">
            {state === 'done' ? t('받은 파일은 브라우저 다운로드 폴더에 저장') : busy ? t('이 기기 안에서 묶는 중, 파일은 밖으로 나가지 않음') : `${t('조각')} ${nPicked}${t('개 선택')} · ${files}${t('개 파일')}`}
          </p>
          <div className="seg">
            {state === 'done' && result ? (
              <>
                {inline
                  ? <button type="button" className="xs-btn" onClick={() => { setState('idle'); titleRef.current?.focus() }}>{t('킷 조각')}</button>
                  : <Link to={`/b/${rec.id}`} className="btn xs-btn">{t('닫기')}</Link>}
                <button type="button" className="xs-btn" onClick={() => save(result.url, result.name)}>{t('다시 받기')}</button>
                <Link to={`/g/${rec.id}`} className="btn xs-btn primary">{t('가이드 열기')}</Link>
              </>
            ) : (
              <>
                <Link to={`/g/${rec.id}`} className="btn xs-btn">{t('가이드 열기')}</Link>
                <button type="button" className="primary xs-btn" onClick={download} disabled={busy || !eb || !nPicked}>
                  {busy ? <><span className="xs-spin" aria-hidden="true" />{t('묶는 중')}</> : state === 'error' ? t('다시 시도') : t('zip 받기')}
                </button>
              </>
            )}
          </div>
        </footer>
      </section>
  )
  if (inline) return sheet
  return <div className="xs-back" onMouseDown={(e) => { if (e.target === e.currentTarget) navigate(`/b/${rec.id}`) }}>{sheet}</div>
}
