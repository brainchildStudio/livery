// 가운데 보기용 3D 렌더. WebGL 문맥은 한 번에 하나만 쓰도록 줄을 세움
import type { Brand } from '../engine/brand.ts'
import { ensureFonts, nameFont } from './fonts.ts'

let chain: Promise<unknown> = Promise.resolve()
const queue = <T,>(fn: () => Promise<T>): Promise<T> => {
  const p = chain.then(fn, fn)
  chain = p.catch(() => undefined)
  return p
}

export const renderIconURL = (b: Brand, size = 512) => queue(async () => {
  await ensureFonts()
  const { buildStage, renderIcon } = await import('../engine/scene3d.ts')
  const st = buildStage(b)
  try { return renderIcon(st, size).toDataURL('image/png') } finally { st.renderer.dispose() }
})

export const renderOgURL = (b: Brand) => queue(async () => {
  await ensureFonts()
  const { buildStage, renderOG } = await import('../engine/scene3d.ts')
  const font = await nameFont(b.name)
  const st = buildStage(b), c = b.colors
  try {
    return renderOG(st, { nameFont: font, no: b.no, name: b.name, line: b.line, foot: b.no ? 'BrainChild Studio' : b.field, bars: [c.primary, c.secondary, c.ink, c.paper] }, 1200, 630, 1).toDataURL('image/png')
  } finally { st.renderer.dispose() }
})
