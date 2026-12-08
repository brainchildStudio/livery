// L2 확인: 명함 보기 탭(빈 것·채운 것·크기별·넘침)·내보내기 시트·가이드 적용 예·킷 card/ 파일을 1440 과 390 폭으로 찍어 out/l2/ 에 저장
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { unzipSync } from 'fflate'

const OUT = 'out/l2'
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true })
const server = await createServer({ server: { port: 4297 }, logLevel: 'error' })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = [], log = []
try {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, acceptDownloads: true })
    await ctx.addInitScript(() => localStorage.setItem('livery:ai', 'fake'))
    const page = await ctx.newPage()
    page.on('pageerror', (e) => errors.push(`${w}: ${e}`))
    page.on('console', (m) => m.type() === 'error' && errors.push(`${w}: ${m.text()}`))
    let n = 0
    const shot = async (name, loc) => { await page.waitForTimeout(400); const path = `${OUT}/${w}-${String(++n).padStart(2, '0')}-${name}.png`; await (loc ?? page).screenshot({ path }); log.push(`${w} ${name}`) }

    await page.goto(`${base}/`); await page.getByText('심볼 제안 받기').first().waitFor()
    await page.fill('input[name=name]', 'Mochi'); await page.fill('input[name=line]', '말랑한 간식 가게')
    await page.getByRole('button', { name: '심볼 제안 받기' }).click(); await page.waitForURL(/\/b\//)
    await page.getByText('6안 중 검사 탈락 1').waitFor()
    await page.locator('.card:not(.failed) button', { hasText: '고르기' }).first().click(); await page.getByText('고른 안').waitFor()
    const id = new URL(page.url()).pathname.split('/')[2]

    await page.goto(`${base}/b/${id}?view=card`); await page.locator('[data-faces]').waitFor({ timeout: 30000 }); await shot('card-empty')
    const field = (label) => page.locator('.cd-form label', { hasText: new RegExp(`^${label}`) }).locator('input')
    await field('이름').fill('한소리'); await field('직함').fill('디자이너'); await field('전화').fill('010-1234-5678')
    await field('메일').fill('hello@mochi.example'); await field('웹 주소').fill('mochi.example')
    await shot('card-filled')
    await page.locator('.cd-check input').check(); await shot('card-safe-guide'); await page.locator('.cd-check input').uncheck()
    for (const [i, name] of [[1, 'size-85x55'], [2, 'size-3.5x2in'], [0, 'size-90x50']]) { await page.locator('.cd-sizes label').nth(i).click(); await shot(name) }
    await field('메일').fill('아주아주아주긴이메일주소아주아주아주긴이메일주소@mochi.example.com'); await shot('card-overflow-warn')
    await field('메일').fill('hello@mochi.example')
    await page.waitForTimeout(600) // 저장 대기

    await page.goto(`${base}/b/${id}/export`); await page.locator('.xs-parts').waitFor(); await page.waitForTimeout(500); await shot('export-sheet')
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 180000 }), page.getByRole('button', { name: 'zip 받기' }).click()])
    const zipPath = `${OUT}/${w}-kit.zip`; await dl.saveAs(zipPath)
    await page.getByText('받기 완료').waitFor(); await shot('export-done')
    const files = unzipSync(new Uint8Array(readFileSync(zipPath)))
    const cards = Object.keys(files).filter((p) => p.includes('/card/'))
    log.push(`${w} zip card files: ${cards.join(', ') || '없음'}`)
    for (const p of cards) writeFileSync(`${OUT}/${w}-kit-${p.split('/').pop()}`, files[p])

    await page.goto(`${base}/g/${id}`); await page.locator('#gdr-5').waitFor({ timeout: 60000 }); await page.waitForTimeout(800)
    await page.locator('#gdr-5').scrollIntoViewIfNeeded(); await shot('guide-apply', page.locator('#gdr-5'))
    await ctx.close()
  }
} finally { await browser.close(); await server.close() }
console.log(log.join('\n')); console.log(errors.length ? `콘솔 오류 ${errors.length}\n${errors.join('\n')}` : '콘솔 오류 없음')
