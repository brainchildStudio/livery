// `node scripts/compare/run.mjs` -> out/kiln-3d-compare.png, out/kiln-3d-materials.png, out/kiln-3d-small.png (헤드리스 swiftshader)
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const KILN = process.env.KILN_ICON // 비교할 옛 아이콘(webp) 경로. 예: KILN_ICON=./icon.webp node scripts/compare/run.mjs
if (!KILN) throw new Error('KILN_ICON 환경변수에 비교용 webp 경로를 넣어야 함')
mkdirSync('out', { recursive: true })
const server = await createServer({ server: { port: 4181, strictPort: true }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto('http://localhost:4181/compare3d.html', { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.draw === 'function')
  const ids = await page.evaluate(() => window.ids())
  const draw = (w, id, s, f) => page.evaluate(([w, id, s, f]) => window.draw(w, id, s, f), [w, id, s, f])
  const kiln = 'data:image/webp;base64,' + readFileSync(KILN).toString('base64')
  const T = { old: 0, new: 0 }
  const rows = [], small = [], mats = []
  for (const id of ids) {
    const o = await draw('old', id, 1024), n = await draw('new', id, 1024), v1 = await draw('v1', id, 1024)
    T.old += o.ms; T.new += n.ms
    const o180 = await draw('old', id, 180), n180 = await draw('new', id, 180), o64 = await draw('old', id, 64), n64 = await draw('new', id, 64)
    rows.push(`<div class="r"><h3>${id}</h3><figure><img src="${o.url}"><figcaption>지금</figcaption></figure><figure><img src="${v1.url}"><figcaption>새 결 v1</figcaption></figure><figure><img src="${n.url}"><figcaption>새 결 v2</figcaption></figure><figure><img src="${kiln}"><figcaption>킬른 기준</figcaption></figure></div>`)
    small.push(`<div class="r"><h3>${id}</h3><figure><img src="${o180.url}" width=180><figcaption>지금 180</figcaption></figure><figure><img src="${n180.url}" width=180><figcaption>새 결 180</figcaption></figure><figure><img src="${o64.url}" width=64><figcaption>지금 64</figcaption></figure><figure><img src="${n64.url}" width=64><figcaption>새 결 64</figcaption></figure></div>`)
  }
  for (const id of ids.slice(0, 3)) {
    const cells = []
    for (const w of ['old', 'new']) for (const f of ['clay', 'glass', 'glaze', 'satin']) cells.push(`<figure><img src="${(await draw(w, id, 360, f)).url}" width=240><figcaption>${w === 'old' ? '지금' : '새 결'} ${f}</figcaption></figure>`)
    mats.push(`<div class="r"><h3>${id}</h3><div class="g">${cells.join('')}</div></div>`)
  }
  const css = `<style>body{margin:0;background:#0b0a09;color:#f4f1ec;font:14px sans-serif;padding:20px}.r{display:flex;gap:16px;align-items:center;margin-bottom:12px}h3{width:90px;margin:0;font-size:16px}figure{margin:0}img{display:block;border-radius:0}figcaption{color:#9a948c;margin-top:4px;font-size:12px}.g{display:grid;grid-template-columns:repeat(4,240px);gap:8px}.r figure img{width:290px}.r figure img[width]{width:auto}</style>`
  const shot = async (name, body, w) => { const p = await browser.newPage({ viewport: { width: w, height: 400 } }); await p.setContent(css + body); await p.waitForTimeout(500); await p.screenshot({ path: `out/${name}.png`, fullPage: true }); await p.close() }
  await shot('kiln-3d-compare', rows.join(''), 1280)
  await shot('kiln-3d-small', small.join(''), 1000)
  await shot('kiln-3d-materials', mats.join(''), 1100)
  console.log(`1024px 아이콘 평균: 지금 ${(T.old / ids.length / 1000).toFixed(2)}초, 새 결 ${(T.new / ids.length / 1000).toFixed(2)}초 (${ids.length}개)`)
} finally { await browser.close(); await server.close() }
console.log(errors.length ? '오류: ' + errors.join(' | ') : '콘솔 오류 없음')
