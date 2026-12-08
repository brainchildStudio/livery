// 심볼 패널의 「글자」「올리기」 탭
import { useRef, useState } from 'react'
import { clampText, fontFor, GLYPH_LIMIT, graphemes, hasGlyphFont, missingGlyphs } from '../../engine/glyph.ts'
import type { MarkFont, MarkSrc, TextSrc } from '../../engine/mark.ts'
import { cleanSvg, SvgReject, SVG_MAX_BYTES } from '../../engine/svg-clean.ts'
import { t } from '../i18n.ts'
import { loadGlyphFonts } from '../fonts.ts'

type TextKind = TextSrc['kind']
const KINDS: [TextKind, string][] = [['monogram', '모노그램'], ['emblem', '엠블럼'], ['wordmark', '워드마크']]
const FONT_LABEL: Record<MarkFont, string> = { geist: 'Geist', pretendard: 'Pretendard' }

const initial = (name: string) => graphemes(name.trim().replace(/\s+/g, ''))[0]?.toUpperCase() ?? ''
/** 종류를 바꿀 때 문구를 이어 가되 그 종류의 글자 수 한도에 맞춤. 비어 있으면 이름에서 */
function seedText(kind: TextKind, prev: string, name: string) {
  const text = clampText(kind, prev)
  if (text) return text
  return kind === 'wordmark' ? clampText(kind, name) : kind === 'emblem' ? clampText(kind, graphemes(name.replace(/\s+/g, '')).slice(0, 2).join('').toUpperCase()) : initial(name)
}

export function GlyphTab({ mark, name, locked, onSet }: { mark: MarkSrc | null; name: string; locked: boolean; onSet: (m: MarkSrc) => Promise<void> }) {
  const cur = mark && mark.kind !== 'strokes' && mark.kind !== 'shapes' && mark.kind !== 'svg' ? mark : null
  const [kind, setKind] = useState<TextKind>(cur?.kind ?? 'monogram')
  const [text, setText] = useState(cur?.text ?? '')
  const [font, setFont] = useState<MarkFont>(cur?.font ?? 'geist')
  const [ring, setRing] = useState<'thin' | 'bold'>(cur?.kind === 'emblem' ? cur.ring : 'thin')
  const [busy, setBusy] = useState(false)
  const seq = useRef(0)

  const commit = async (k: TextKind, tx: string, f: MarkFont, r: 'thin' | 'bold') => {
    const clean = clampText(k, tx)
    if (!clean) return
    const m: TextSrc = k === 'emblem' ? { kind: 'emblem', text: clean, font: f, ring: r } : { kind: k, text: clean, font: f }
    const my = ++seq.current
    setBusy(true)
    try { await loadGlyphFonts(m); if (my === seq.current) await onSet(m) } finally { if (my === seq.current) setBusy(false) }
  }
  const pickKind = (k: TextKind) => { const tx = seedText(k, text, name); setKind(k); setText(tx); void commit(k, tx, font, ring) }
  const shown = clampText(kind, text)
  const effFont = fontFor(shown, font)
  const missing = hasGlyphFont(effFont) ? missingGlyphs(shown, font) : []
  const limit = GLYPH_LIMIT[kind]

  return (
    <div className="ev-attr sy-tab" role="tabpanel" aria-label={t('글자')}>
      <section>
        <h3>{t('종류')}</h3>
        <div className="ev-seg" role="group" aria-label={t('종류')}>
          {KINDS.map(([k, label]) => <button key={k} type="button" aria-pressed={!!cur && kind === k} disabled={locked} onClick={() => pickKind(k)}>{t(label)}</button>)}
        </div>
      </section>
      <section>
        <h3>{t('글자')}<small>{graphemes(shown).length} / {limit}</small></h3>
        <input className="sy-input" value={text} disabled={locked} aria-label={t('심볼 글자')} placeholder={kind === 'wordmark' ? name : initial(name)}
          onChange={(e) => { const tx = e.target.value; setText(tx); void commit(kind, tx, font, ring) }} />
        {effFont !== font ? <p className="ev-hint">{t('한글은 Pretendard 로 자동')}</p> : null}
        {missing.length ? <p className="ev-why"><b>{t('글꼴에 없는 글자')}</b>{missing.join(' ')}</p> : null}
        {kind === 'monogram' ? <p className="ev-hint">{t('글자 하나. 한글은 한 음절')}</p> : null}
        {kind === 'emblem' ? <p className="ev-hint">{t('고리 안에 최대 3자')}</p> : null}
        {kind === 'wordmark' ? <p className="ev-hint">{t('이름 전체를 글자 그대로. 최대 16자')}</p> : null}
      </section>
      <section>
        <h3>{t('글꼴')}</h3>
        <div className="ev-seg" role="group" aria-label={t('글꼴')}>
          {(['geist', 'pretendard'] as MarkFont[]).map((f) => <button key={f} type="button" aria-pressed={font === f} disabled={locked} onClick={() => { setFont(f); void commit(kind, text, f, ring) }}>{FONT_LABEL[f]}</button>)}
        </div>
      </section>
      {kind === 'emblem' ? (
        <section>
          <h3>{t('고리')}</h3>
          <div className="ev-seg" role="group" aria-label={t('고리')}>
            {([['thin', '얇게'], ['bold', '굵게']] as const).map(([r, label]) => <button key={r} type="button" aria-pressed={ring === r} disabled={locked} onClick={() => { setRing(r); void commit(kind, text, font, r) }}>{t(label)}</button>)}
          </div>
        </section>
      ) : null}
      <p className="ev-hint">{kind === 'monogram' ? t('AI 고치기와 변형은 획·면 심볼에서만') : t('파비콘은 첫 글자 모노그램으로 바뀜. AI 고치기와 변형은 획·면 심볼에서만')}</p>
      {busy ? <p className="ev-busy" role="status"><i aria-hidden />{t('글꼴 읽는 중')}</p> : null}
    </div>
  )
}

export function UploadTab({ mark, locked, onSet }: { mark: MarkSrc | null; locked: boolean; onSet: (m: MarkSrc) => Promise<void> }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string; warn: string[] } | null>(null)
  const [drag, setDrag] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  const take = async (f: File | undefined) => {
    if (!f) return
    try {
      if (f.size > SVG_MAX_BYTES) throw new SvgReject('파일이 200KB 를 넘음')
      const r = cleanSvg(await f.text())
      await onSet({ kind: 'svg', name: f.name, svg: r.svg })
      setMsg({ ok: true, text: f.name, warn: ['스크립트와 바깥 주소는 빼고 한 색으로 맞춤', ...r.warnings] })
    } catch (e) { setMsg({ ok: false, text: e instanceof SvgReject ? e.message : '읽지 못한 파일', warn: [] }) }
    if (file.current) file.current.value = ''
  }
  const has = mark?.kind === 'svg'

  return (
    <div className="ev-attr sy-tab" role="tabpanel" aria-label={t('올리기')}>
      <section>
        <h3>{t('SVG 올리기')}<small>200KB</small></h3>
        <label className={`sy-drop${drag ? ' over' : ''}${locked ? ' off' : ''}`}
          onDragOver={(e) => { e.preventDefault(); if (!locked) setDrag(true) }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); if (!locked) void take(e.dataTransfer.files[0]) }}>
          <input ref={file} type="file" accept=".svg,image/svg+xml" disabled={locked} onChange={(e) => void take(e.target.files?.[0])} />
          <b>{t('파일 고르기')}</b>
          <span>{t('또는 여기에 놓기')}</span>
        </label>
      </section>
      {msg ? (
        msg.ok
          ? <p className="ev-okline sy-ok"><i aria-hidden />{t('올린 파일')} · {msg.text}</p>
          : <p className="ev-why sy-err" role="alert"><b>{t('올릴 수 없음')}</b>{t(msg.text)}</p>
      ) : has ? <p className="ev-okline sy-ok"><i aria-hidden />{t('올린 파일')} · {mark.name}</p> : null}
      {msg?.ok ? <ul className="ev-checklist sy-warn">{msg.warn.map((w, i) => <li key={i}><i className="warn" aria-hidden />{t(w)}</li>)}</ul> : null}
      <p className="ev-hint">{t('글자는 윤곽선으로 바꾼 뒤 올리기. 글자가 들어 있거나 200KB 가 넘으면 받지 않음')}</p>
      <p className="ev-hint">{t('색은 심볼 색 하나로 바뀜. AI 고치기와 변형은 획·면 심볼에서만')}</p>
    </div>
  )
}
