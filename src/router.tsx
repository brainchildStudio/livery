import { useEffect, useState, type MouseEvent, type ReactNode } from 'react'

// 가벼운 경로 라우터. 주소는 pathname, 이동은 history.pushState
const NAV = 'livery:navigate'

function useLoc(): string {
  const [path, setPath] = useState(() => window.location.pathname + window.location.search)
  useEffect(() => {
    const on = () => setPath(window.location.pathname + window.location.search)
    window.addEventListener('popstate', on)
    window.addEventListener(NAV, on)
    return () => {
      window.removeEventListener('popstate', on)
      window.removeEventListener(NAV, on)
    }
  }, [])
  return path
}

export const usePath = (): string => useLoc().split('?')[0]
export const useSearch = (): URLSearchParams => new URLSearchParams(useLoc().split('?')[1] ?? '')

export function navigate(to: string, replace = false) {
  window.history[replace ? 'replaceState' : 'pushState']({}, '', to)
  window.dispatchEvent(new Event(NAV))
}

export function Link({ to, className, children, 'aria-label': label }: { to: string; className?: string; children: ReactNode; 'aria-label'?: string }) {
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    window.history.pushState({}, '', to)
    window.dispatchEvent(new Event(NAV))
    window.scrollTo(0, 0)
  }
  return (
    <a href={to} className={className} aria-label={label} onClick={onClick}>
      {children}
    </a>
  )
}
