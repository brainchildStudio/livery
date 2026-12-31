// 폰 편집기에서만 쓰는 훅: 폰 폭 확인, 화면 키보드가 올라온 동안의 보이는 높이, 안전 영역 켜기
import { useEffect, useState, useSyncExternalStore } from 'react'

/** editor.css 의 폰 배치 기준과 같은 폭 */
const PHONE = '(max-width: 860px)'
const watch = (f: () => void) => { const m = window.matchMedia(PHONE); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }
export const usePhone = () => useSyncExternalStore(watch, () => window.matchMedia(PHONE).matches)

const NOT_TEXT = new Set(['color', 'checkbox', 'radio', 'file', 'button', 'submit'])
const typing = (el: Element | null) => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !NOT_TEXT.has(el.type))

export interface Seen { h: number; top: number }
/** 화면 키보드가 올라온 동안 실제로 보이는 칸. 내려가 있으면 null. 아이폰은 창 높이가 그대로라 visualViewport 로 잼 */
export function useKeyboard(on: boolean): Seen | null {
  const [seen, setSeen] = useState<Seen | null>(null)
  useEffect(() => {
    const vv = window.visualViewport
    if (!on || !vv) return
    let full = 0, width = 0, timer = 0
    const read = () => {
      const text = typing(document.activeElement)
      // 확대해 보는 중이면 높이가 줄어도 키보드가 아님
      if (vv.scale > 1.05) { if (!text) setSeen(null); return }
      if (window.innerWidth !== width) { width = window.innerWidth; full = 0 }
      // 글을 치지 않을 때의 창 높이가 기준. 주소창이 접히거나 창이 작아지면 다시 맞춤
      full = text ? Math.max(full, window.innerHeight) : window.innerHeight
      const up = text && full - vv.height > 120
      const h = Math.round(vv.height), top = Math.round(vv.offsetTop)
      setSeen((s) => (!up ? null : s && s.h === h && s.top === top ? s : { h, top }))
    }
    // 칸을 벗어나자마자 배치를 바꾸면 누르던 단추가 손가락 밑에서 움직임. 누름이 끝난 뒤에 봄
    const later = () => { window.clearTimeout(timer); timer = window.setTimeout(read, 300) }
    read()
    vv.addEventListener('resize', read); vv.addEventListener('scroll', read)
    document.addEventListener('focusin', later); document.addEventListener('focusout', later)
    return () => {
      window.clearTimeout(timer)
      vv.removeEventListener('resize', read); vv.removeEventListener('scroll', read)
      document.removeEventListener('focusin', later); document.removeEventListener('focusout', later)
      setSeen(null)
    }
  }, [on])
  const h = seen?.h
  useEffect(() => { if (h && typing(document.activeElement)) document.activeElement!.scrollIntoView({ block: 'nearest' }) }, [h])
  return seen
}

/** 아이폰에서 env(safe-area-inset-*) 가 값을 갖게 함. 다른 화면은 좌우 여백이 없어 이 화면에 있는 동안만 켬 */
export function useSafeArea(on: boolean) {
  useEffect(() => {
    const m = document.querySelector<HTMLMetaElement>('meta[name=viewport]')
    if (!on || !m) return
    const was = m.content
    m.content = `${was}, viewport-fit=cover`
    return () => { m.content = was }
  }, [on])
}
