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
import { clampText, fontFor, hasGlyphFont, setGlyphFont } from '../engine/glyph.ts'
import type { MarkSrc } from '../engine/mark.ts'
import { outlineText, type Outline } from '../engine/outline.ts'
import { LOCKUP_FS, LOCKUP_TRACK } from '../engine/svg.ts'

export const fontCss = `@font-face{font-family:'Geist';src:url('${geistSans}') format('woff2');font-weight:100 900}
@font-face{font-family:'Geist Mono';src:url('${geistMono}') format('woff2');font-weight:100 900}
@font-face{font-family:'Pretendard';src:url('${pretendard}') format('woff2');font-weight:45 920}`

let ready: Promise<void> | null = null
export function ensureFonts(): Promise<void> {
  ready ??= (async () => {
    const st = document.createElement('style'); st.textContent = fontCss; document.head.append(st)
    await Promise.all(['600 60px "Geist"', '500 20px "Geist Mono"', '450 30px "Pretendard"'].map((f) => document.fonts.load(f)))
    await document.fonts.ready
  })()
  return ready
}

let ttf: Promise<ArrayBuffer> | null = null
export const geistSemiBoldBytes = () => (ttf ??= fetch(geistSemiBold).then((r) => r.arrayBuffer()))
export async function lockupOutline(name: string): Promise<Outline> {
  return outlineText(await geistSemiBoldBytes(), name, LOCKUP_FS, LOCKUP_TRACK)
}

let otf: Promise<ArrayBuffer> | null = null
export const pretendardBoldBytes = () => (otf ??= fetch(pretendardBold).then((r) => r.arrayBuffer()))

/** 글자 심볼이 쓰는 글꼴을 윤곽선 변환용으로 읽어 둠. Pretendard Bold(1.6MB)는 한글 등이 필요할 때만 */
export async function loadGlyphFonts(m: MarkSrc | null | undefined): Promise<void> {
  if (!m || m.kind === 'strokes' || m.kind === 'shapes' || m.kind === 'svg') return
  const id = fontFor(clampText(m.kind, m.text), m.font)
  if (hasGlyphFont(id)) return
  setGlyphFont(id, await (id === 'geist' ? geistSemiBoldBytes() : pretendardBoldBytes()))
}

/** 명함이 쓰는 글꼴 넷(Geist·Pretendard 굵게와 보통). 명함을 만들 때만 읽음 */
let cardBytes: Promise<CardFontBytes> | null = null
export const cardFontBytes = () => (cardBytes ??= Promise.all([geistBold, geistRegular, pretendardBold, pretendardRegular].map((u) => fetch(u).then((r) => r.arrayBuffer()))).then(([gb, gr, pb, pr]) => ({ geistBold: gb, geistRegular: gr, pretendardBold: pb, pretendardRegular: pr })))
