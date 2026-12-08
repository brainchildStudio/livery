// AI 연결 없이 쓰는 길(plan 8절): 프롬프트 복사 -> 자기 AI 에 붙여 넣기 -> 나온 획 JSON 붙여 넣기
import { useState } from 'react'
import { manualPrompt } from '../ai-prompt.ts'
import { importProposals } from '../flow.ts'
import { t } from '../i18n.ts'
import type { BrandRec, Proposal } from '../model.ts'
import { getStore } from '../session.ts'

export function ManualAi({ rec, disabled, onDone, defaultOpen }: { rec: BrandRec; disabled: boolean; onDone: (list: Proposal[]) => void; defaultOpen?: boolean }) {
  const [text, setText] = useState('')
  const [msg, setMsg] = useState('')
  const copy = async () => {
    await navigator.clipboard.writeText(manualPrompt({ name: rec.name, line: rec.line, field: rec.field, mood: rec.mood }))
    setMsg(t('프롬프트 복사됨. 자기 AI에 붙여 넣기'))
  }
  const apply = async () => {
    try { onDone(await importProposals(await getStore(), rec, text)); setText(''); setMsg(t('붙여 넣은 안 적용됨')) }
    catch (e) { setMsg(e instanceof Error ? e.message : String(e)) }
  }
  return (
    <details className="ai2-manual" open={defaultOpen}>
      <summary>{t('AI 없이 쓰기')}</summary>
      <ol>
        <li><button type="button" className="ev-ghost" onClick={copy}>{t('프롬프트 복사')}</button></li>
        <li><label>{t('AI 답의 획 JSON')}<textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder='{"marks": [ ... ]}' /></label></li>
        <li><button type="button" className="ev-main" disabled={disabled || !text.trim()} onClick={apply}>{t('붙여 넣은 획 적용')}</button></li>
      </ol>
      {msg ? <p className="ev-hint" role="status">{msg}</p> : null}
    </details>
  )
}
