// 프롬프트 전후 비교 캡처. node scripts/prompt-sheet.mjs before after1 [after2 ...] -> out/m2b/prompt-before-after.png
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { symbolSVG } from '../src/engine/stroke.ts'

const labels = process.argv.slice(2)
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
const rows = labels.map((l) => {
  const r = JSON.parse(readFileSync(`out/m2b/prompt-${l}.json`, 'utf8'))
  const cells = r.list.map((c) => `<figure class="${c.errors.length ? 'bad' : ''}">${symbolSVG(c.mark.strokes, { color: '#f4f1ec', size: 120 })}<figcaption>${esc(c.reason)}${c.errors.length ? `<b>탈락</b>` : ''}</figcaption></figure>`).join('')
  return `<section><h2>${l}<small>${r.agent} ${r.model} · ${r.sec}초 · 통과 ${r.list.filter((c) => !c.errors.length).length}/${r.list.length}</small></h2><div>${cells}</div></section>`
}).join('')
const html = `<meta charset=utf-8><style>body{margin:0;background:#121110;color:#f4f1ef;font:13px/1.4 'Pretendard Variable',Pretendard,sans-serif;padding:24px;width:1200px}
h2{font:600 16px/1 sans-serif;margin:18px 0 10px}h2 small{font-weight:400;color:#8a8380;margin-left:12px}
section>div{display:grid;grid-template-columns:repeat(6,1fr);gap:12px}figure{margin:0;background:#1f1d1c;border-radius:12px;padding:14px;display:grid;gap:8px;justify-items:center}
figure.bad svg{opacity:.35}figcaption{text-align:center;color:#b3adaa;word-break:keep-all}figcaption b{display:block;color:#ef6b6b;margin-top:4px}</style>${rows}`
const b = await chromium.launch({ headless: true })
const p = await b.newPage({ viewport: { width: 1248, height: 400 } })
await p.setContent(html)
await p.screenshot({ path: 'out/m2b/prompt-before-after.png', fullPage: true })
await b.close()
