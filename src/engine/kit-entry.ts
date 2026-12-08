// 헤드리스 크롬에서 같은 킷 코드를 돌리기 위한 진입점(scripts/kit-sample.mjs 가 부름)
import { SAMPLES } from './brand.ts'
import { SAMPLES_V2 } from './samples-v2.ts'
const ALL = [...SAMPLES, ...SAMPLES_V2]
import { buildKit, materialStrip } from './kit.ts'

const geistSans = new URL('../../node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2', import.meta.url).href
const geistMono = new URL('../../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2', import.meta.url).href
const pretendard = new URL('../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2', import.meta.url).href

const cardUrls = [
  new URL('../../node_modules/geist/dist/fonts/geist-sans/Geist-Bold.ttf', import.meta.url).href,
  new URL('../../node_modules/geist/dist/fonts/geist-sans/Geist-Regular.ttf', import.meta.url).href,
  new URL('../../node_modules/pretendard/dist/public/static/Pretendard-Bold.otf', import.meta.url).href,
  new URL('../../node_modules/pretendard/dist/public/static/Pretendard-Regular.otf', import.meta.url).href,
]
const geistSemiBold = new URL('../../node_modules/geist/dist/fonts/geist-sans/Geist-SemiBold.ttf', import.meta.url).href

const fontCss = `@font-face{font-family:'Geist';src:url('${geistSans}') format('woff2');font-weight:100 900}
@font-face{font-family:'Geist Mono';src:url('${geistMono}') format('woff2');font-weight:100 900}
@font-face{font-family:'Pretendard';src:url('${pretendard}') format('woff2');font-weight:45 920}`
const st = document.createElement('style'); st.textContent = fontCss; document.head.append(st)

const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s) }

declare global { interface Window { buildKit: (slug: string, withCard?: boolean) => Promise<Record<string, { t?: string; b?: string }>>; materialStrip: (slug: string) => string; fontCss: string } }
window.fontCss = fontCss
window.buildKit = async (slug, withCard = true) => {
  const brand = ALL.find((s) => s.slug === slug)
  if (!brand) throw new Error('샘플 없음: ' + slug)
  const [geistBold, geistRegular, pretendardBold, pretendardRegular] = await Promise.all(cardUrls.map(async (u) => (await fetch(u)).arrayBuffer()))
  const card = withCard ? { info: { name: '한소리', role: brand.field, phone: '010-0000-0000', email: 'hello@example.com', web: 'example.com' }, size: '90x50' as const } : undefined
  const files = await buildKit(brand, fontCss, await (await fetch(geistSemiBold)).arrayBuffer(), undefined, { fonts: { geistBold, geistRegular, pretendardBold, pretendardRegular }, card })
  return Object.fromEntries(Object.entries(files).map(([k, v]) => [k, typeof v === 'string' ? { t: v } : { b: b64(v) }]))
}
window.materialStrip = (slug) => {
  const brand = ALL.find((s) => s.slug === slug)
  if (!brand) throw new Error('샘플 없음: ' + slug)
  return materialStrip(brand).toDataURL('image/png')
}
