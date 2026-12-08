// 킷 card/ 폴더와 가이드 예시 그림(브라우저 전용: 캔버스 사용)
import type { Brand } from './brand.ts'
import { BLEED, cardPx, cardSVG, layoutCard, mmToPx, PLACEHOLDER_CARD, sizeSpec, type CardInfo, type CardFonts, type CardOpts, type CardSize } from './card.ts'
import { cardPdf } from './card-pdf.ts'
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
const toPng = async (cv: HTMLCanvasElement) => new Uint8Array(await (await new Promise<Blob>((r) => cv.toBlob((b) => r(b!), 'image/png'))).arrayBuffer())
const rgbOf = (cv: HTMLCanvasElement): Uint8Array => {
  const d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data, out = new Uint8Array((d.length / 4) * 3)
  for (let i = 0, j = 0; i < d.length; i += 4) { out[j++] = d[i]; out[j++] = d[i + 1]; out[j++] = d[i + 2] }
  return out
}

/** card/ 세 파일: 앞·뒤 PNG(재단 크기 300dpi)와 인쇄용 PDF 2쪽(재단 여백 3mm, 재단선 표시, 600dpi) */
export async function cardFiles(b: Brand, fonts: CardFonts, o: CardOpts): Promise<Files> {
  const faces = (['front', 'back'] as const).map((side) => layoutCard(b, side, o.size, o.info, fonts))
  const px = cardPx(o.size, 300), z = sizeSpec(o.size)
  const f: Files = {}
  f['card/card-front.png'] = await toPng(await svgCanvas(cardSVG(faces[0]), px.w, px.h))
  f['card/card-back.png'] = await toPng(await svgCanvas(cardSVG(faces[1]), px.w, px.h))
  const pw = mmToPx(z.w + 2 * BLEED, 600), ph = mmToPx(z.h + 2 * BLEED, 600)
  const pages = []
  for (const face of faces) pages.push({ w: pw, h: ph, rgb: rgbOf(await svgCanvas(cardSVG(face, { bleed: true }), pw, ph)) })
  f['card/card-print.pdf'] = cardPdf(pages, { trimW: z.w, trimH: z.h, bleed: BLEED })
  return f
}

/** 가이드 적용 예: 자리표시 글(「이름 · 직함」)로 그린 앞·뒤 */
export async function cardGuideImages(b: Brand, fonts: CardFonts, size: CardSize, placeholder: CardInfo = PLACEHOLDER_CARD): Promise<{ front: string; back: string }> {
  const z = sizeSpec(size), w = Math.round(z.w * 8), h = Math.round(z.h * 8)
  const [front, back] = await Promise.all((['front', 'back'] as const).map(async (side) => (await svgCanvas(cardSVG(layoutCard(b, side, size, placeholder, fonts)), w, h)).toDataURL('image/png')))
  return { front, back }
}
