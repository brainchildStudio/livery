// 4가지 고침 확인 캡처(1440·390) -> out/fix4/
// 사용: node scripts/fix4-shots.mjs         전체(면 변형·지시, 영어 명함, 클레이 구멍 after, 바탕 고르기)
//       node scripts/fix4-shots.mjs before  클레이 구멍 before 만(고치기 전 코드에서)
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdirSync } from 'node:fs'

const OUT = 'out/fix4'
const only = process.argv[2] === 'before'
mkdirSync(OUT, { recursive: true })
const server = await createServer({ server: { port: 4297, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = 'http://localhost:4297'
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = []

const newPage = async (w, h, lang) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })
  await ctx.addInitScript(([l]) => { localStorage.setItem('livery:ai', 'fake'); localStorage.setItem('livery:lang', l) }, [lang])
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(`${w}: ${e}`))
  page.on('console', (m) => m.type() === 'error' && errors.push(`${w}: ${m.text()}`))
  return { ctx, page }
}
const closeSheet = async (page, wide) => { if (!wide && (await page.locator('.ev-scrim').count())) await page.locator('.ev-scrim').click({ position: { x: 190, y: 20 } }); await page.waitForTimeout(300) }
const openMarks = async (page, wide) => { if (!wide && !(await page.locator('.ap-ed-left').first().isVisible())) await page.locator('.ev-dock button').first().click(); await page.waitForTimeout(200) }
const openRefine = async (page, wide) => { if (!wide) { await closeSheet(page, wide); await page.locator('.ev-dock button').nth(1).click(); await page.waitForTimeout(300) } }
const view = async (page, tab, wait) => { await page.getByRole('tab', { name: tab, exact: true }).click(); await page.locator(wait).first().waitFor({ timeout: 90000 }); await page.waitForTimeout(wait === 'img.shot' ? 2500 : 400) }

// 새 브랜드를 만들고 가짜 6안에서 n 번째(검사 통과 안 기준)를 고름
async function start(page, wide, name, line, nth, lang = 'ko') {
  await page.goto(`${base}/`)
  await page.locator('input[name=name]').waitFor()
  await page.fill('input[name=name]', name); await page.fill('input[name=line]', line)
  await page.locator('form button[type=submit], form .hm-go, button:has-text("심볼 제안 받기"), button:has-text("Get symbol")').first().click()
  await page.waitForURL(/\/b\//)
  await page.locator('.ev-cards .card').nth(5).waitFor({ timeout: 30000 }); await page.waitForTimeout(2500)
  await page.locator('.card:not(.failed) .ev-pick').nth(nth).click()
  await page.waitForTimeout(500)
}

try {
  // 클레이 3D 작은 글자 구멍
  for (const [w, h, tag] of [[1440, 900, 'd'], [390, 844, 'm']]) {
    const wide = w > 860
    const { ctx, page } = await newPage(w, h, 'ko')
    await start(page, wide, 'Mochi', '말랑한 간식 가게', 0)
    await openMarks(page, wide)
    await page.getByRole('tab', { name: '글자', exact: true }).click()
    const kind = async (n) => { await page.locator('.sy-tab .ev-seg button', { hasText: n }).first().click(); await page.waitForTimeout(500) }
    const text = async (v) => { await page.locator('.sy-input').fill(v); await page.waitForTimeout(500) }
    for (const [k, label, v] of [['mono', '모노그램', 'a'], ['word', '워드마크', 'Mochi']]) {
      await openMarks(page, wide); await kind(label); await text(v); await closeSheet(page, wide)
      await view(page, '앱 아이콘 3D', 'img.shot')
      await page.locator('img.shot').first().screenshot({ path: `${OUT}/clay-${k}-${only ? 'before' : 'after'}-${tag}.png` })
      await openMarks(page, wide); await page.getByRole('tab', { name: '글자', exact: true }).click()
    }
    await ctx.close()
  }
  if (!only) for (const [w, h, tag] of [[1440, 900, 'd'], [390, 844, 'm']]) {
    const wide = w > 860
    // 면 마크: 변형 4안, 지시 한 줄
    {
      const { ctx, page } = await newPage(w, h, 'ko')
      await start(page, wide, '한소리', '말이 번지는 소리집', 1)
      await openMarks(page, wide)
      await page.getByRole('button', { name: '변형 만들기' }).click()
      await page.locator('.ev-vary .ev-cards .card').nth(3).waitFor({ timeout: 30000 }); await page.waitForTimeout(800)
      await page.locator('.ev-vary').screenshot({ path: `${OUT}/v2-vary-${tag}.png` })
      await closeSheet(page, wide); await openRefine(page, wide)
      await page.getByRole('tab', { name: 'AI', exact: true }).click()
      await page.getByPlaceholder('예: 더 둥글게').fill('주 색과 보조 색을 바꿔 줘')
      await page.getByRole('button', { name: '적용', exact: true }).click()
      await page.waitForTimeout(2500)
      await page.screenshot({ path: `${OUT}/v2-instruct-${tag}.png` })
      await ctx.close()
    }
    // 영어 명함 탭
    {
      const { ctx, page } = await newPage(w, h, 'en')
      await start(page, wide, 'Hansori', 'A house of sounds', 0, 'en')
      await closeSheet(page, wide)
      await view(page, 'Business card', 'main')
      await page.waitForTimeout(1500)
      await page.screenshot({ path: `${OUT}/card-en-${tag}.png`, fullPage: false })
      await ctx.close()
    }
    // 바탕 고르기: 어두운(기본) / 밝은 / 주색 + 그라데이션
    {
      const { ctx, page } = await newPage(w, h, 'ko')
      await start(page, wide, 'Mochi', '말랑한 간식 가게', 0)
      await closeSheet(page, wide); await openRefine(page, wide)
      for (const [label, name] of [['어두운 바탕', 'dark'], ['밝은 바탕', 'light'], ['주색 바탕', 'brand']]) {
        const grp = page.getByRole('group', { name: '바탕색' })
        await grp.getByRole('button', { name: label, exact: true }).click(); await page.waitForTimeout(500)
        await page.screenshot({ path: `${OUT}/bg-${name}-${tag}.png` })
        await closeSheet(page, wide)
        await view(page, '앱 아이콘 3D', 'img.shot')
        await page.locator('img.shot').first().screenshot({ path: `${OUT}/bg-${name}-3d-${tag}.png` })
        await openRefine(page, wide)
      }
      await page.getByRole('group', { name: '바탕 종류' }).getByRole('button', { name: '그라데이션', exact: true }).click(); await page.waitForTimeout(500)
      await closeSheet(page, wide)
      await view(page, '홈 화면', '.ev-scene, main'); await page.waitForTimeout(1500)
      await page.screenshot({ path: `${OUT}/bg-gradient-home-${tag}.png` })
      await ctx.close()
    }
  }
} catch (e) { console.error(e); process.exitCode = 1 } finally {
  await browser.close(); await server.close()
  console.log(errors.length ? `콘솔 오류 ${errors.length}: ${errors.slice(0, 3).join(' | ')}` : '콘솔 오류 없음')
}
