// M2 남은 것 캡처 -> out/m2b/. 브리지는 page.route 로 흉내(실제 AI 호출 없음). 시트·이어 가기·지시·칸 다시
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { FIXED_MARKS } from '../src/app/ai-samples.ts'

mkdirSync('out/m2b', { recursive: true })
const OUT = 'out/m2b'
const good = FIXED_MARKS.slice(0, 5)
const squished = { reason: '획 둘이 거의 붙음', strokes: [{ start: [4, 10], ops: [['L', 50, 10]] }, { start: [4, 17], ops: [['L', 50, 17]] }] }
const reply = (m) => JSON.stringify({ marks: m.map((x) => ({ reason: x.reason, strokes: x.strokes })) })
const on = { ok: true, busy: 0, agents: { claude: { installed: true, version: '2.1.337 (Claude Code)', models: [{ id: 'sonnet', label: 'Sonnet' }] }, codex: { installed: false, version: null, models: [] } } }
let up = false
const asked = []
const server = await createServer({ server: { port: 4196, strictPort: true }, logLevel: 'error' }); await server.listen()
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
const errs = []
async function open(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errs.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && !/ERR_FAILED|ERR_CONNECTION|Failed to load resource/.test(m.text()) && errs.push(m.text()))
  await page.route('**/127.0.0.1:8791/status', (r) => (up ? r.fulfill({ json: on }) : r.abort()))
  await page.route('**/127.0.0.1:8791/ask', (r) => {
    const prompt = JSON.parse(r.request().postData() ?? '{}').prompt ?? ''
    const kind = prompt.includes('User instruction') ? 'instruct' : prompt.includes('Return exactly 1 marks') ? 'again' : prompt.includes('letter-based') ? 'A' : 'B'
    asked.push(kind)
    const body = { instruct: [good[2]], again: [good[3]], A: [good[0], good[1], squished], B: [good[2], good[3], good[4]] }[kind]
    return r.fulfill({ json: { text: reply(body), ms: 5 } })
  })
  return { ctx, page }
}
async function newBrand(page) {
  await page.goto('http://localhost:4196/'); await page.waitForSelector('input[name=name]')
  await page.fill('input[name=name]', 'Switchly'); await page.fill('input[name=line]', '집 안 기기를 한 번에 켜고 끄는 스마트홈 앱')
  await page.getByRole('button', { name: '심볼 제안 받기' }).click(); await page.waitForURL(/\/b\//)
}

// 1) 브리지 꺼짐 -> 시트 -> 켜짐 -> 자동으로 이어 감
up = true
{
  const { ctx, page } = await open(1440, 900)
  await newBrand(page) // 홈은 AI 가 꺼져 있으면 새 브랜드를 막으므로 켠 채로 만들고, 편집기에서 끊음
  await page.locator('.ev-state b', { hasText: /6안/ }).first().waitFor({ timeout: 15000 }).catch(async (e) => { await page.screenshot({ path: `${OUT}/debug.png` }); console.log(errs, asked); throw e }); await page.waitForTimeout(300)
  up = false; asked.length = 0
  await page.getByRole('button', { name: '다시 제안' }).click()
  await page.locator('.ai2-sheet').waitFor(); await page.waitForTimeout(500)
  await page.screenshot({ path: `${OUT}/01-sheet-off-1440.png` })
  console.log('시트 문구:', (await page.locator('.ai2-sheet-h').innerText()).replace(/\n/g, ' | '))
  up = true
  // 6초 폴링이 켜짐을 보고 시트가 닫히며 일을 이어 감(버튼을 누르지 않음)
  await page.locator('.ai2-sheet').waitFor({ state: 'detached', timeout: 15000 })
  await page.locator('.ev-state b', { hasText: /6안/ }).first().waitFor({ timeout: 15000 }); await page.waitForTimeout(500)
  console.log('이어 가기 후 호출', asked.join(','), '카드', await page.locator('.ev-cards .ev-card:not(.slot)').count())
  await page.screenshot({ path: `${OUT}/02-resumed-proposals.png` })

  // 칸 다시
  console.log('탈락 칸', await page.locator('.ev-card.failed').count())
  await page.locator('.ev-card.failed').first().scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${OUT}/03-failed-slot.png` })
  await page.getByRole('button', { name: '이 칸만 다시' }).first().click()
  await page.locator('.ev-card.failed').waitFor({ state: 'detached', timeout: 15000 }); await page.waitForTimeout(400)
  console.log('다시 받은 뒤 호출', asked.join(','))
  await page.screenshot({ path: `${OUT}/04-slot-redone.png` })

  // 지시 한 줄
  await page.locator('.card:not(.failed) button', { hasText: '고르기' }).first().click(); await page.getByText('고른 안').first().waitFor()
  await page.getByRole('tab', { name: 'AI', exact: true }).click()
  await page.fill('.ai2-ins input', '더 둥글게'); await page.screenshot({ path: `${OUT}/05-instruct-typed.png` })
  await page.getByRole('button', { name: '적용', exact: true }).click()
  await page.getByText('지시: 더 둥글게').first().waitFor({ timeout: 15000 }); await page.waitForTimeout(500)
  await page.screenshot({ path: `${OUT}/06-instruct-done.png` })
  await page.getByRole('tab', { name: '판', exact: true }).click(); await page.waitForTimeout(300)
  await page.screenshot({ path: `${OUT}/07-instruct-version.png` })
  console.log('판 목록', (await page.locator('.ev-versions li').allInnerTexts()).map((x) => x.replace(/\n/g, ' ')))

  // 연결이 끊긴 채 변형 -> 시트(AI 없이 쓰기 안내는 6안에만)
  up = false
  await page.getByRole('button', { name: '변형 만들기' }).click(); await page.locator('.ai2-sheet').waitFor(); await page.waitForTimeout(300)
  await page.screenshot({ path: `${OUT}/08-sheet-vary.png` })
  console.log('변형 시트', (await page.locator('.ai2-nonai').innerText()).replace(/\n/g, ' | '))
  await ctx.close()
}
// 2) 폰 폭 시트
up = true
{
  const { ctx, page } = await open(390, 844)
  await newBrand(page); await page.locator('.ev-state b', { hasText: /6안/ }).first().waitFor({ timeout: 15000 })
  up = false
  await page.getByRole('button', { name: '다시 제안' }).click(); await page.locator('.ai2-sheet').waitFor(); await page.waitForTimeout(500)
  console.log('390 sheet box', JSON.stringify(await page.locator('.ai2-sheet').boundingBox()), await page.evaluate(() => getComputedStyle(document.querySelector('.ai2-host')).position))
  await page.screenshot({ path: `${OUT}/09-sheet-off-390.png` })
  await ctx.close()
}
console.log('errors', errs)
await browser.close(); await server.close()
