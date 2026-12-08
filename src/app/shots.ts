// AI 검토에 보여 줄 그림. 엔진이 평면으로 그린 1024 와 실제 32px(8배 확대)를 PNG data URL 로. 브라우저에서만 돌아감
import type { Brand } from '../engine/brand.ts'
import { faviconSmallSVG, iconFlatSVG } from '../engine/svg.ts'

function rasterize(svg: string, px: number, out: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = c.height = out
      const g = c.getContext('2d')!
      g.imageSmoothingEnabled = px >= out // 확대할 때는 칸이 그대로 보이게 끔
      g.drawImage(img, 0, 0, out, out)
      resolve(c.toDataURL('image/png'))
    }
    img.onerror = () => reject(new Error('검토용 그림을 만들지 못함'))
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
}

/** [1024px 앱 아이콘 평면판, 32px 파비콘 8배 확대(256px)] */
export async function reviewShots(b: Brand): Promise<string[]> {
  return [
    await rasterize(iconFlatSVG(b, 1024), 1024, 1024),
    await rasterize(faviconSmallSVG(b, 32), 32, 256),
  ]
}
