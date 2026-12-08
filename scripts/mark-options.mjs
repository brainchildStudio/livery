// Livery 심볼 후보 비교: 평면 256·32·16px 와 검사 결과를 out/livery-mark-options.png 로. `node scripts/mark-options.mjs`
import { chromium } from 'playwright-core'
import { symbolSVG, validateMark, chainStrokes } from '../src/engine/stroke.ts'

const OPTS = {
  'A 꺾이는 두 줄(동심 호)': [
    { start: [22, 6], ops: [['L', 22, 30], ['A', 30, 30, 8, 180, 90]], lit: [22, 6, 22, 30] },
    { start: [30, 38], ops: [['L', 50, 38]] },
    { start: [8, 6], ops: [['L', 8, 30], ['A', 30, 30, 22, 180, 90], ['L', 50, 52]] },
  ],
  'B 직각 세 줄(겹겹 L)': [0, 1, 2].map((i) => ({ start: [8 + 14 * i, 6], ops: [['L', 8 + 14 * i, 50 - 14 * i], ['L', 50, 50 - 14 * i]], ...(i === 2 ? { lit: [36, 6, 36, 22] } : {}) })),
  'C L 한 줄에 덧칠 한 줄': [
    { start: [12, 6], ops: [['L', 12, 34], ['A', 28, 34, 16, 180, 90]], lit: [12, 6, 12, 22] },
    { start: [28, 50], ops: [['L', 50, 50]] },
    { start: [50, 34], ops: [['L', 30, 34]] },
  ],
}
const cells = Object.entries(OPTS).map(([name, st]) => {
  const r = validateMark(st), ch = chainStrokes(st)
  const svg = (px, bg) => symbolSVG(st, { color: '#e4489b', accent: '#ffa6d4', size: px, pad: 4, gid: 'g' + px + (bg ? 'd' : 'l') + name.length })
  return `<div class="c"><h3>${name}</h3><div class="row"><div class="l">${svg(256)}</div><div class="d">${svg(256, 1)}</div><div class="s"><div class="l">${svg(32)}</div><div class="l">${svg(16)}</div></div></div>
  <p>${r.ok ? '검사 통과' : '실패: ' + r.errors.map((e) => e.message).join(' / ')}${r.warnings.length ? ' (경고 ' + r.warnings.length + ')' : ''} · 획 ${st.length} · 3D 줄 ${ch.length}</p></div>`
}).join('')
const html = `<body style="margin:0;background:#fff;font:14px Pretendard,system-ui;padding:24px;width:1200px"><style>.c{margin-bottom:24px}.row{display:flex;gap:16px;align-items:flex-start}.l{background:#f7f1f3;padding:8px;display:inline-block}.d{background:#121110;padding:8px}.s{display:flex;flex-direction:column;gap:12px}h3{margin:0 0 8px}p{margin:6px 0}</style>${cells}</body>`
const b = await chromium.launch({ headless: true })
const p = await b.newPage({ viewport: { width: 1250, height: 900 }, deviceScaleFactor: 2 })
await p.setContent(html)
await p.screenshot({ path: 'out/livery-mark-options.png', fullPage: true })
await b.close()
for (const [n, st] of Object.entries(OPTS)) console.log(n, JSON.stringify(validateMark(st)))
