// out/ 의 킷 셋의 주요 파일(3D 아이콘, OG, 가이드 첫 화면, 파비콘 16·32 확대)을 한 장에 모은다
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { SAMPLES as S1 } from '../src/engine/brand.ts'
import { SAMPLES_V2 } from '../src/engine/samples-v2.ts'
const SAMPLES = [...S1, ...SAMPLES_V2]
import { kitRoot } from '../src/engine/files.ts'

const uri = (p) => 'data:image/png;base64,' + readFileSync(p).toString('base64')
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
try {
  // 가이드 첫 화면 캡처
  const shots = {}
  const gp = await browser.newPage({ viewport: { width: 1200, height: 800 } })
  for (const b of SAMPLES) {
    await gp.goto(pathToFileURL(`out/${kitRoot(b)}/guide/brand-guide.html`).href, { waitUntil: 'load' })
    await gp.waitForTimeout(800)
    shots[b.slug] = 'data:image/png;base64,' + (await gp.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 800 } })).toString('base64')
    for (let i = 2; i <= 6; i++) {
      await gp.evaluate((n) => document.querySelectorAll('.sec')[n - 1].scrollIntoView(), i)
      const el = (await gp.$$('.sec'))[i - 1]
      writeFileSync(`out/${kitRoot(b)}-guide-${i}.png`, await el.screenshot())
    }
    writeFileSync(`out/${kitRoot(b)}-guide-1.png`, Buffer.from(shots[b.slug].split(',')[1], 'base64'))
  }
  const rows = SAMPLES.map((b) => {
    const r = `out/${kitRoot(b)}`
    return `<div class="row"><h3>${b.name}</h3>
<img class="i3" src="${uri(`${r}/app-icon/3d-512.png`)}"><img class="og" src="${uri(`${r}/web/og-1200x630.png`)}"><img class="gd" src="${shots[b.slug]}">
<div class="fv"><img src="${uri(`${r}/web/favicon-16.png`)}" style="width:128px;height:128px"><img src="${uri(`${r}/web/favicon-32.png`)}" style="width:128px;height:128px"><span>16 · 32px ×8</span></div></div>`
  }).join('')
  const html = `<style>body{margin:0;background:#0b0a09;color:#f4f1ec;font:14px sans-serif;padding:24px}.row{display:flex;gap:20px;align-items:flex-start;margin-bottom:28px}
h3{width:90px;margin:0;font-size:20px}img{display:block}.i3{width:300px}.og{width:480px;border-radius:8px}.gd{width:480px;border-radius:8px}
.fv{display:flex;flex-wrap:wrap;gap:12px;width:280px}.fv img{image-rendering:pixelated;background:#444}</style>${rows}`
  const p = await browser.newPage({ viewport: { width: 1760, height: 400 } })
  await p.setContent(html)
  await p.screenshot({ path: 'out/contact-sheet.png', fullPage: true })
} finally { await browser.close() }
console.log('out/contact-sheet.png')
