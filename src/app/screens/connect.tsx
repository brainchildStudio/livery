// AI 연결 안내 부품. 설정(st2-)과 편집기 F12 시트가 같은 내용을 함께 씀
import { useState } from 'react'
import { BRIDGE_COMMAND, BRIDGE_COMMAND_DEV, getToken, setToken } from '../bridge.ts'
import { t, useLang } from '../i18n.ts'
import './settings.css'

/** 명령 한 줄과 복사 버튼 */
export function Copy({ text, big }: { text: string; big?: boolean }) {
  const [done, setDone] = useState(false)
  const lang = useLang()
  return (
    <div className={`st2-cmd${big ? ' big' : ''}`}>
      <span className="st2-prompt" aria-hidden>$</span>
      <code>{text}</code>
      <button type="button" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500) }}>
        {done ? t('복사됨') : t('복사')}<span className="sr"> {lang === 'en' ? 'command' : '명령'}</span>
      </button>
    </div>
  )
}

/** 연결 코드 입력 칸. 브리지 창에 나온 코드를 붙여 넣으면 이 기기에 저장됨 */
export function TokenField() {
  const lang = useLang()
  const [v, setV] = useState(getToken)
  return (
    <label className="st2-field">
      <span>{lang === 'en' ? 'Connection code' : '연결 코드'}</span>
      <input type="password" autoComplete="off" spellCheck={false} value={v} placeholder={lang === 'en' ? 'Paste the code from the bridge window' : '브리지 창에 나온 코드 붙여 넣기'} // 타이핑하는 글자마다 브리지에 묻지 않게, 다 들어온 코드(32자)나 지운 값만 바로 저장. 그 밖에는 칸을 벗어나거나 Enter
        onChange={(e) => { const x = e.target.value; setV(x); if (!x || /^\s*[0-9a-f]{32}\s*$/i.test(x)) setToken(x) }}
        onBlur={() => { if (v.trim() !== getToken()) setToken(v) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }} />
    </label>
  )
}

/** 「터미널에서 이 한 줄」 안내 패널(꺼짐 상태) */
export function ConnectGuide() {
  const lang = useLang()
  const L = (ko: string, en: string) => (lang === 'en' ? en : ko)
  return (
    <div className="st2-guide">
      <p className="st2-guide-h">{L('터미널에서 이 한 줄', 'One line in your terminal')}<span aria-hidden> &rarr; </span>{L('이 화면이 자동으로 켜짐', 'this screen turns on by itself')}</p>
      <Copy text={BRIDGE_COMMAND} big />
      <ol className="st2-steps">
        <li><b>1</b>{L('터미널 열기', 'Open a terminal')}</li>
        <li><b>2</b>{L('위 한 줄 붙여넣고 실행', 'Paste the line and run it')}</li>
        <li><b>3</b>{L('창에 나온 연결 코드를 아래 칸에 붙여 넣기', 'Paste the connection code shown in that window below')}</li>
        <li><b>4</b>{L('실행한 채로 두면 6초 안에 연결', 'Leave it running. Connects within 6 seconds')}</li>
      </ol>
      <TokenField />
      {import.meta.env.DEV ? <p className="st2-note">{L('개발 중이면', 'When developing:')} <code>{BRIDGE_COMMAND_DEV}</code></p> : null}
    </div>
  )
}
