// dist 를 vercel.json 의 CSP 헤더 그대로 정적 서빙하고, 헤드리스 크롬으로 주요 화면을 돌며 CSP 위반이 없는지 본다 (소리 없음)
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const headers = Object.fromEntries(JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')).headers[0].headers.map((h) => [h.key, h.value]))
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm' }
const server = createServer((req, res) => {
  let p = join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname))
  if (!existsSync(p) || statSync(p).isDirectory()) p = join(dist, 'index.html')
  res.writeHead(200, { ...headers, 'content-type': types[extname(p)] ?? 'application/octet-stream' })
  res.end(readFileSync(p))
})
await new Promise((r) => server.listen(4196, '127.0.0.1', r))
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const problems = []
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  await ctx.addInitScript(() => localStorage.setItem('livery:ai', 'fake'))
  const page = await ctx.newPage()
  page.on('pageerror', (e) => problems.push('pageerror: ' + e))
  page.on('console', (m) => { if (m.type() === 'error' || /content security policy|refused to/i.test(m.text())) problems.push(m.type() + ': ' + m.text()) })
  const base = 'http://127.0.0.1:4196'
  await page.goto(`${base}/`); await page.getByText('심볼 제안 받기').waitFor()
  await page.fill('input[name=name]', 'Pellam'); await page.fill('input[name=line]', '물 주는 날을 놓치지 않는 식물 일지')
  await page.getByRole('button', { name: '심볼 제안 받기' }).click(); await page.waitForURL(/\/b\//)
  await page.getByText(/6안 중 검사 탈락/).waitFor({ timeout: 60000 })
  await page.locator('.card:not(.failed) button', { hasText: '고르기' }).first().click(); await page.getByText('고른 안').waitFor()
  for (const [tab, wait] of [['앱 아이콘 3D', 'img.shot'], ['로고', '.ev-logos svg'], ['작은 크기', '.ev-smalls img'], ['공유 카드', 'img.shot'], ['홈 화면', '.ev-home']]) {
    await page.getByRole('tab', { name: tab, exact: true }).click(); await page.locator(wait).first().waitFor({ timeout: 60000 }); await page.waitForTimeout(300)
  }
  await page.getByRole('link', { name: '내보내기' }).last().click()
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.getByRole('button', { name: 'zip 받기' }).click()])
  console.log('download', dl.suggestedFilename())
  await page.locator('[data-done]').waitFor()
  await page.getByRole('link', { name: '가이드 열기' }).click(); await page.locator('.gdr-doc').waitFor({ timeout: 120000 }); await page.waitForTimeout(800)
} catch (e) { problems.push('flow: ' + e.message.split('\n')[0]) } finally { await browser.close(); server.close() }
console.log(problems.length ? 'PROBLEMS\n' + problems.join('\n') : 'CSP 위반 없음')
process.exit(problems.length ? 1 : 0)
