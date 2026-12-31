// 킷 안의 글자 파일(색·글꼴·brand.json·README)과 파일 목록
import { DARK, FONTS, type Brand } from './brand.ts'
import { contrastRows } from './guide.ts'
import { markBox, SW, validateMark } from './stroke.ts'
import { markReport } from './mark-check.ts'
import { strokesOf, type MarkSrc } from './mark.ts'
import { inkOf } from './glyph.ts'
import { BLEED, sizeSpec, type CardSize } from './card.ts'

/** plan 5절 구조. 이름이 같은 폴더 아래에 이 경로들이 모두 있어야 킷이 끝난 것 */
/** withCard 면 명함 세 파일(card/)을 더함. 명함은 사람 정보를 넣은 경우에만 */
export function kitPaths(withCard = false): string[] {
  const lock = ['horizontal', 'vertical'].flatMap((o) => ['light', 'dark'].flatMap((t) => [`logo/lockup-${o}-${t}.svg`, `logo/lockup-${o}-${t}.png`]))
  return [
    'symbol/symbol.svg', 'symbol/symbol-mono-black.svg', 'symbol/symbol-mono-white.svg', 'symbol/symbol-1024.png',
    ...lock,
    'app-icon/ios-1024.png', 'app-icon/android-512.png', 'app-icon/adaptive-foreground-432.png', 'app-icon/adaptive-background-432.png', 'app-icon/3d-1024.png', 'app-icon/3d-512.png',
    'web/favicon.svg', 'web/favicon-16.png', 'web/favicon-32.png', 'web/apple-touch-180.png', 'web/og-1200x630.png', 'web/header-mark.svg', 'web/header-mark.png',
    'color/palette.json', 'color/palette.css', 'color/palette.png',
    'type/fonts.json', 'type/fonts.txt',
    'guide/brand-guide.html', 'guide/brand-guide.pdf',
    'brand.json', 'README.txt',
    ...(withCard ? ['card/card-front.png', 'card/card-back.png', 'card/card-print.pdf'] : []),
  ]
}
export const kitRoot = (b: Brand) => `${b.slug}-brand-kit`
/** zip 안 폴더 이름. macOS 의 unzip 은 ASCII 밖 경로를 풀지 못해, 한글 이름은 zip 파일 이름에만 남김 */
export const kitFolder = (b: Brand) => (/^[!-~]+$/.test(b.slug) ? kitRoot(b) : 'brand-kit')

export function paletteJSON(b: Brand): string {
  const c = b.colors
  return JSON.stringify({
    roles: { primary: c.primary, secondary: c.secondary, ink: c.ink, paper: c.paper, dark: DARK },
    contrast: contrastRows(b).map(({ pair, ratio, level }) => ({ pair, ratio, level })),
    ratio: { dark: 60, paper: 20, primary: 15, secondary: 5 },
  }, null, 2) + '\n'
}

export function paletteCSS(b: Brand): string {
  const c = b.colors
  return `:root {\n  --${b.slug}-primary: ${c.primary};\n  --${b.slug}-secondary: ${c.secondary};\n  --${b.slug}-ink: ${c.ink};\n  --${b.slug}-paper: ${c.paper};\n  --${b.slug}-dark: ${DARK};\n}\n`
}

export function fontsJSON(b: Brand): string {
  const f = (id: string) => ({ ...FONTS[id], bundled: false })
  return JSON.stringify({ head: f(b.type.head), body: f(b.type.body), note: '글꼴 파일은 넣지 않음. url에서 내려받아 사용' }, null, 2) + '\n'
}

export function fontsTxt(b: Brand): string {
  const row = (role: string, id: string) => { const f = FONTS[id]; return `${role}: ${f.family}\n  굵기: ${f.weights}\n  라이선스: ${f.license}\n  내려받기: ${f.url}\n` }
  return `${row('제목', b.type.head)}\n${row('본문', b.type.body)}\n글꼴 파일은 킷에 넣지 않음. 위 주소에서 내려받아 사용\n`
}

/** brand.json 의 symbol 정의. 획은 좌표 그대로, 글자는 문구와 글꼴, 올린 SVG 는 파일 이름만(원본은 symbol/symbol.svg) */
function symbolDef(m: MarkSrc): Record<string, unknown> {
  if (m.kind === 'strokes') return { grid: 56, strokeWidth: SW, cap: 'butt', join: 'miter', box: markBox(m.strokes), strokes: m.strokes, reason: m.reason }
  if (m.kind === 'shapes') { const { kind: _k, ...v2 } = m; return { kind: 'shapes', grid: 56, mark: v2, reason: m.reason } }
  if (m.kind === 'svg') return { kind: 'svg', grid: 56, name: m.name }
  return { kind: m.kind, grid: 56, text: m.text, font: m.font, ...(m.kind === 'emblem' ? { ring: m.ring } : {}), box: inkOf(m).box }
}

/** AI 도구(Claude Code, Cursor 등)가 읽는 브랜드 정의 */
/** card 는 명함 규격만(사람 정보는 어디에도 넣지 않음) */
export function brandJSON(b: Brand, card?: CardSize): string {
  const c = b.colors, sk = strokesOf(b.mark), rep = sk ? validateMark(sk.strokes) : null, mr = sk ? null : markReport(b.mark)
  return JSON.stringify({
    name: b.name, line: b.line, field: b.field, mood: b.mood,
    colors: { primary: c.primary, secondary: c.secondary, ink: c.ink, paper: c.paper, dark: DARK },
    typography: { head: b.type.head, body: b.type.body, license: 'SIL OFL 1.1' },
    symbol: {
      ...symbolDef(b.mark),
      files: { color: 'symbol/symbol.svg', black: 'symbol/symbol-mono-black.svg', white: 'symbol/symbol-mono-white.svg', png: 'symbol/symbol-1024.png' },
    },
    logo: { horizontal: 'logo/lockup-horizontal-light.svg', vertical: 'logo/lockup-vertical-light.svg', darkVariants: 'logo/lockup-*-dark.svg' },
    appIcon: { ios: 'app-icon/ios-1024.png', android: 'app-icon/android-512.png', threeD: 'app-icon/3d-1024.png', finish: b.finish },
    web: { favicon: 'web/favicon.svg', og: 'web/og-1200x630.png', headerMark: 'web/header-mark.svg' },
    ...(card ? { card: { size: card, trimMm: [sizeSpec(card).w, sizeSpec(card).h], bleedMm: BLEED, files: ['card/card-front.png', 'card/card-back.png', 'card/card-print.pdf'] } } : {}),
    minSize: { symbolPx: 16, lockupPx: 96 },
    contrast: Object.fromEntries(contrastRows(b).map((r) => [r.pair, r.ratio])),
    checks: rep ? { ok: rep.ok, warnings: rep.warnings.map((w) => w.message), errors: rep.errors.map((e) => e.message) } : { ok: !mr!.errors.length, warnings: mr!.warnings, errors: mr!.errors },
    dont: ['심볼 비율 바꾸기', '정해진 색 밖의 색 쓰기', '그림자·광택 덧붙이기', '심볼 돌리거나 뒤집기', '16px 보다 작게 쓰기'],
    forAI: `${b.name} 의 화면을 만들 때 colors 와 typography 만 쓰고, 심볼은 symbol.files 의 파일을 그대로 가져다 씀. 심볼을 다시 그리지 않음.`,
    generator: 'Livery',
  }, null, 2) + '\n'
}

export function readme(b: Brand, withCard = false, nameFont: 'Geist' | 'Pretendard' = 'Geist'): string {
  return `${b.name} 브랜드 킷
${b.line}

폴더
- symbol/    심볼 SVG(색, 단색 검정·흰색)와 1024px PNG
- logo/      심볼과 이름을 묶은 로고, 가로·세로, 밝은 바탕용(light)·어두운 바탕용(dark)
- app-icon/  iOS 1024, 안드로이드 512, 적응형 아이콘 전경·배경 432, 3D 아이콘 1024·512
- web/       파비콘, apple-touch-icon, 공유 카드(OG) 1200x630, 헤더 마크
- color/     팔레트 JSON·CSS·PNG
- type/      글꼴 이름과 라이선스 주소. 글꼴 파일은 넣지 않음
- guide/     brand-guide.html(웹). PDF 는 브라우저의 인쇄에서 저장
${withCard ? '- card/      명함 앞·뒤 PNG(재단 크기 300dpi), card-print.pdf(앞·뒤 2쪽, 재단 여백 3mm, 재단선 표시). 화면 색(RGB) 그대로라 인쇄 색이 조금 다를 수 있음\n' : ''}- brand.json AI 도구용 브랜드 정의. Claude Code·Cursor 프로젝트에 넣어 두면 이후 화면이 브랜드를 따름

쓸 때
- 로고 SVG 의 글자는 ${nameFont} 윤곽선. 글꼴이 없는 환경에서도 같은 모양
- 파비콘은 web/favicon.svg를 먼저 쓰고, 오래된 브라우저용으로 favicon-32.png 추가
- 심볼은 늘이거나 색을 바꾸거나 그림자를 얹지 않음. 자세한 내용은 guide/brand-guide.html

${b.mark.kind === 'strokes' ? 'Livery로 만든 킷. 심볼은 선과 원호 좌표(brand.json 의 symbol.strokes)로 정의되어 크기가 달라도 모양이 같음' : b.mark.kind === 'shapes' ? 'Livery로 만든 킷. 심볼은 채운 면의 좌표(brand.json 의 symbol.mark)로 정의되어 크기가 달라도 모양이 같음' : b.mark.kind === 'svg' ? 'Livery로 만든 킷. 심볼은 올린 SVG 파일(symbol/symbol.svg)이 원본' : 'Livery로 만든 킷. 심볼은 글자 윤곽선(symbol/symbol.svg)이 원본이고 brand.json 의 symbol.text·font 로 다시 만들 수 있음'}
`
}
