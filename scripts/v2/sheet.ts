// 임시: v2 샘플 시트(평면·외곽선 판·단색·32px·16px·3D). 헤드리스 크롬에서 돌림
import type { Brand } from '../../src/engine/brand.ts'
import { buildStage, renderIcon } from '../../src/engine/scene3d.ts'
import { faviconSmallSVGv2, symbolSVGv2, type Palette } from '../../src/engine/stroke-v2-svg.ts'
import type { MarkV2 } from '../../src/engine/stroke-v2.ts'

const mods = import.meta.glob('../../src/library/marks-v2/*.json', { eager: true, import: 'default' }) as Record<string, MarkV2 & { id: string }>
const marks = Object.values(mods).sort((a, b) => a.id.localeCompare(b.id))
const PALS: Palette[] = [
  { primary: '#1f2a44', secondary: '#7d9cf0', accent: '#f08a4b', ink: '#0d1220' },
  { primary: '#2f6f5e', secondary: '#9bd3b8', accent: '#f2c14e', ink: '#12302a' },
  { primary: '#6a3df0', secondary: '#c8b8ff', accent: '#ff7aa8', ink: '#1c1140' },
]
const FINISHES = ['clay', 'glaze', 'satin', 'glass'] as const

// 앱의 3D 길(scene3d.buildStage)을 그대로 씀: 아이콘 타일 안에 역할별 재질. 마크마다 마감을 돌려 가며
function render3d(m: MarkV2, pal: Palette, i: number): string {
  const brand: Brand = {
    slug: m.id, name: m.id, line: '', field: '', mood: [], type: { head: 'Geist', body: 'Pretendard' }, finish: FINISHES[i % 4],
    colors: { primary: pal.primary, secondary: pal.secondary, accent: pal.accent, ink: pal.ink, paper: '#f4f2ee' }, mark: { ...m, kind: 'shapes' },
  }
  const st = buildStage(brand)
  const url = renderIcon(st, 300, 1).toDataURL('image/png')
  st.renderer.dispose(); st.renderer.forceContextLoss()
  return url
}

const CELL = 150
const root = document.getElementById('root')!
root.style.cssText = `display:grid;grid-template-columns:repeat(2,${CELL * 6 + 5 * 4}px);gap:14px 28px;padding:12px;width:${2 * (CELL * 6 + 20) + 28 + 24}px;font:11px system-ui`
const t0 = performance.now()
marks.forEach((m, i) => {
  const pal = PALS[i % PALS.length]
  const box = document.createElement('div')
  box.style.cssText = `display:grid;grid-template-columns:repeat(6,${CELL}px);gap:4px`
  const cell = (html: string, bg = '#fff') => `<div style="background:${bg};height:${CELL}px;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden">${html}</div>`
  const small = (px: number) => `<div style="display:flex;gap:10px;align-items:center"><div style="width:${px}px;height:${px}px;image-rendering:pixelated;background:#fff;line-height:0">${faviconSmallSVGv2(m, px, { colors: pal })}</div></div>`
  const flat = symbolSVGv2(m, { colors: pal, size: 130, pad: 4 })
  const plate = symbolSVGv2(m, { colors: pal, size: 130, pad: 4, plate: 4 })
  const mono = symbolSVGv2(m, { colors: pal, size: 130, pad: 4, mono: pal.primary })
  const sm = `<div style="display:flex;flex-direction:column;gap:8px;align-items:center"><div style="display:flex;gap:14px;align-items:flex-end"><div style="width:32px;height:32px;line-height:0">${faviconSmallSVGv2(m, 32, { colors: pal })}</div><div style="width:16px;height:16px;line-height:0">${faviconSmallSVGv2(m, 16, { colors: pal })}</div></div><div style="display:flex;gap:18px;align-items:flex-end"><div style="width:32px;height:32px;line-height:0">${faviconSmallSVGv2(m, 32, { colors: pal, mono: pal.primary })}</div><div style="width:16px;height:16px;line-height:0">${faviconSmallSVGv2(m, 16, { colors: pal, mono: pal.primary })}</div></div><div style="color:#888">32 / 16 · 색 / 단색</div></div>`
  void small
  const url = render3d(m, pal, i)
  box.innerHTML = `<div style="grid-column:1/-1"><b>${m.id}</b> <span style="color:#777">${(m as any).reason ?? ''}</span></div>` +
    cell(flat) + cell(plate) + cell(mono) + cell(sm) + cell(`<img src="${url}" width="${CELL}" height="${CELL}">`, '#0b0a09') + cell(`<div style="color:#999">${i + 1}</div>`, '#f4f2ee')
  root.appendChild(box)
})
;(window as any).done = { n: marks.length, ms: Math.round(performance.now() - t0) }
