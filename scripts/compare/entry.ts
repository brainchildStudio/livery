// 3D 결 비교용 진입점: 예전 scene3d(old3d.ts)와 지금 scene3d 로 같은 브랜드의 아이콘을 그려 data URL 과 걸린 시간(ms)을 돌려줌
import { SAMPLES, type Brand } from '../../src/engine/brand.ts'
import { FIXED_MARKS } from '../../src/app/ai-samples.ts'
import * as NEW from '../../src/engine/scene3d.ts'
import * as OLD from './old3d.ts'
import * as V1 from './v1.ts'

const COLORS = [['#4f7cff', '#a9c0ff'], ['#1fb58f', '#8ff0d2'], ['#ff8a3d', '#ffd0a8'], ['#9b6bff', '#d3bcff'], ['#e5484d', '#ffb3b3'], ['#16a3b8', '#9fe6f0']]
const brands = (): Brand[] => [
  ...SAMPLES,
  ...FIXED_MARKS.slice(0, 5).map((m, i) => ({ ...SAMPLES[0], slug: m.id, name: m.id, finish: 'clay' as const, colors: { ...SAMPLES[0].colors, primary: COLORS[i][0], secondary: COLORS[i][1] }, mark: m })),
]
declare global { interface Window { ids: () => string[]; draw: (which: 'old' | 'v1' | 'new', id: string, size: number, finish?: string) => { url: string; ms: number } } }
window.ids = () => brands().map((b) => b.slug)
window.draw = (which, id, size, finish) => {
  const b = brands().find((x) => x.slug === id)!
  const M = which === 'old' ? OLD : which === 'v1' ? V1 : NEW
  const t0 = performance.now()
  const bb = finish ? { ...b, finish: finish as Brand['finish'] } : b
  const st = which === 'new' && size <= 96 ? NEW.buildStage(bb, 1.05) : M.buildStage(bb) // v2 는 작은 크기에서 관을 가늘게
  const cv = M.renderIcon(st, size, size >= 512 ? 2 : 3)
  const url = cv.toDataURL('image/png')
  st.renderer.dispose()
  return { url, ms: performance.now() - t0 }
}
