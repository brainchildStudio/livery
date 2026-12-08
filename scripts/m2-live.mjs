// M2 실측: 실제 claude CLI 로 브리지 -> 앱(헤드리스) -> propose 6안 -> AI 고치기(review)까지. 캡처는 out/m2/
// 호출을 최소로(propose 2~3회, review 1~2회). 사용: node scripts/m2-live.mjs [claude|codex] [모델]
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { createBridge } from '../bridge/index.mjs'

const agent = process.argv[2] ?? 'claude', model = process.argv[3] ?? (agent === 'claude' ? 'sonnet' : '')
const OUT = 'out/m2'
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true })
const calls = []
const { server: bridge, token } = createBridge({ origins: ['http://localhost:4195'], log: (m) => calls.push(m) })
await new Promise((r) => bridge.listen(8791, '127.0.0.1', r))
const vite = await createServer({ server: { port: 4195, strictPort: true }, logLevel: 'error' })
await vite.listen()
const base = 'http://localhost:4195'
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const report = { agent, model }, errors = []
const sec = (t0) => +((Date.now() - t0) / 1000).toFixed(1)
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await ctx.addInitScript(([a, m, t]) => { localStorage.setItem('livery:ai-agent', a); localStorage.setItem('livery:ai-model', m); localStorage.setItem('livery:bridge-token', t) }, [agent, model, token])
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

  await page.goto(`${base}/settings`); await page.locator('.st2-root[data-state=on]').waitFor({ timeout: 20000 })
  await page.screenshot({ path: `${OUT}/01-settings-on.png`, fullPage: true })
  report.settings = await page.locator('.st2-live').innerText()
  await page.goto(`${base}/`); await page.getByText('심볼 제안 받기').waitFor(); await page.waitForTimeout(800)
  report.banner = await page.locator('.lv-banner').count()
  await page.screenshot({ path: `${OUT}/02-home-connected.png` })

  await page.fill('input[name=name]', 'Mossgrain'); await page.fill('input[name=line]', '동네 빵집의 정기배송, 따뜻하고 단단한 느낌')
  const t0 = Date.now()
  await page.getByRole('button', { name: '심볼 제안 받기' }).click()
  await page.waitForURL(/\/b\//)
  await page.getByText(/제안 중 \d \/ 6/).first().waitFor({ timeout: 10000 }); await page.screenshot({ path: `${OUT}/03-proposing.png` })
  await page.locator('.ev-state b', { hasText: /6안|검사 탈락|제안 전/ }).first().waitFor({ timeout: 300000 })
  report.proposeSec = sec(t0)
  await page.waitForTimeout(500)
  report.cards = await page.locator('.ev-cards .ev-card:not(.slot)').count()
  report.failed = await page.locator('.ev-cards .ev-card.failed').count()
  report.failReasons = await page.locator('.ev-cards .ev-card.failed .ev-why').allInnerTexts()
  report.reasons = await page.locator('.ev-cards .ev-card .ev-reason').allInnerTexts()
  report.aiMsg = await page.locator('.ai2-note').allInnerTexts()
  await page.screenshot({ path: `${OUT}/04-proposals.png` })
  if (report.cards - report.failed > 0) {
    await page.locator('.card:not(.failed) button', { hasText: '고르기' }).first().click()
    await page.getByText('고른 안').waitFor(); await page.waitForTimeout(400)
    await page.screenshot({ path: `${OUT}/05-picked.png` })
    const t1 = Date.now()
    await page.locator('.ev-tools button', { hasText: 'AI 고치기' }).click()
    await page.getByText(/보여 주는 중 1 \/ 2/).waitFor({ timeout: 15000 }); await page.screenshot({ path: `${OUT}/06-reviewing.png` })
    await page.locator('.ev-tools button', { hasText: 'AI가 보는 중' }).waitFor({ state: 'detached', timeout: 400000 })
    report.reviewSec = sec(t1)
    await page.waitForTimeout(600)
    report.review = await page.locator('.ai2-log').allInnerTexts()
    report.reviewError = await page.locator('.ev-checks .ev-why').allInnerTexts()
    await page.screenshot({ path: `${OUT}/07-review-done.png` })
    await page.getByRole('tab', { name: '판', exact: true }).click(); await page.waitForTimeout(300)
    await page.screenshot({ path: `${OUT}/08-versions.png` })
  }
} catch (e) { report.fail = String(e); }
finally {
  report.bridgeCalls = calls; report.errors = errors
  writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
  await browser.close(); await vite.close(); bridge.close()
}
