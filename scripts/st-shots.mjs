import { chromium } from 'playwright-core'
import { createServer } from 'vite'
process.chdir(new URL('..', import.meta.url).pathname)
const server = await createServer({ server: { port: 4190, strictPort: true }, logLevel: 'error' }); await server.listen()
const browser = await chromium.launch({ headless: true })
const on = { ok: true, busy: 0, agents: { claude: { installed: true, version: '2.1.337 (Claude Code)', models: [{ id: 'sonnet', label: 'Sonnet' }, { id: 'opus', label: 'Opus' }] }, codex: { installed: false, version: null, models: [] } } }
const errs = []
async function run(tag, w, h, mode, after) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errs.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/ERR_CONNECTION|Failed to load resource/.test(m.text()) && errs.push(m.text()))
  await page.route('**/127.0.0.1:8791/status', (r) => mode === 'on' ? r.fulfill({ json: on }) : mode === 'error' ? r.fulfill({ status: 500, body: 'x' }) : r.abort())
  await page.goto('http://localhost:4190/settings'); await page.waitForTimeout(900)
  if (after) await after(page)
  await page.screenshot({ path: `out/m2-design/ST-${tag}-${w}.png`, fullPage: true })
  await ctx.close()
}
for (const [w, h] of [[1440, 900], [390, 844]]) {
  await run('off', w, h, 'off')
  await run('on', w, h, 'on')
  await run('error', w, h, 'error')
  await run('clear-confirm', w, h, 'on', async (p) => { await p.getByRole('button', { name: '이 기기 데이터 지우기' }).click(); await p.waitForTimeout(200) })
}
console.log('errors', errs)
await browser.close(); await server.close()
