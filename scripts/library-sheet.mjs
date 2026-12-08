// 분류별 접촉 시트 PNG(평면 검정, 흰 바탕, 큰 것 + 32px + 16px) -> out/library/<분류>.png. node scripts/library-sheet.mjs
import { readFileSync, readdirSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { symbolSVG } from '../src/engine/stroke.ts'
const dir = new URL('../src/library/marks/', import.meta.url)
mkdirSync(new URL('../out/library/', import.meta.url), { recursive: true })
const b = await chromium.launch({ headless: true })
const p = await b.newPage({ viewport: { width: 1100, height: 600 }, deviceScaleFactor: 2 })
for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
  const arr = JSON.parse(readFileSync(new URL(f, dir), 'utf8'))
  const cells = arr.map((m) => {
    const svg = (px) => symbolSVG(m.strokes, { color: '#000', size: px, pad: 4, cap: 'butt', join: 'miter' })
    return `<div class="c">${svg(150)}<div class="s">${svg(32)}${svg(16)}</div><b>${m.id}</b> ${m.name.en}<br><i>${m.name.ko} · ${m.look.join(',')}</i></div>`
  }).join('')
  await p.setContent(`<body style="margin:0;background:#fff;font:12px system-ui;padding:16px;width:1068px"><style>.c{display:inline-block;width:200px;margin:0 8px 18px 0;vertical-align:top}.s{display:inline-block;margin-left:10px;vertical-align:bottom}.s svg{display:block;margin-bottom:6px}svg{background:#fff;outline:1px solid #eee}</style>${cells}</body>`)
  await p.screenshot({ path: new URL(`../out/library/${f.replace('.json', '.png')}`, import.meta.url).pathname, fullPage: true })
}
await b.close()
console.log('시트 out/library/')
