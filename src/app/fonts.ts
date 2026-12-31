// 엔진(캔버스·3D)이 쓰는 글꼴을 앱에서 불러옴. Pretendard 는 main.tsx 의 css 가 이미 불러옴
import geistSans from '../../node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2?url'
import geistMono from '../../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2?url'
import pretendard from '../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2?url'
import geistSemiBold from '../../node_modules/geist/dist/fonts/geist-sans/Geist-SemiBold.ttf?url'
import pretendardBold from '../../node_modules/pretendard/dist/public/static/Pretendard-Bold.otf?url'
import geistBold from '../../node_modules/geist/dist/fonts/geist-sans/Geist-Bold.ttf?url'
import geistRegular from '../../node_modules/geist/dist/fonts/geist-sans/Geist-Regular.ttf?url'
import pretendardRegular from '../../node_modules/pretendard/dist/public/static/Pretendard-Regular.otf?url'
import type { CardFontBytes } from '../engine/card.ts'
import { clampText, cleanText, fontFor, hasGlyphFont, lackingIn, setGlyphFont } from '../engine/glyph.ts'
import type { MarkSrc } from '../engine/mark.ts'
import { nameOutline, needsPretendard, type Outline } from '../engine/outline.ts'
import { LOCKUP_FS, LOCKUP_TRACK } from '../engine/svg.ts'

export const fontCss = `@font-face{font-family:'Geist';src:url('${geistSans}') format('woff2');font-weight:100 900}
@font-face{font-family:'Geist Mono';src:url('${geistMono}') format('woff2');font-weight:100 900}
@font-face{font-family:'Pretendard';src:url('${pretendard}') format('woff2');font-weight:45 920}`

/** 한 번만 읽고 나눠 씀. 실패한 것은 버려 다음에 다시 읽음 */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | null = null
  return () => (p ??= load().catch((e) => { p = null; throw e }))
}
async function fontBytes(url: string): Promise<ArrayBuffer> {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`글꼴 불러오기 실패: ${r.status}`)
  return r.arrayBuffer()
}

let style: HTMLStyleElement | null = null
export const ensureFonts = once(async () => {
  if (!style) { style = document.createElement('style'); style.textContent = fontCss; document.head.append(style) }
  await Promise.all(['600 60px "Geist"', '500 20px "Geist Mono"', '450 30px "Pretendard"'].map((f) => document.fonts.load(f)))
  await document.fonts.ready
})

export const geistSemiBoldBytes = once(() => fontBytes(geistSemiBold))
/** 이름을 그리는 글꼴. 킷(engine/kit.ts)과 같은 판단 함수를 씀 */
export async function nameFont(name: string): Promise<'Geist' | 'Pretendard'> {
  return needsPretendard(await geistSemiBoldBytes(), name) ? 'Pretendard' : 'Geist'
}
/** 이름 로고에 더 필요한 글꼴 바이트. Geist 로 충분하면 undefined */
export async function nameFontBytes(name: string): Promise<ArrayBuffer | undefined> {
  return (await nameFont(name)) === 'Pretendard' ? pretendardBoldBytes() : undefined
}
export async function lockupOutline(name: string): Promise<Outline> {
  return nameOutline(await geistSemiBoldBytes(), await nameFontBytes(name), name, LOCKUP_FS, LOCKUP_TRACK)
}

export const pretendardBoldBytes = once(() => fontBytes(pretendardBold))

/** 이름 로고 글꼴에 없는 글자(이모지·한자 등). 로고에서는 빠짐 */
export async function nameMissing(raw: string): Promise<string[]> {
  const name = cleanText(raw)
  const id = (await nameFont(name)) === 'Pretendard' ? 'pretendard' : 'geist'
  setGlyphFont(id, await (id === 'geist' ? geistSemiBoldBytes() : pretendardBoldBytes()))
  return lackingIn(id, name)
}

/** 글자 심볼이 쓰는 글꼴을 윤곽선 변환용으로 읽어 둠. Pretendard Bold(1.6MB)는 한글 등이 필요할 때만 */
export async function loadGlyphFonts(m: MarkSrc | null | undefined): Promise<void> {
  if (!m || m.kind === 'strokes' || m.kind === 'shapes' || m.kind === 'svg') return
  const id = fontFor(clampText(m.kind, m.text), m.font)
  if (hasGlyphFont(id)) return
  setGlyphFont(id, await (id === 'geist' ? geistSemiBoldBytes() : pretendardBoldBytes()))
}

/** 명함이 쓰는 글꼴 넷(Geist·Pretendard 굵게와 보통). 명함을 만들 때만 읽음 */
export const cardFontBytes = once(async (): Promise<CardFontBytes> => {
  const [gb, gr, pb, pr] = await Promise.all([geistBold, geistRegular, pretendardBold, pretendardRegular].map(fontBytes))
  return { geistBold: gb, geistRegular: gr, pretendardBold: pb, pretendardRegular: pr }
})
