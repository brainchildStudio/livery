// 랜딩용 편집기 캡처: 예시 Pellam 을 열어 가짜 어댑터로 6안을 받고 하나 고른 뒤 3D 아이콘 보기를 찍음. 1440·390 x 영어·한국어
// -> landing/img/editor.png, editor-m.png (영어), editor-ko.png, editor-m-ko.png (한국어)
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const OUT = 'landing/img'
const server = await createServer({ server: { port: 4184, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = 'http://localhost:4184'
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = []
try {
  for (const lang of ['en', 'ko']) {
    const sfx = lang === 'ko' ? '-ko' : ''
    for (const [w, h, name] of [[1440, 900, 'editor'], [390, 844, 'editor-m']]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
      await ctx.addInitScript((l) => { localStorage.setItem('livery:ai', 'fake'); localStorage.setItem('livery:lang', l) }, lang)
      const page = await ctx.newPage()
      page.on('pageerror', (e) => errors.push(String(e)))
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
      await page.goto(`${base}/`)
      await page.getByRole('tab', { name: 'Pellam', exact: true }).click()
      await page.locator('[data-sample=pellam]').click()
      await page.waitForURL(/\/b\//)
      if (w < 700) await page.locator('.ev-dock button').first().click() // 모바일은 심볼 시트를 열어 6안을 채움
      await page.locator('.ap-ed-left .ev-main').last().click() // 다시 제안
      await page.locator('.ev-pick').nth(4).waitFor({ timeout: 20000 }).catch(async (e) => { await page.screenshot({ path: 'out/landing-debug.png' }); throw e })
      await page.locator('.ev-pick').nth(1).click()
      if (w < 700) await page.locator('.ev-dock button').first().click()
      await page.getByRole('tab', { name: lang === 'ko' ? '앱 아이콘 3D' : '3D app icon', exact: true }).click()
      await page.locator('img.shot').first().waitFor({ timeout: 90000 })
      await page.waitForTimeout(1200)
      await page.screenshot({ path: `${OUT}/${name}${sfx}.png` })
      await ctx.close()
    }
  }
} finally {
  await browser.close(); await server.close()
}
console.log(errors.length ? `콘솔 오류: ${[...new Set(errors)].join(' | ')}` : '콘솔 오류 없음')
