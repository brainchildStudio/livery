import { useEffect, useState } from 'react'
import { setLang, t, useLang } from '../i18n.ts'

export function LangToggle() {
  const lang = useLang()
  return <button type="button" className="lang" onClick={() => setLang(lang === 'ko' ? 'en' : 'ko')}>{lang === 'ko' ? 'EN' : '한'}</button>
}

/** 비동기 값을 불러오는 짧은 훅. 입력이 바뀌면 이전 결과를 버림 */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): { value: T | null; error: string | null } {
  const [state, set] = useState<{ value: T | null; error: string | null }>({ value: null, error: null })
  useEffect(() => {
    let live = true
    set({ value: null, error: null })
    fn().then((value) => live && set({ value, error: null }), (e) => live && set({ value: null, error: String(e) }))
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}

export const Busy = ({ label }: { label?: string }) => <p className="busy">{label ?? t('만드는 중')}</p>
