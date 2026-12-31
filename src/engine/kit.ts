// 브라우저 안에서 킷 파일 전체를 만듦(캔버스·three.js 사용). PDF 와 zip 은 호출하는 쪽이 붙임
import { DARK, onColor, type Brand } from './brand.ts'
import { FONT_LINKS, guideHTML, type GuideAssets } from './guide.ts'
import { brandJSON, fontsJSON, fontsTxt, paletteCSS, paletteJSON, readme } from './files.ts'
import { buildStage, renderIcon, renderOG } from './scene3d.ts'
import { setGlyphFont } from './glyph.ts'
import { markSVG } from './mark-svg.ts'
import { LOCKUP_FS, LOCKUP_TRACK, adaptiveFgSVG, faviconSmallSVG, faviconSVG, headerMarkSVG, iconBg, iconFlatSVG, lockupInk, lockupLayout, lockupSVG, markColors, solidSVG, symbolColor, symbolMono, wordmarkLockup, type Orient, type Theme } from './svg.ts'
import { nameOutline, needsPretendard, type Outline } from './outline.ts'
import { cardFiles, cardGuideImages } from './card-kit.ts'
import { DEFAULT_CARD_SIZE, loadCardFonts, type CardFontBytes, type CardOpts } from './card.ts'
import type { Files } from './zip.ts'

async function svgCanvas(svg: string, w: number, h: number): Promise<HTMLCanvasElement> {
  const img = new Image()
  img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  await img.decode()
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h
  cv.getContext('2d')!.drawImage(img, 0, 0, w, h)
  URL.revokeObjectURL(img.src)
  return cv
}
const png = async (cv: HTMLCanvasElement) => new Uint8Array(await (await new Promise<Blob>((r) => cv.toBlob((b) => r(b!), 'image/png'))).arrayBuffer())
const dataURI = (cv: HTMLCanvasElement) => cv.toDataURL('image/png')

async function lockupPNG(b: Brand, orient: Orient, theme: Theme, ol: Outline, k: number) {
  if (b.mark.kind === 'wordmark') { // 워드마크는 이름 윤곽선 한 줄(SVG 와 같은 그림)
    const wm = wordmarkLockup(b)
    return svgCanvas(wm.svg, Math.round(wm.w * k), Math.round(wm.h * k))
  }
  const L = lockupLayout(orient, ol.width)
  const cv = document.createElement('canvas'); cv.width = Math.round(L.w * k); cv.height = Math.round(L.h * k)
  const x = cv.getContext('2d')!
  const sym = await svgCanvas(markSVG(b.mark, { ...markColors(b, theme === 'dark'), gid: 'p' }), Math.round(L.sym.size * k), Math.round(L.sym.size * k))
  x.drawImage(sym, L.sym.x * k, L.sym.y * k)
  // SVG 와 같은 윤곽선으로 그려 두 파일의 글자가 똑같게 함
  x.fillStyle = lockupInk(b, theme)
  x.translate((L.text.anchor === 'middle' ? L.text.x - ol.width / 2 : L.text.x) * k, L.text.y * k); x.scale(k, k)
  x.fill(new Path2D(ol.d))
  return cv
}

async function paletteCanvas(b: Brand): Promise<HTMLCanvasElement> {
  const W = 1600, H = 420, cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const x = cv.getContext('2d')!
  x.fillStyle = DARK; x.fillRect(0, 0, W, H)
  const c = b.colors
  const items: [string, string][] = [['primary', c.primary], ['secondary', c.secondary], ['ink', c.ink], ['paper', c.paper], ['dark', DARK]]
  const w = (W - 80 - 4 * 20) / 5
  items.forEach(([role, hex], i) => {
    const px = 40 + i * (w + 20)
    x.fillStyle = hex; x.beginPath(); x.roundRect(px, 40, w, H - 80, 20); x.fill()
    if (hex === DARK) { x.strokeStyle = '#2f2b28'; x.lineWidth = 2; x.stroke() }
    x.fillStyle = onColor(hex); x.textBaseline = 'alphabetic'
    x.font = '600 30px "Geist"'; x.letterSpacing = '-0.5px'; x.fillText(role, px + 24, H - 100)
    x.font = '500 22px "Geist Mono"'; x.letterSpacing = '0px'; x.fillText(hex.toUpperCase(), px + 24, H - 64)
  })
  return cv
}

/** geistSemiBold: Geist SemiBold TTF 바이트. 로고 글자를 윤곽선으로 바꾸는 데만 쓰고 킷에는 넣지 않음. pretendardBold 는 한글 글자 심볼이거나 이름에 Geist 에 없는 글자가 있을 때 필요 */
export async function buildKit(b: Brand, fontCss: string, geistSemiBold: ArrayBuffer, pretendardBold?: ArrayBuffer, cardCfg?: { fonts: CardFontBytes; card?: CardOpts }): Promise<Files> {
  setGlyphFont('geist', geistSemiBold)
  if (pretendardBold) setGlyphFont('pretendard', pretendardBold)
  await document.fonts.load('600 60px "Geist"'); await document.fonts.load('500 20px "Geist Mono"'); await document.fonts.load('450 30px "Pretendard"')
  await document.fonts.ready
  const f: Files = {}
  const c = b.colors
  // symbol
  f['symbol/symbol.svg'] = symbolColor(b)
  f['symbol/symbol-mono-black.svg'] = symbolMono(b, '#000000')
  f['symbol/symbol-mono-white.svg'] = symbolMono(b, '#ffffff')
  f['symbol/symbol-1024.png'] = await png(await svgCanvas(symbolColor(b).replace('<svg ', '<svg width="1024" height="1024" '), 1024, 1024))
  // logo
  const tw = nameOutline(geistSemiBold, pretendardBold, b.name, LOCKUP_FS, LOCKUP_TRACK)
  for (const o of ['horizontal', 'vertical'] as Orient[]) for (const t of ['light', 'dark'] as Theme[]) {
    f[`logo/lockup-${o}-${t}.svg`] = lockupSVG(b, o, t, tw)
    f[`logo/lockup-${o}-${t}.png`] = await png(await lockupPNG(b, o, t, tw, 4))
  }
  // app icon
  f['app-icon/ios-1024.png'] = await png(await svgCanvas(iconFlatSVG(b, 1024), 1024, 1024))
  f['app-icon/android-512.png'] = await png(await svgCanvas(iconFlatSVG(b, 512), 512, 512))
  f['app-icon/adaptive-foreground-432.png'] = await png(await svgCanvas(adaptiveFgSVG(b, 432), 432, 432))
  f['app-icon/adaptive-background-432.png'] = await png(await svgCanvas(solidSVG(iconBg(b), 432), 432, 432))
  const stage = buildStage(b)
  const icon1024 = renderIcon(stage, 1024), icon512 = renderIcon(stage, 512)
  f['app-icon/3d-1024.png'] = await png(icon1024)
  f['app-icon/3d-512.png'] = await png(icon512)
  // web
  const fav = faviconSVG(b)
  f['web/favicon.svg'] = fav
  // 16·32 는 큰 그림을 줄이지 않고 작은 크기 전용으로 다시 그림
  const fav32 = await svgCanvas(faviconSmallSVG(b, 32), 32, 32)
  f['web/favicon-16.png'] = await png(await svgCanvas(faviconSmallSVG(b, 16), 16, 16))
  f['web/favicon-32.png'] = await png(fav32)
  f['web/apple-touch-180.png'] = await png(await svgCanvas(iconFlatSVG(b, 180), 180, 180))
  const og = renderOG(stage, { nameFont: needsPretendard(geistSemiBold, b.name) ? 'Pretendard' : 'Geist', no: b.no, name: b.name, line: b.line, foot: b.no ? 'BrainChild Studio' : b.field, bars: b.no ? ['#de5320', '#34c58a', '#ffb92e', '#7488ff', '#3fd0dd', c.primary] : [c.primary, c.secondary, c.ink, c.paper] })
  f['web/og-1200x630.png'] = await png(og)
  f['web/header-mark.svg'] = headerMarkSVG(b)
  f['web/header-mark.png'] = await png(await svgCanvas(symbolMono(b, c.primary).replace('<svg ', '<svg width="128" height="128" '), 128, 128))
  // color · type
  f['color/palette.json'] = paletteJSON(b)
  f['color/palette.css'] = paletteCSS(b)
  f['color/palette.png'] = await png(await paletteCanvas(b))
  f['type/fonts.json'] = fontsJSON(b)
  f['type/fonts.txt'] = fontsTxt(b)
  // guide
  const flat = await svgCanvas(iconFlatSVG(b, 192), 192, 192)
  // 명함: 가이드에는 자리표시 글 예시, 킷 card/ 는 사람 정보를 넣었을 때만
  const cf = cardCfg ? await loadCardFonts(cardCfg.fonts) : undefined
  const cardImgs = cf ? await cardGuideImages(b, cf, cardCfg!.card?.size ?? DEFAULT_CARD_SIZE) : undefined
  if (cf && cardCfg!.card) Object.assign(f, await cardFiles(b, cf, cardCfg!.card))
  const assets = (css: string): GuideAssets => ({
    symbol: symbolColor(b), symbolWhite: symbolMono(b, '#fff'),
    lockupLight: lockupSVG(b, 'horizontal', 'light', tw), lockupDark: lockupSVG(b, 'horizontal', 'dark', tw),
    icon3d: dataURI(icon512), iconFlat: dataURI(flat), favicon: dataURI(fav32), og: dataURI(og), fontCss: css, card: cardImgs,
  })
  f['guide/brand-guide.html'] = guideHTML(b, assets(FONT_LINKS))
  f['__guide-pdf.html'] = guideHTML(b, assets(fontCss))
  f['brand.json'] = brandJSON(b, cardCfg?.card?.size)
  f['README.txt'] = readme(b, !!cardCfg?.card, needsPretendard(geistSemiBold, b.name) ? 'Pretendard' : 'Geist')
  stage.renderer.dispose()
  return f
}

/** 재질 네 가지를 같은 심볼로 나란히 찍은 시험 카드(점검용) */
export function materialStrip(b: Brand, size = 360): HTMLCanvasElement {
  const finishes = ['clay', 'glass', 'glaze', 'satin'] as const
  const cv = document.createElement('canvas'); cv.width = size * finishes.length; cv.height = size
  const x = cv.getContext('2d')!
  finishes.forEach((finish, i) => {
    const st = buildStage({ ...b, finish })
    x.drawImage(renderIcon(st, size, 1), i * size, 0)
    st.renderer.dispose()
  })
  return cv
}
