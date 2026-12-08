// ED 편집기 화면 캡처(1440·390) -> out/m1-design/ED-*.png. shell-flow.mjs 와 같은 방식으로 상태를 만듦
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdirSync } from 'node:fs'

const OUT = 'out/m1-design'
mkdirSync(OUT, { recursive: true })
const server = await createServer({ server: { port: 4183, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = 'http://localhost:4183'
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = []
try {
  for (const [w, h, tag] of [[1440, 900, 'd'], [390, 844, 'm']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
    await ctx.addInitScript(() => localStorage.setItem('livery:ai', 'fake')) // M1 가짜 AI
    const page = await ctx.newPage()
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    const shot = (name) => page.screenshot({ path: `${OUT}/ED-${tag}-${name}.png` })
    const dock = async (name) => { if (tag === 'm') { await page.locator('.ev-dock button', { hasText: name }).click(); await page.waitForTimeout(450) } }
    await page.goto(`${base}/`); await page.getByText('심볼 제안 받기').waitFor()
    await page.fill('input[name=name]', 'Pellam'); await page.fill('input[name=line]', '물 주는 날을 놓치지 않는 식물 일지')
    await page.getByRole('button', { name: '심볼 제안 받기' }).click()
    await page.waitForURL(/\/b\//)
    await page.getByText(/제안 중 [1-3] \/ 6/).first().waitFor(); await page.waitForTimeout(300); await shot('1-proposing')
    await page.getByText(/6안 중 검사 탈락/).waitFor(); await page.waitForTimeout(500); await shot('2-partial-fail')
    await page.locator('.card:not(.failed) .ev-pick').first().click()
    await page.getByText('고른 안').waitFor(); await page.waitForTimeout(300)
    if (tag === 'm') await page.locator('.ev-scrim').click({ position: { x: 190, y: 20 } }); await page.waitForTimeout(500)
    await shot('3-picked-mark')
    await dock('심볼'); await shot('4-marks-sheet')
    if (tag === 'd') {
      await page.getByRole('button', { name: '변형 만들기' }).click(); await page.locator('.ap-ed-left section .card').first().waitFor(); await page.waitForTimeout(300); await shot('5-variants')
    } else {
      await page.getByRole('button', { name: '변형 만들기' }).click(); await page.locator('.ap-ed-left section .card').first().waitFor(); await page.waitForTimeout(300)
      await page.locator('.ev-scroll').first().evaluate((el) => el.scrollTo(0, 9999)); await shot('5-variants')
      await page.locator('.ev-scrim').click({ position: { x: 190, y: 20 } }); await page.waitForTimeout(500)
    }
    for (const [tab, wait, name] of [['앱 아이콘 3D', '.shot', '6-view-icon'], ['로고', '.ev-logos svg', '7-view-logo'], ['작은 크기', '.ev-smalls img', '8-view-small'], ['공유 카드', '.shot', '9-view-og'], ['홈 화면', '.ev-home', '10-view-home']]) {
      await page.getByRole('tab', { name: tab, exact: true }).click()
      if (tab === '앱 아이콘 3D') { await page.waitForTimeout(150); await shot('6a-view-icon-drawing') }
      await page.locator(wait).first().waitFor({ timeout: 90000 }); await page.waitForTimeout(500); await shot(name)
    }
    await page.getByRole('button', { name: '어두운 바탕' }).evaluate((b) => b.click()).catch(() => {})
    await page.getByRole('tab', { name: '로고', exact: true }).click(); await page.waitForTimeout(600); await shot('11-dark-logo')
    await page.getByRole('tab', { name: '앱 아이콘 3D', exact: true }).click(); await page.locator('.shot').waitFor({ timeout: 90000 })
    await dock('다듬기'); await shot('12-attr')
    await page.getByRole('tab', { name: '판', exact: true }).click(); await page.getByRole('button', { name: '판 저장' }).click(); await page.waitForTimeout(400); await shot('13-versions')
    await page.getByRole('tab', { name: '점검' }).click(); await page.waitForTimeout(300); await shot('14-checks-zero')
    await page.getByRole('tab', { name: '속성' }).click()
    const paper = await page.locator('input[type=color]').nth(3).inputValue()
    await page.locator('input[type=color]').nth(2).fill(paper)
    await page.getByRole('tab', { name: '점검' }).click(); await page.waitForTimeout(400); await shot('15-checks')
    await ctx.close()
  }
} finally {
  await browser.close(); await server.close()
}
console.log(errors.length ? `콘솔 오류: ${[...new Set(errors)].join(' | ')}` : '콘솔 오류 없음')
