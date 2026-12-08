// M1 1단계: 앱 뼈대 흐름을 헤드리스 크롬으로 끝까지 돌리고 단계별 캡처를 out/m1-shell/ 에 저장
// 홈 -> 새 브랜드 -> 6안(제안 중·일부 실패) -> 고르기 -> 보기 탭 6개 -> 속성 -> 변형 -> 판 -> 내보내기(zip) -> 가이드 -> 예시
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'

const OUT = 'out/m1-shell'
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true })
const server = await createServer({ server: { port: 4182, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = 'http://localhost:4182'
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = [], log = []
let n = 0
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  await ctx.addInitScript(() => localStorage.setItem('livery:ai', 'fake')) // M1 가짜 AI
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  const shot = async (name) => { await page.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.png` }); log.push(name) }

  await page.goto(`${base}/`); await page.getByText('심볼 제안 받기').waitFor()
  await shot('home')
  await page.fill('input[name=name]', 'Pellam'); await page.fill('input[name=line]', '물 주는 날을 놓치지 않는 식물 일지')
  await page.getByRole('button', { name: '심볼 제안 받기' }).click()
  await page.waitForURL(/\/b\//)
  await page.getByText(/제안 중 [1-3] \/ 6/).waitFor(); await shot('proposing')
  await page.getByText('6안 중 검사 탈락 1').waitFor(); await shot('proposals-partial-fail')
  await page.locator('.card:not(.failed) button', { hasText: '고르기' }).first().click()
  await page.getByText('고른 안').waitFor()
  await page.getByRole('tab', { name: '심볼', exact: true }).click(); await shot('picked-mark')
  for (const [tab, wait, name] of [['앱 아이콘 3D', 'img.shot', 'view-icon-3d'], ['로고', '.ev-logos svg', 'view-logo'], ['작은 크기', '.ev-smalls img', 'view-small'], ['공유 카드', 'img.shot', 'view-og'], ['홈 화면', '.ev-home', 'view-home']]) {
    await page.getByRole('tab', { name: tab, exact: true }).click(); await page.locator(wait).first().waitFor({ timeout: 60000 }); await page.waitForTimeout(300); await shot(name)
  }
  await page.getByRole('tab', { name: '앱 아이콘 3D' }).click(); await page.locator('img.shot').waitFor({ timeout: 60000 })
  await page.getByRole('button', { name: '유리', exact: true }).click(); await page.waitForTimeout(300)
  await page.locator('input[type=color]').nth(0).fill('#3a73ff'); await page.locator('img.shot').waitFor({ timeout: 60000 }); await page.waitForTimeout(2500)
  await shot('attributes-glass-blue')
  await page.getByRole('button', { name: '변형 만들기' }).click(); await page.locator('.ev-vary .ev-card').first().waitFor(); await shot('variants')
  await page.getByRole('tab', { name: '판', exact: true }).click()
  await page.getByRole('button', { name: '판 저장' }).click(); await shot('version-saved')
  await page.getByRole('tab', { name: '속성' }).click(); await page.getByRole('button', { name: '사틴' }).click()
  await page.getByRole('tab', { name: '판', exact: true }).click(); await page.getByRole('button', { name: '되돌리기' }).click(); await page.waitForTimeout(400); await shot('version-reverted')
  // 점검이 남게: 글자색을 바탕색과 같게
  await page.getByRole('tab', { name: '속성' }).click()
  const paper = await page.locator('input[type=color]').nth(3).inputValue()
  await page.locator('input[type=color]').nth(2).fill(paper)
  await page.getByRole('tab', { name: '점검' }).click(); await page.waitForTimeout(300); await shot('checks-remaining')
  await page.getByRole('link', { name: '내보내기' }).last().click()
  await page.locator('.ap-sheet .ap-warn').waitFor(); await page.waitForTimeout(600); await shot('export-warning')
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.getByRole('button', { name: 'zip 받기' }).click()])
  const zipPath = `${OUT}/${dl.suggestedFilename()}`; await dl.saveAs(zipPath)
  await page.locator('[data-done]').waitFor(); await shot('export-done')
  const names = Object.keys(unzipSync(new Uint8Array(readFileSync(zipPath)))).sort()
  writeFileSync(`${OUT}/zip-list.txt`, names.join('\n') + '\n')
  log.push(`zip: ${dl.suggestedFilename()} ${names.length}개 파일`)
  await page.getByRole('link', { name: '가이드 열기' }).click()
  await page.locator('.gdr-doc').waitFor({ timeout: 120000 }); await page.waitForTimeout(800); await shot('guide')
  await page.goto(`${base}/`); await page.getByText('이 기기의 브랜드').waitFor(); await page.waitForTimeout(300); await shot('home-with-list')
  await page.locator('[data-sample=livery]').click(); await page.getByRole('tab', { name: '앱 아이콘 3D' }).click(); await page.locator('img.shot').waitFor({ timeout: 60000 }); await page.waitForTimeout(300); await shot('sample-livery')
} finally {
  await browser.close(); await server.close()
}
console.log(log.join('\n'))
console.log(errors.length ? `콘솔 오류: ${[...new Set(errors)].join(' | ')}` : '콘솔 오류 없음')
