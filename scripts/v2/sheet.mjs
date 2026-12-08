// 임시: out/v2/sheet.png 를 만든다. `node scripts/v2/sheet.mjs`
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdirSync } from 'node:fs'
mkdirSync('out/v2', { recursive: true })
const server = await createServer({ server: { port: 4181, strictPort: true }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 2000, height: 1200 } })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto('http://localhost:4181/scripts/v2/sheet.html', { waitUntil: 'commit', timeout: 60000 })
  await page.waitForFunction(() => window.done, null, { timeout: 280000 })
  console.log(JSON.stringify(await page.evaluate(() => window.done)))
  await page.screenshot({ path: 'out/v2/sheet.png', fullPage: true })
} catch (e) { console.log('실패', String(e).slice(0, 200), errors.slice(0, 5)) } finally { await browser.close(); await server.close() }
console.log(errors.length ? '오류: ' + [...new Set(errors)].join(' | ') : '콘솔 오류 없음')
