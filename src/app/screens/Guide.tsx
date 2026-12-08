// GD 가이드: 이 기기에서 열리는 읽기 화면. 인쇄하면 PDF(쪽마다 1200x800, 엔진 가이드와 같은 여섯 쪽)
import { useEffect, useMemo, useState } from 'react'
import { contrast, DARK, FONTS, onColor, SAMPLES, type Brand } from '../../engine/brand.ts'
import { DEFAULT_CARD_SIZE, PLACEHOLDER_CARD, PLACEHOLDER_CARD_EN, loadCardFonts } from '../../engine/card.ts'
import { cardGuideImages } from '../../engine/card-kit.ts'
import { contrastRows } from '../../engine/guide.ts'
import { symbolMono } from '../../engine/svg.ts'
import { Link } from '../../router'
import { getLang, t } from '../i18n.ts'
import { cardFontBytes, ensureFonts } from '../fonts.ts'
import { getKit } from '../kit-build.ts'
import { toEngine } from '../model.ts'
import { getStore } from '../session.ts'
import { useAsync } from './parts.tsx'
import { GuideBody, type GuideFiles } from './guide-body.tsx'
import './guide.css'

const SERVICE_MARK = symbolMono(SAMPLES[0], '#e4489b')

export const SECTIONS = ['한 줄', '심볼 · 로고', '색', '글꼴', '적용 예', '이렇게 쓰지 마세요'] as const

interface Loaded { brand: Brand; files: GuideFiles }

export function GuideScreen({ id }: { id: string }) {
  const { value, error } = useAsync<Loaded>(async () => {
    const rec = await (await getStore()).getBrand(id)
    const brand = rec && toEngine(rec)
    if (!brand) throw new Error('이 기기에 없는 브랜드')
    await ensureFonts()
    const kit = await getKit(brand)
    const card = await cardGuideImages(brand, loadCardFonts(await cardFontBytes()), (await (await getStore()).getCard(id))?.size ?? DEFAULT_CARD_SIZE, getLang() === 'en' ? PLACEHOLDER_CARD_EN : PLACEHOLDER_CARD)
    const text = (p: string) => String(kit.files[p])
    const url = (p: string) => URL.createObjectURL(new Blob([(kit.files[p] as Uint8Array).slice().buffer as ArrayBuffer], { type: 'image/png' }))
    return {
      brand,
      files: {
        symbol: text('symbol/symbol.svg'), lockupLight: text('logo/lockup-horizontal-light.svg'), lockupDark: text('logo/lockup-horizontal-dark.svg'),
        icon3d: url('app-icon/3d-512.png'), iconFlat: url('app-icon/ios-1024.png'), favicon: url('web/favicon-32.png'), og: url('web/og-1200x630.png'), card,
      },
    }
  }, [id])

  useEffect(() => {
    document.body.classList.add('gdr-body')
    return () => document.body.classList.remove('gdr-body')
  }, [])
  useEffect(() => () => { if (value) for (const k of ['icon3d', 'iconFlat', 'favicon', 'og'] as const) URL.revokeObjectURL(value.files[k]) }, [value])

  const [active, setActive] = useState(0)
  useEffect(() => {
    if (!value) return
    const els = SECTIONS.map((_, i) => document.getElementById(`gdr-${i + 1}`)!).filter(Boolean)
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) setActive(els.indexOf(e.target as HTMLElement))
    }, { rootMargin: '-35% 0px -55% 0px' })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [value])

  const vars = useMemo(() => {
    if (!value) return undefined
    const { colors: c, type } = value.brand
    const hf = FONTS[type.head]?.family ?? 'Geist', bf = FONTS[type.body]?.family ?? 'Pretendard'
    return {
      '--p': c.primary, '--s': c.secondary, '--ink': c.ink, '--paper': c.paper, '--d': DARK,
      '--on-p': onColor(c.primary),
      // 글자로 쓸 때 읽히는 쪽만 주색을 씀
      '--acc-d': contrast(c.primary, DARK) >= 3 ? c.primary : c.paper,
      '--acc-l': contrast(c.primary, c.paper) >= 3 ? c.primary : c.ink,
      '--hf': `'${hf}', 'Pretendard', sans-serif`, '--bf': `'${bf}', 'Pretendard', sans-serif`,
    } as React.CSSProperties
  }, [value])

  const name = value?.brand.name

  return (
    <div className="gdr-root" style={vars} data-ready={value ? '' : undefined}>
      <header className="gdr-bar">
        <Link to="/" className="gdr-logo" aria-label="Livery"><span dangerouslySetInnerHTML={{ __html: SERVICE_MARK }} />Livery</Link>
        <nav className="gdr-crumb" aria-label={t('위치')}>
          <i aria-hidden="true">/</i>
          <Link to={`/b/${id}`}>{name ?? '…'}</Link>
          <i aria-hidden="true">/</i>
          <b aria-current="page">{t('가이드')}</b>
        </nav>
        <div className="gdr-acts">
          <Link to={`/b/${id}`} className="gdr-btn">{t('편집기로')}</Link>
          <button type="button" className="gdr-btn gdr-primary" disabled={!value} onClick={() => window.print()}>
            <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M4.5 6V2.5h7V6M4.5 11.5h-2v-5h11v5h-2M4.5 9.5h7v4h-7z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>
            {t('인쇄 · PDF로 저장')}
          </button>
        </div>
      </header>

      {error ? (
        <main className="gdr-state" role="alert">
          <h1>{t('가이드를 열 수 없음')}</h1>
          <p>{error.replace('Error: ', '')}</p>
          <p className="gdr-sub">{t('브랜드는 만든 기기의 브라우저에만 저장됨')}</p>
          <Link to="/" className="gdr-btn gdr-primary">{t('홈으로')}</Link>
        </main>
      ) : !value ? (
        <main className="gdr-state gdr-loading" aria-busy="true" aria-live="polite">
          <div className="gdr-pulse" aria-hidden="true"><i /><i /><i /></div>
          <h1>{t('가이드 만드는 중')}</h1>
          <p className="gdr-sub">{t('3D 앱 아이콘을 그리는 중이라 몇 초 걸림')}</p>
        </main>
      ) : (
        <div className="gdr-wrap">
          <nav className="gdr-rail" aria-label={t('가이드 차례')}>
            <ol>
              {SECTIONS.map((s, i) => (
                <li key={s}><a href={`#gdr-${i + 1}`} className={active === i ? 'on' : ''} aria-current={active === i ? 'location' : undefined}><em>{String(i + 1).padStart(2, '0')}</em>{t(s)}</a></li>
              ))}
            </ol>
          </nav>
          <GuideBody brand={value.brand} files={value.files} rows={contrastRows(value.brand)} />
        </div>
      )}
    </div>
  )
}
