// M0: 손으로 쓴 획 JSON 샘플 3개로 브랜드 킷 zip 을 만든다. `pnpm kit:sample` -> out/
// 같은 킷 코드(src/engine)를 헤드리스 크롬(WebGL: swiftshader)에서 돌려 파일을 뽑고, 가이드 PDF 와 zip 은 여기서 붙인다.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { SAMPLES } from '../src/engine/brand.ts'
import { SAMPLES_V2 } from '../src/engine/samples-v2.ts'
import { kitPaths, kitRoot } from '../src/engine/files.ts'
import { zipKit, zipList } from '../src/engine/zip.ts'

const OUT = process.env.KIT_OUT ?? 'out'
const only = process.argv[2]
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true })

const server = await createServer({ server: { port: 4180, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = 'http://localhost:4180'
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = []
const summary = []
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(`${base}/kit.html`, { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.buildKit === 'function')
  for (const brand of [...SAMPLES, ...SAMPLES_V2].filter((s) => !only || s.slug === only)) {
    const t0 = Date.now()
    const raw = await page.evaluate((slug) => window.buildKit(slug), brand.slug)
    const files = {}
    let pdfHtml = ''
    for (const [k, v] of Object.entries(raw)) {
      if (k === '__guide-pdf.html') { pdfHtml = v.t; continue }
      files[k] = v.t ?? new Uint8Array(Buffer.from(v.b, 'base64'))
    }
    // PDF: 같은 출처에서 글꼴을 불러온 채로 인쇄
    const pdf = await browser.newPage({ viewport: { width: 1200, height: 800 } })
    await pdf.goto(`${base}/kit.html`, { waitUntil: 'load' })
    await pdf.setContent(pdfHtml, { waitUntil: 'load' })
    await pdf.evaluate(() => document.fonts.ready)
    files['guide/brand-guide.pdf'] = new Uint8Array(await pdf.pdf({ width: '1200px', height: '800px', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } }))
    await pdf.close()
    const root = kitRoot(brand)
    for (const [p, v] of Object.entries(files)) {
      const dst = join(OUT, root, p); mkdirSync(dirname(dst), { recursive: true }); writeFileSync(dst, v)
    }
    writeFileSync(join(OUT, `${root}-materials.png`), Buffer.from((await page.evaluate((slug) => window.materialStrip(slug), brand.slug)).split(',')[1], 'base64')) // 재질 4종 시험 카드
    const zip = zipKit(root, files)
    writeFileSync(join(OUT, `${root}.zip`), zip)
    const have = new Set(zipList(zip).map((p) => p.slice(root.length + 1)))
    const missing = kitPaths(true).filter((p) => !have.has(p))
    summary.push(`${brand.name}: ${have.size}개 파일, ${(zip.length / 1024).toFixed(0)}KB, ${((Date.now() - t0) / 1000).toFixed(1)}초, 빠진 것 ${missing.length ? missing.join(', ') : '없음'}`)
  }
} finally {
  await browser.close()
  await server.close()
}
console.log(summary.join('\n'))
console.log(errors.length ? `콘솔 오류: ${[...new Set(errors)].join(' | ')}` : '콘솔 오류 없음')
