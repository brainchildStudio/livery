import { chromium } from 'playwright-core'
import { createServer } from 'vite'
const server = await createServer({ root: new URL('..', import.meta.url).pathname, server: { port: 4191, strictPort: true }, logLevel: 'error' })
await server.listen()
const b = await chromium.launch({ headless: true, args: ['--mute-audio','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] })
const O = new URL('../out/m1-design', import.meta.url).pathname
const errs = []
for (const [w, h, tag] of [[1440, 900, 'd'], [390, 844, 'm']]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: tag === 'm' ? 2 : 1 })
  await ctx.addInitScript(() => localStorage.setItem('livery:ai', 'fake')) // M1 가짜 AI
  const p = await ctx.newPage()
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  const settle = async () => { await p.waitForFunction(() => document.querySelectorAll('.lv-home img').length >= 3, null, { timeout: 90000 }).catch(() => {}); await p.waitForTimeout(800) }
  await p.goto('http://localhost:4191/'); await p.getByText('심볼 제안 받기').waitFor(); await settle()
  await p.screenshot({ path: `${O}/HM-first-${w}.png`, fullPage: true })
  await p.fill('input[name=name]', 'Mossgrain'); await p.fill('input[name=line]', '동네 빵집의 정기배송, 따뜻하고 단단한 느낌')
  await p.locator('.lv-thumbs button').nth(1).click(); await settle()
  await p.screenshot({ path: `${O}/HM-typing-${w}.png`, fullPage: true })
  for (const i of [0, 1]) { await p.goto('http://localhost:4191/'); await p.locator('.lv-open').waitFor(); await p.locator('.lv-thumbs button').nth(i).click(); await p.locator('.lv-open').click(); await p.waitForURL(/\/b\//) }
  await p.goto('http://localhost:4191/'); await p.locator('.lv-list a').first().waitFor(); await settle(); await p.waitForTimeout(6000)
  await p.screenshot({ path: `${O}/HM-list-${w}.png`, fullPage: true })
  await p.goto('http://localhost:4191/?ai=off'); await p.locator('.lv-banner').waitFor(); await settle()
  await p.screenshot({ path: `${O}/HM-noai-${w}.png`, fullPage: true })
  console.log(w, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth))
  await ctx.close()
}
console.log(errs); await b.close(); await server.close()
