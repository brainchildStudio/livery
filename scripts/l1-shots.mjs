// L1 확인: 글자 세 종류·올리기(받음·거절)·종류별 3D·작은 크기·공유 카드를 1440 과 390 폭으로 찍어 out/l1/ 에 저장
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'

const OUT = 'out/l1', FIX = 'out/l1/fixtures'
rmSync(OUT, { recursive: true, force: true }); mkdirSync(FIX, { recursive: true })
const good = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M8 56V8l24 28L56 8v48h-9V30L32 52 17 30v26z" fill="#e33"/><circle cx="32" cy="14" r="5" fill="#fff"/></svg>'
const withText = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><text x="4" y="40" font-size="30">Hi</text><path d="M0 0h8v8z"/></svg>'
const evil = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" onload="alert(1)"><script>alert(1)</script><image href="http://evil.example/x.png" width="9" height="9"/><path d="M10 54V10h12l10 24 10-24h12v44h-9V28L32 54 19 28v26z" fill="#09f"/></svg>'
const big = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M0 0h8v8z"/><!--${'x'.repeat(210000)}--></svg>`
for (const [n, s] of Object.entries({ good, withText, evil, big })) writeFileSync(`${FIX}/${n}.svg`, s)

const server = await createServer({ server: { port: 4296 }, logLevel: 'error' })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = [], log = []
try {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } })
    await ctx.addInitScript(() => localStorage.setItem('livery:ai', 'fake'))
    const page = await ctx.newPage()
    page.on('pageerror', (e) => errors.push(`${w}: ${e}`))
    page.on('console', (m) => m.type() === 'error' && errors.push(`${w}: ${m.text()}`))
    let n = 0
    const shot = async (name) => { await page.waitForTimeout(350); await page.screenshot({ path: `${OUT}/${w}-${String(++n).padStart(2, '0')}-${name}.png` }); log.push(`${w} ${name}`) }
    const wide = w > 860
    const openMarks = async () => { if (!wide && !(await page.locator('.ap-ed-left').first().isVisible())) await page.locator('.ev-dock button', { hasText: '심볼' }).click() }
    const closeSheet = async () => { if (!wide && (await page.locator('.ev-scrim').count())) await page.locator('.ev-scrim').click({ position: { x: 195, y: 24 } }) }
    const view = async (tab, wait) => { await closeSheet(); await page.getByRole('tab', { name: tab, exact: true }).click(); await page.locator(wait).first().waitFor({ timeout: 90000 }); await page.waitForTimeout(wait === 'img.shot' ? 2500 : 300) }

    await page.goto(`${base}/`); await page.getByText('심볼 제안 받기').first().waitFor()
    await page.fill('input[name=name]', 'Mochi'); await page.fill('input[name=line]', '말랑한 간식 가게')
    await page.getByRole('button', { name: '심볼 제안 받기' }).click(); await page.waitForURL(/\/b\//)
    await page.getByText('6안 중 검사 탈락 1').waitFor()
    await page.locator('.card:not(.failed) button', { hasText: '고르기' }).first().click(); await page.getByText('고른 안').waitFor()
    await openMarks()
    await page.getByRole('tab', { name: '글자', exact: true }).click()
    const kind = async (name) => { await page.locator('.sy-tab .ev-seg button', { hasText: name }).first().click(); await page.waitForTimeout(500) }
    const text = async (v) => { await page.locator('.sy-input').fill(v); await page.waitForTimeout(500) }
    const glyphShots = async (tag) => {
      await closeSheet(); await view('심볼', '.ev-mark svg'); await openMarks(); await shot(`glyph-${tag}`)
    }
    await kind('모노그램'); await text('M'); await glyphShots('monogram')
    await kind('엠블럼'); await text('MO'); await glyphShots('emblem')
    await kind('워드마크'); await text('Mochi'); await glyphShots('wordmark')
    await text('모찌'); await page.locator('.sy-tab .ev-seg button', { hasText: 'Geist' }).click(); await page.waitForTimeout(1500); await glyphShots('wordmark-korean')

    // 올리기
    await openMarks(); await page.getByRole('tab', { name: '올리기', exact: true }).click()
    const up = async (f, name) => { await page.locator('.sy-drop input').setInputFiles(`${FIX}/${f}.svg`); await page.waitForTimeout(700); await shot(name) }
    await up('good', 'upload-accepted')
    await up('evil', 'upload-cleaned')
    await up('withText', 'upload-rejected-text')
    await up('big', 'upload-rejected-size')
    await up('good', 'upload-accepted-again')

    // 종류마다 3D·작은 크기·공유 카드
    const kinds = [['mono', async () => { await openMarks(); await page.getByRole('tab', { name: '글자', exact: true }).click(); await kind('모노그램'); await text('M') }],
      ['emblem', async () => { await kind('엠블럼'); await text('MO') }],
      ['wordmark', async () => { await kind('워드마크'); await text('Mochi') }],
      ['svg', async () => { await page.getByRole('tab', { name: '올리기', exact: true }).click(); await page.locator('.sy-drop input').setInputFiles(`${FIX}/good.svg`); await page.waitForTimeout(700) }]]
    for (const [k, set] of kinds) {
      await set(); await closeSheet()
      await view('앱 아이콘 3D', 'img.shot'); await shot(`3d-${k}`)
      if (wide || k === 'wordmark') { await view('작은 크기', '.ev-smalls img'); await shot(`small-${k}`) }
      if (wide) { await view('공유 카드', 'img.shot'); await shot(`og-${k}`); await view('로고', '.ev-logos svg'); await shot(`logo-${k}`) }
      await openMarks()
      await page.getByRole('tab', { name: k === 'svg' ? '올리기' : '글자', exact: true }).click().catch(() => {})
    }
    await ctx.close()
  }
} finally { await browser.close(); await server.close() }
console.log(log.join('\n')); console.log(errors.length ? `콘솔 오류 ${errors.length}\n${errors.join('\n')}` : '콘솔 오류 없음')
