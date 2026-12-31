// AI 연결 없이 쓰는 길(plan 8절): 프롬프트 복사 -> 자기 AI 에 붙여 넣기 -> 나온 획 JSON 붙여 넣기
// PC 와 연결 시트에서는 접는 칸, 폰 편집기에서는 네 번째 탭의 내용 칸(ManualPane)
import { useState } from 'react'
import { manualPrompt } from '../ai-prompt.ts'
import { importProposals } from '../flow.ts'
import { t } from '../i18n.ts'
import type { BrandRec, Proposal } from '../model.ts'
import { getStore } from '../session.ts'

const HOLDER = '{"marks": [ ... ]}'

/** 붙여 넣은 글. 편집기는 폰과 PC 배치가 바뀌어도 남도록 바깥에서 들고 있음 */
export type Draft = [string, (v: string) => void]

function useManual(rec: BrandRec, onDone: (list: Proposal[]) => void, draft?: Draft) {
  const own = useState('')
  const [text, setText] = draft ?? own
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(manualPrompt({ name: rec.name, line: rec.line, field: rec.field, mood: rec.mood }))
      setMsg({ ok: true, text: t('프롬프트 복사됨. 자기 AI에 붙여 넣기') })
    } catch { setMsg({ ok: false, text: t('복사하지 못함. 브라우저의 복사 권한 확인') }) }
  }
  const apply = async () => {
    try { onDone(await importProposals(await getStore(), rec, text)); setText(''); setMsg({ ok: true, text: t('붙여 넣은 안 적용됨') }) }
    catch (e) { setMsg({ ok: false, text: t(e instanceof Error ? e.message : String(e)) }) }
  }
  return { text, setText, msg, copy, apply }
}

export function ManualAi({ rec, disabled, onDone, defaultOpen, draft }: { rec: BrandRec; disabled: boolean; onDone: (list: Proposal[]) => void; defaultOpen?: boolean; draft?: Draft }) {
  const { text, setText, msg, copy, apply } = useManual(rec, onDone, draft)
  const [open] = useState(() => defaultOpen || !!text) // 처음 열 때만 정함. 적용한 뒤 접혀서 결과 알림이 가려지지 않게
  return (
    <details className="ai2-manual" open={open}>
      <summary>{t('AI 없이 쓰기')}</summary>
      <ol>
        <li><button type="button" className="ev-ghost" onClick={copy}>{t('프롬프트 복사')}</button></li>
        <li><label>{t('AI 답의 획 JSON')}<textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder={HOLDER} /></label></li>
        <li><button type="button" className="ev-main" disabled={disabled || !text.trim()} onClick={apply}>{t('붙여 넣은 획 적용')}</button></li>
      </ol>
      {msg ? <p className="ev-hint" role="status">{msg.text}</p> : null}
    </details>
  )
}

/** 폰: 위는 스크롤되는 칸, 적용 단추와 결과 알림은 아래에 고정. 다른 탭에 다녀와도 붙여 넣은 글이 남도록 숨기기만 함 */
export function ManualPane({ rec, disabled, onDone, hidden, id, labelledby, draft }: { rec: BrandRec; disabled: boolean; onDone: (list: Proposal[]) => void; hidden: boolean; id: string; labelledby: string; draft: Draft }) {
  const { text, setText, msg, copy, apply } = useManual(rec, onDone, draft)
  return (
    <div className="ev-manual" role="tabpanel" id={id} aria-labelledby={labelledby} hidden={hidden}>
      <div className="ev-manual-in">
        <button type="button" className="ev-ghost" onClick={copy}>{t('프롬프트 복사')}</button>
        <label>{t('AI 답의 획 JSON')}
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={HOLDER} autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} />
        </label>
      </div>
      <div className="ev-again ev-manual-foot">
        {msg ? <p className={msg.ok ? 'ev-hint' : 'ev-why'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p> : null}
        <button type="button" className="ev-main" disabled={disabled || !text.trim()} onClick={apply}>{t('붙여 넣은 획 적용')}</button>
      </div>
    </div>
  )
}
