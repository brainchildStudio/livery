// 홈 전용: 3D 아이콘을 줄 세워 그리고, 그리는 동안은 평면 심볼을 보여 줌
import { useEffect, useState } from 'react'
import type { Brand } from '../../engine/brand.ts'
import { iconFlatSVG } from '../../engine/svg.ts'
import { renderIconURL } from '../render.ts'

const cache = new Map<string, string>()

export function Icon3D({ brand, cacheKey, px, size = 384, className }: { brand: Brand | null; cacheKey: string; px: number; size?: number; className?: string }) {
  const key = `${cacheKey}:${size}`
  const [url, setUrl] = useState<string | null>(cache.get(key) ?? null)
  useEffect(() => {
    if (!brand) return
    const hit = cache.get(key)
    if (hit) { setUrl(hit); return }
    setUrl(null)
    let live = true
    renderIconURL(brand, size).then((u) => { cache.set(key, u); if (live) setUrl(u) }, () => undefined)
    return () => { live = false }
    // brand 객체는 렌더마다 새로 만들어져 키로만 비교
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  if (!brand) return <span className={className} style={{ width: px, height: px }} aria-hidden />
  return url
    ? <img className={className} src={url} width={px} height={px} alt="" draggable={false} />
    : <span className={`${className ?? ''} flat`} style={{ width: px, height: px }} aria-hidden dangerouslySetInnerHTML={{ __html: iconFlatSVG(brand, px) }} />
}
