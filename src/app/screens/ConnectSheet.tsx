// F12 연결 시트: AI 가 필요한 일을 브리지 없이 눌렀을 때. 연결되면 편집기가 하던 일을 자동으로 이어 감
import { t, useLang } from '../i18n.ts'
import { getToken, type BridgeStatus } from '../bridge.ts'
import type { BrandRec, Proposal } from '../model.ts'
import { JOB_LABEL, type Job } from '../resume.ts'
import { ConnectGuide } from './connect.tsx'
import { ManualAi } from './ManualAi.tsx'
import './ai-ui.css'

export function ConnectSheet({ job, status, rec, onRefresh, onClose, onManual }: {
  job: Job; status: BridgeStatus; rec: BrandRec; onRefresh: () => void; onClose: () => void; onManual: (list: Proposal[]) => void
}) {
  const lang = useLang()
  const L = (ko: string, en: string) => (lang === 'en' ? en : ko)
  const state = status.state === 'error' ? 'error' : status.state === 'checking' ? 'checking' : 'off'
  return (
    <div className="ai2-host">
      <button type="button" className="ai2-scrim" aria-label={L('닫기', 'Close')} onClick={onClose} />
      <div className="ai2-sheet st2-root" data-state={state} role="dialog" aria-modal="true" aria-labelledby="ai2-sheet-h">
        <header className="ai2-sheet-h">
          <h2 id="ai2-sheet-h">{L('AI 연결 필요', 'Connect an AI')}</h2>
          <p>{L(`${JOB_LABEL[job.kind]} 대기 중. 연결되면 자동으로 이어 감`, `Waiting: ${t(JOB_LABEL[job.kind])}. It continues by itself once connected`)}</p>
        </header>
        <ConnectGuide />
        <div className="st2-live" role="status" aria-live="polite">
          <span className="st2-pulse" aria-hidden />
          <div className="st2-live-t">
            <small>{L('브리지', 'Bridge')}</small>
            <strong>{status.state === 'error' ? t(status.message) : getToken() ? L('연결 확인 중, 6초마다', 'Checking every 6 seconds') : L('연결 코드 넣기 전', 'No connection code yet')}</strong>
          </div>
          <button type="button" className="st2-ghost" onClick={onRefresh}>{L('다시 확인', 'Check now')}</button>
        </div>
        <section className="ai2-nonai" aria-label={L('AI 없이 쓰기', 'Without AI')}>
          {job.kind === 'propose'
            ? <ManualAi rec={rec} disabled={false} onDone={onManual} defaultOpen />
            : <><h3>{L('AI 없이 쓰기', 'Without AI')}</h3><p className="st2-note">{L('이 일은 AI 연결이 필요함. 심볼 6안은 AI 없이 쓰기로 받을 수 있음', 'This needs an AI. The 6 symbols can be made without AI')}</p></>}
        </section>
        <button type="button" className="st2-ghost ai2-cancel" onClick={onClose}>{L('일 취소', 'Cancel')}</button>
      </div>
    </div>
  )
}
