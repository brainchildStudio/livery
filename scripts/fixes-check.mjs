// 고치기 전(.before-out/)과 후(out/)를 확대해 한 장(out/fixes-check.png)에 나란히 놓음
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { SAMPLES } from '../src/engine/brand.ts'
import { kitRoot } from '../src/engine/files.ts'

const BEFORE = process.argv[2] ?? '.before-out'
const b64 = (p, mime = 'image/png') => `data:${mime};base64,${readFileSync(p).toString('base64')}`
const R = (b) => kitRoot(b)
const crop = (src, x, y, w, h, z) => `<div class="c" style="width:${w * z}px;height:${h * z}px"><img src="${src}" style="width:${1024 * z}px;margin:${-y * z}px 0 0 ${-x * z}px"></div>`
const pair = (title, a, b) => `<div class="pr"><h4>${title}</h4><div class="two"><div><i>전</i>${a}</div><div><i>후</i>${b}</div></div></div>`

const livery = SAMPLES[0], tide = SAMPLES[2]
const px = (dir, bs, n, f) => bs.map((b) => `<img class="fv" src="${b64(`${dir}/${R(b)}/web/favicon-${n}.png`)}">`).join('') + f
const svgImg = (dir, b) => `<img class="lk" src="${b64(`${dir}/${R(b)}/logo/lockup-horizontal-light.svg`, 'image/svg+xml')}">`

const html = `<style>body{margin:0;background:#0b0a09;color:#f4f1ec;font:14px sans-serif;padding:20px 24px;width:1700px}
h4{margin:0 0 8px;font-size:16px}.pr{margin-bottom:26px}.two{display:flex;gap:20px;align-items:flex-start}i{display:block;font-style:normal;color:#9a948c;margin-bottom:4px}
.c{overflow:hidden;border-radius:8px;background:#000}.c img{display:block;max-width:none}
.fv{width:128px;height:128px;image-rendering:pixelated;background:#444;margin-right:8px}.lk{height:90px;background:#fff;padding:10px;border-radius:8px;display:block;margin-bottom:6px}
.g{width:560px;border-radius:8px;display:block}.m{width:1440px;border-radius:8px;display:block}.t{width:340px;border-radius:8px;display:block}</style>
${pair('1. 3D 이음매 (Livery, 이어지는 곳 확대)', crop(b64(`${BEFORE}/${R(livery)}/app-icon/3d-1024.png`), 250, 240, 400, 330, 1.8), crop(b64(`out/${R(livery)}/app-icon/3d-1024.png`), 250, 240, 400, 330, 1.8))}
${pair('2. 가이드 첫 쪽 (Livery)', `<img class="g" src="${b64(`${BEFORE}/${R(livery)}-guide-1.png`)}">`, `<img class="g" src="${b64(`out/${R(livery)}-guide-1.png`)}">`)}
${pair('2b. 가이드 나머지 쪽 (Livery, 후)', [2, 3, 4, 5, 6].map((n) => `<img class="g" style="width:330px;display:inline-block;margin-right:8px" src="${b64(`out/${R(livery)}-guide-${n}.png`)}">`).join(''), '')}
${pair('3. 파비콘 16 / 32 (x8)', px(BEFORE, SAMPLES, 16, '') + px(BEFORE, SAMPLES, 32, ''), px('out', SAMPLES, 16, '') + px('out', SAMPLES, 32, ''))}
${pair('4. 유리 (Tidewell 3D 아이콘)', `<img class="t" src="${b64(`${BEFORE}/${R(tide)}/app-icon/3d-1024.png`)}">`, `<img class="t" src="${b64(`out/${R(tide)}/app-icon/3d-1024.png`)}">`)}
${pair('4b. 재질 4종 (왼쪽부터 클레이·유리·유약·사틴, 후)', `<img class="m" src="${b64(`out/${R(livery)}-materials.png`)}">`, '')}
${pair('5. 로고 SVG 글자 (글꼴 없는 <img> 로 열었을 때)', svgImg(BEFORE, livery) + svgImg(BEFORE, tide), svgImg('out', livery) + svgImg('out', tide))}`
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
try {
  const p = await browser.newPage({ viewport: { width: 1748, height: 600 } })
  await p.setContent(html)
  await p.waitForTimeout(500)
  await p.screenshot({ path: 'out/fixes-check.png', fullPage: true })
} finally { await browser.close() }
console.log('out/fixes-check.png')
