import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { setLang, t, useLang } from '../i18n.ts'
import { usePhone } from './phone.ts'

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

export interface TabItem<T extends string> { id: T; label: ReactNode; panel?: string }
export const tabId = (base: string, id: string) => `${base}-tab-${id}`

/** 편집기 탭 줄. Tab 키로는 고른 탭 하나에만 멈추고 좌우 화살표·Home·End 로 옮김. panel 은 내용 칸의 id */
export function Tabs<T extends string>({ base, label, items, value, onPick }: { base: string; label: string; items: TabItem<T>[]; value: T; onPick: (id: T) => void }) {
  const nav = useRef<HTMLElement>(null)
  const phone = usePhone()
  // 폰에서는 줄이 화면보다 길어 고른 탭이 가려질 수 있음. 옆 탭도 조금 보이게 옆으로만 움직임
  useEffect(() => {
    const n = nav.current, el = n?.querySelector<HTMLElement>('[aria-selected=true]')
    if (!phone || !n || !el) return
    const a = n.getBoundingClientRect(), b = el.getBoundingClientRect()
    n.scrollLeft += b.left < a.left + 40 ? b.left - a.left - 40 : b.right > a.right - 40 ? b.right - a.right + 40 : 0
  }, [value, phone])
  const onKey = (e: KeyboardEvent) => {
    const i = items.findIndex((x) => x.id === value), n = items.length
    const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
    if (to < 0) return
    e.preventDefault()
    onPick(items[to].id)
    document.getElementById(tabId(base, items[to].id))?.focus({ preventScroll: true })
  }
  return (
    <nav ref={nav} className="ev-tabs" role="tablist" aria-label={label} onKeyDown={onKey}>
      {items.map((x) => (
        <button key={x.id} type="button" role="tab" id={tabId(base, x.id)} aria-selected={value === x.id} aria-controls={value === x.id ? x.panel : undefined} tabIndex={value === x.id ? 0 : -1} onClick={() => onPick(x.id)}>{x.label}</button>
      ))}
    </nav>
  )
}
