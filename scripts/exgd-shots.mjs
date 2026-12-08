import { chromium } from 'playwright-core'
import { createServer } from 'vite'
process.chdir(new URL('..', import.meta.url).pathname)
const OUT = 'out/m1-design'
const server = await createServer({ server: { port: 4291, strictPort: true }, logLevel: 'error' }); await server.listen()
const base = 'http://localhost:4291'
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = []
async function seed(page, slug, warn) {
  await page.goto(base + '/')
  return page.evaluate(async ([slug, warn]) => {
    const s = await import('/src/app/session.ts'); const f = await import('/src/app/flow.ts')
    const store = await s.getStore()
    let rec = await f.openSample(store, slug)
    if (warn) rec = await f.editBrand(store, rec, { colors: { ...rec.colors, ink: rec.colors.paper } })
    return rec.id
  }, [slug, warn])
}
try {
  for (const [w, h, tag] of [[1440, 900, ''], [390, 844, '-m']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, acceptDownloads: true, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    const id = await seed(page, 'pellam', false)
    await page.goto(`${base}/b/${id}/export`); await page.locator('.xs-sheet').waitFor(); await page.waitForTimeout(500)
    await page.screenshot({ path: `${OUT}/EX-default${tag}.png` })
    const idw = await seed(page, 'tidewell', true)
    await page.goto(`${base}/b/${idw}/export`); await page.locator('.xs-warn').waitFor(); await page.waitForTimeout(400)
    await page.screenshot({ path: `${OUT}/EX-warn${tag}.png` })
    await page.locator('.xs-warn summary').click(); await page.locator('.xs-parts label').nth(5).click(); await page.waitForTimeout(200)
    await page.screenshot({ path: `${OUT}/EX-warn-open${tag}.png` })
    const idl = await seed(page, 'livery', false)
    await page.goto(`${base}/b/${idl}/export`); await page.locator('.xs-sheet').waitFor(); await page.waitForTimeout(300)
    const dl = page.waitForEvent('download', { timeout: 180000 })
    await page.getByRole('button', { name: 'zip 받기' }).click(); await page.waitForTimeout(500)
    await page.screenshot({ path: `${OUT}/EX-packing${tag}.png` })
    await dl; await page.locator('[data-done]').waitFor(); await page.waitForTimeout(500)
    await page.screenshot({ path: `${OUT}/EX-done${tag}.png` })
    // GD
    for (const [slug, nm] of [['pellam', 'pellam'], ['tidewell', 'tidewell'], ['livery', 'livery']]) {
      if (tag && nm !== 'pellam') continue
      const gid = await seed(page, slug, false)
      await page.goto(`${base}/g/${gid}`)
      if (nm === 'pellam') { await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/GD-loading${tag}.png` }) }
      await page.locator('.gdr-doc').waitFor({ timeout: 180000 }); await page.waitForTimeout(600)
      await page.screenshot({ path: `${OUT}/GD-${nm}-top${tag}.png` })
      if (nm === 'pellam') {
        await page.screenshot({ path: `${OUT}/GD-${nm}-full${tag}.png`, fullPage: true })
        if (!tag) {
          await page.emulateMedia({ media: 'print' }); await page.setViewportSize({ width: 1200, height: 800 }); await page.waitForTimeout(300)
          const over = await page.evaluate(() => [...document.querySelectorAll('.gdr-sec')].map((s) => [s.id, s.scrollHeight, s.clientHeight, [...s.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().bottom > s.getBoundingClientRect().bottom - 60 && !e.closest('.gdr-pg') && e.children.length === 0 && !e.matches('i')).length]))
          console.log('print fit', JSON.stringify(over))
          await page.pdf({ path: `${OUT}/GD-${nm}-print.pdf`, width: '1200px', height: '800px', printBackground: true, preferCSSPageSize: true })
          await page.screenshot({ path: `${OUT}/GD-${nm}-print-full.png`, fullPage: true })
          await page.emulateMedia({ media: 'screen' }); await page.setViewportSize({ width: 1440, height: 900 })
        }
      }
      if (nm !== 'pellam' && !tag) await page.screenshot({ path: `${OUT}/GD-${nm}-full${tag}.png`, fullPage: true })
    }
    await ctx.close()
  }
} finally { await browser.close(); await server.close() }
console.log('errors', errors)
