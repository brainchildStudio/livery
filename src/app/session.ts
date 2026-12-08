import { makeFakeAdapter, makeLocalAdapter, type AiAdapter } from './ai.ts'
import { askBridge, defaultModel, fetchStatus, getPrefs, useFakeAi, usableAgent } from './bridge.ts'
import { openStore, type Store } from './store.ts'

let store: Promise<Store> | null = null
/** 글자 심볼이 든 기록은 화면에 닿기 전에 필요한 글꼴을 읽어 둠(그 뒤 엔진이 바로 윤곽선을 그림) */
async function withGlyphFonts(s: Store): Promise<Store> {
  const { loadGlyphFonts } = await import('./fonts.ts')
  return {
    ...s,
    putBrand: async (b) => { await loadGlyphFonts(b.mark); await s.putBrand(b) },
    getBrand: async (id) => { const r = await s.getBrand(id); await loadGlyphFonts(r?.mark); return r },
    getVersion: async (id) => { const v = await s.getVersion(id); await loadGlyphFonts(v?.snapshot.mark ?? undefined); return v },
    listVersions: async (id) => { const l = await s.listVersions(id); await Promise.all(l.map((v) => loadGlyphFonts(v.snapshot.mark ?? undefined))); return l },
    listBrands: async () => { const l = await s.listBrands(); await Promise.all(l.map((r) => loadGlyphFonts(r.mark))); return l },
  }
}
export const getStore = () => (store ??= openStore().then(withGlyphFonts))

/** 브리지 연결 여부로 고름. 개발용 livery:ai=fake 면 가짜, 연결이 없으면 null(F12 로 안내) */
export async function getAdapter(): Promise<AiAdapter | null> {
  if (useFakeAi()) return makeFakeAdapter()
  const prefs = getPrefs()
  const agent = usableAgent(await fetchStatus(), prefs)
  if (!agent) return null
  const use = { agent, model: agent === prefs.agent ? prefs.model : defaultModel(agent) }
  return makeLocalAdapter((req) => askBridge({ ...req, timeoutMs: 240_000 }, use))
}
