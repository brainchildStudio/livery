// 킷 만들기. 브라우저에서 엔진(buildKit)을 돌리고, 같은 brand 면 결과를 다시 쓴다
import type { Brand as EngineBrand } from '../engine/brand.ts'
import { kitFolder, kitPaths, kitRoot } from '../engine/files.ts'
import type { CardOpts } from '../engine/card.ts'
import { zipKit, type Files } from '../engine/zip.ts'

/** 브라우저에서는 PDF 를 만들 수 없음(가이드 화면에서 인쇄). 헤드리스 스크립트 kit:sample 만 PDF 를 붙임 */
export const KIT_PDF = 'guide/brand-guide.pdf'
const PDF_SOURCE = '__guide-pdf.html'

/** 엔진이 만든 파일을 zip 으로 묶고 plan 5절 목록에서 빠진 것을 알려 줌 */
export function packKit(b: EngineBrand, files: Files, withCard = false): { zip: Uint8Array; count: number; missing: string[] } {
  const kept: Files = {}
  for (const [p, v] of Object.entries(files)) if (p !== PDF_SOURCE) kept[p] = v
  const have = new Set(Object.keys(kept))
  return { zip: zipKit(kitFolder(b), kept), count: have.size, missing: kitPaths(withCard).filter((p) => !have.has(p)) }
}

export interface Kit { files: Files; zip: Uint8Array; count: number; missing: string[]; root: string }
const cache = new Map<string, Promise<Kit>>()

/** card 를 주면 킷에 card/ 가 들어감. 명함 정보는 이 함수 안에서만 쓰고 brand 와 섞지 않음 */
export function getKit(b: EngineBrand, card?: CardOpts): Promise<Kit> {
  const key = JSON.stringify([b, card ?? null])
  let p = cache.get(key)
  if (!p) {
    p = (async () => {
      const [{ buildKit }, { cardFontBytes, ensureFonts, fontCss, geistSemiBoldBytes, loadGlyphFonts, nameFontBytes }] = await Promise.all([import('../engine/kit.ts'), import('./fonts.ts')])
      await ensureFonts()
      await loadGlyphFonts(b.mark)
      const files = await buildKit(b, fontCss, await geistSemiBoldBytes(), await nameFontBytes(b.name), { fonts: await cardFontBytes(), card })
      return { files, ...packKit(b, files, !!card), root: kitRoot(b) }
    })()
    cache.clear(); cache.set(key, p) // 한 번에 하나만 기억(3D 파일이 커서)
    p.catch(() => cache.delete(key))
  }
  return p
}
