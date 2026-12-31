// 명함 보기: 명함 정보 폼과 앞·뒤 미리보기. 정보는 이 기기(IndexedDB cards)에만 저장하고 brand.json·백업에는 넣지 않음
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Brand as EngineBrand } from '../../engine/brand.ts'
import { CARD_LIMITS, CARD_SIZES, DEFAULT_CARD_SIZE, EMPTY_CARD, cardSVG, hasCardInfo, layoutCard, loadCardFonts, type CardFonts, type CardInfo, type CardSize } from '../../engine/card.ts'
import { cardFontBytes } from '../fonts.ts'
import { getLang, t } from '../i18n.ts'
import { getStore } from '../session.ts'
import './card.css'

const FIELDS: { k: keyof CardInfo; label: string; ph: string; type?: string; auto?: string }[] = [
  { k: 'name', label: '이름', ph: '한소리', auto: 'off' },
  { k: 'role', label: '직함', ph: '디자이너' },
  { k: 'phone', label: '전화', ph: '010-0000-0000', type: 'tel' },
  { k: 'email', label: '메일', ph: 'hello@example.com', type: 'email' },
  { k: 'web', label: '웹 주소', ph: 'example.com' },
]

/** 엔진 경고(한국어 고정 문구)를 현재 언어로 */
function warnText(w: string): string {
  const m = /^(.+) 넘침, (\d+(?:\.\d+)?)pt 에서도 칸 폭 초과$/.exec(w)
  return m ? (getLang() === 'en' ? `${t(m[1])} overflows the column even at ${m[2]}pt` : w) : t(w)
}

export function CardView({ id, eb }: { id: string; eb: EngineBrand | null }) {
  const [info, setInfo] = useState<CardInfo>(EMPTY_CARD)
  const [size, setSize] = useState<CardSize>(DEFAULT_CARD_SIZE)
  const [loaded, setLoaded] = useState(false)
  const [fonts, setFonts] = useState<CardFonts | null>(null)
  const [fontFail, setFontFail] = useState(false)
  const [guide, setGuide] = useState(false)
  const timer = useRef<number>(0)
  const pending = useRef<(() => void) | null>(null)

  useEffect(() => {
    let live = true
    setLoaded(false)
    ;(async () => {
      const c = await (await getStore()).getCard(id)
      if (!live) return
      if (c) { setInfo(c.info); setSize(c.size) } else { setInfo(EMPTY_CARD); setSize(DEFAULT_CARD_SIZE) }
      setLoaded(true)
    })()
    // 글꼴은 따로 읽음. 늦거나 실패해도 정보는 고칠 수 있음
    void cardFontBytes().then((bytes) => { if (live) setFonts(loadCardFonts(bytes)) }, () => { if (live) setFontFail(true) })
    return () => { live = false }
  }, [id])

  // 입력이 멈추면 저장(이 기기 안에서만)
  const save = (next: { info: CardInfo; size: CardSize }) => {
    if (!loaded) return // 저장본을 읽기 전의 빈 값으로 덮지 않음
    window.clearTimeout(timer.current)
    pending.current = () => { pending.current = null; void getStore().then((s) => s.putCard(id, next)) }
    timer.current = window.setTimeout(() => pending.current?.(), 350)
  }
  // 기다리는 저장이 남은 채 화면을 떠나면 바로 저장
  useEffect(() => {
    const flush = () => { window.clearTimeout(timer.current); pending.current?.() }
    const hide = () => { if (document.visibilityState === 'hidden') flush() }
    document.addEventListener('visibilitychange', hide)
    return () => { document.removeEventListener('visibilitychange', hide); flush() }
  }, [])
  const editInfo = (k: keyof CardInfo, v: string) => { const n = { ...info, [k]: v }; setInfo(n); save({ info: n, size }) }
  const pickSize = (s: CardSize) => { setSize(s); save({ info, size: s }) }

  const faces = useMemo(() => (eb && fonts ? (['front', 'back'] as const).map((side) => layoutCard(eb, side, size, info, fonts)) : null), [eb, fonts, size, info])
  const warns = faces ? faces.flatMap((f, i) => f.warnings.map((w) => (w.startsWith('앞면') ? warnText(w) : `${i ? t('뒷면') : t('앞면')} ${warnText(w)}`))) : []
  const filled = hasCardInfo(info)

  if (!eb) return <p className="ev-empty">{t('심볼을 고르면 여기에 보임')}</p>
  return (
    <div className="cd-wrap" data-card-filled={filled} data-card-size={size}>
      <form className="cd-form" onSubmit={(e) => e.preventDefault()} aria-label={t('명함 정보')}>
        <h3>{t('명함 정보')}</h3>
        {FIELDS.map((f) => (
          <label key={f.k}>{t(f.label)}
            <input value={info[f.k]} placeholder={t(f.ph)} maxLength={CARD_LIMITS[f.k]} type={f.type ?? 'text'} autoComplete={f.auto ?? 'off'} disabled={!loaded} onChange={(e) => editInfo(f.k, e.target.value)} />
          </label>
        ))}
        <fieldset className="cd-sizes">
          <legend>{t('크기')}</legend>
          {CARD_SIZES.map((z) => (
            <label key={z.id} className={size === z.id ? 'on' : ''}>
              <input type="radio" name="card-size" disabled={!loaded} checked={size === z.id} onChange={() => pickSize(z.id)} />
              <b>{z.label}</b><em>{t(z.sub)}</em>
            </label>
          ))}
        </fieldset>
        <p className="cd-note">{t('이 정보는 이 기기에만 저장되고 brand.json 과 백업에는 들어가지 않음')}</p>
      </form>
      <div className="cd-preview">
        {faces ? (
          <div className="cd-faces" data-faces>
            {faces.map((f, i) => (
              <figure key={f.side}>
                <div className="cd-face" dangerouslySetInnerHTML={{ __html: cardSVG(f, { guides: guide ? { trim: false, safe: true } : undefined }) }} />
                <figcaption>{i ? t('뒷면') : t('앞면')}</figcaption>
              </figure>
            ))}
          </div>
        ) : <p className="ev-empty">{t(fontFail ? '로고 글꼴 불러오기 실패' : '만드는 중')}</p>}
        {!filled && loaded ? <p className="cd-hint" data-card-empty>{t('이름을 넣으면 뒷면이 채워지고 킷에 card 폴더가 들어감')}</p> : null}
        {warns.length ? <ul className="cd-warn" role="status">{warns.map((w, i) => <li key={i}>{w}</li>)}</ul> : null}
        <label className="cd-check"><input type="checkbox" checked={guide} onChange={(e) => setGuide(e.target.checked)} />{t('안전선 보기')}</label>
      </div>
    </div>
  )
}
