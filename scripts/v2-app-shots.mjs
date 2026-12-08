// v2(면 마크) 브랜드로 편집기를 끝까지 보는 캡처(1440·390) -> out/v2-app/. 가짜 AI 6안 중 둘째(면)를 골라 보기 탭을 돎
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdirSync } from 'node:fs'

const OUT = 'out/v2-app'
mkdirSync(OUT, { recursive: true })
const server = await createServer({ server: { port: 4186, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = 'http://localhost:4186'
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = []
try {
  for (const [w, h, tag] of [[1440, 900, 'd'], [390, 844, 'm']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
    await ctx.addInitScript(() => localStorage.setItem('livery:ai', 'fake'))
    const page = await ctx.newPage()
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    const shot = (name) => page.screenshot({ path: `${OUT}/${tag}-${name}.png` })
    await page.goto(`${base}/`); await page.getByText('심볼 제안 받기').waitFor()
    await page.fill('input[name=name]', 'Fennel'); await page.fill('input[name=line]', '네 방향으로 자라는 허브를 한 상자에 담는 정원 키트')
    await page.getByRole('button', { name: '심볼 제안 받기' }).click()
    await page.waitForURL(/\/b\//)
    await page.getByText(/6안 중 검사 탈락/).waitFor(); await page.waitForTimeout(500); await shot('1-proposals')
    await page.locator('.card:not(.failed) .ev-pick').nth(1).click()
    await page.getByText('고른 안').waitFor(); await page.waitForTimeout(300)
    if (tag === 'm') { await page.locator('.ev-scrim').click({ position: { x: 190, y: 20 } }); await page.waitForTimeout(500) }
    await shot('2-picked')
    for (const [tab, wait, name] of [['앱 아이콘 3D', 'img.shot', '3-icon-3d'], ['로고', '.ev-logos svg', '4-logo'], ['작은 크기', '.ev-smalls img', '5-small'], ['공유 카드', 'img.shot', '6-og'], ['홈 화면', '.ev-home', '7-home']]) {
      if (tag === 'm') await page.locator('.ev-dock button', { hasText: '심볼' }).first().waitFor()
      await page.getByRole('tab', { name: tab, exact: true }).click(); await page.locator(wait).first().waitFor({ timeout: 90000 }); await page.waitForTimeout(500); await shot(name)
    }
    if (tag === 'd') { await page.getByRole('tab', { name: '점검' }).click(); await page.waitForTimeout(400); await shot('8-checks') }
    await ctx.close()
  }
} catch (e) { console.error(e); process.exitCode = 1 } finally {
  await browser.close(); await server.close()
  console.log(errors.length ? `콘솔 오류 ${errors.length}: ${errors.slice(0, 3).join(' | ')}` : '콘솔 오류 없음')
}
