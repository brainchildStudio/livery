// 로컬 브리지(bridge/index.mjs) 클라이언트. 연결 상태·고른 AI·모델은 이 기기 localStorage 에만 둠
import { useCallback, useEffect, useState } from 'react'

export const DEFAULT_BRIDGE = 'http://127.0.0.1:8791'
/** npm 묶음 livery-bridge(레포 bridge/). Node 기본 모듈만 써서 의존성 없음 */
export const BRIDGE_COMMAND = 'npx livery-bridge'
export const BRIDGE_COMMAND_DEV = 'LIVERY_DEV_ORIGINS=http://localhost:5173 pnpm bridge'
export type AgentId = 'claude' | 'codex'
export interface ModelOpt { id: string; label: string }
export interface AgentInfo { installed: boolean; version: string | null; models: ModelOpt[] }
export type BridgeStatus =
  | { state: 'checking' }
  | { state: 'off' }
  | { state: 'error'; message: string }
  | { state: 'on'; agents: Record<AgentId, AgentInfo>; busy: number }

const K = { url: 'livery:bridge', token: 'livery:bridge-token', agent: 'livery:ai-agent', model: 'livery:ai-model', mode: 'livery:ai' }
// 저장소가 막힌 브라우저에서는 접근만으로 던지고, node 에는 아예 없음
const ls = () => { try { return localStorage } catch { return null } }
export const bridgeUrl = () => ls()?.getItem(K.url) || DEFAULT_BRIDGE
/** 브리지가 켤 때 찍어 주는 연결 코드. 이 기기 localStorage 에만 두고 요청마다 x-livery-token 으로 보냄 */
export const getToken = () => ls()?.getItem(K.token) ?? ''
export function setToken(t: string) {
  if (t.trim()) ls()?.setItem(K.token, t.trim()); else ls()?.removeItem(K.token)
  subs.forEach((f) => f())
}
const authHeaders = (): Record<string, string> => { const t = getToken(); return t ? { 'x-livery-token': t } : {} }
const LOCKED_MSG = '연결 코드가 맞지 않음. 브리지 창에 나온 코드를 다시 붙여 넣기'
/** 개발·시험용: localStorage livery:ai = fake 면 브리지 없이 손으로 쓴 가짜 AI 를 씀 */
export const useFakeAi = () => ls()?.getItem(K.mode) === 'fake'

export interface AiPrefs { agent: AgentId; model: string }
export function getPrefs(): AiPrefs {
  const a = ls()?.getItem(K.agent)
  return { agent: a === 'codex' ? 'codex' : 'claude', model: ls()?.getItem(K.model) ?? defaultModel(a === 'codex' ? 'codex' : 'claude') }
}
/** 기본 제안: Claude 는 Sonnet, Codex 는 CLI 기본값 */
export const defaultModel = (agent: AgentId) => (agent === 'claude' ? 'sonnet' : '')
export function setPrefs(p: AiPrefs) {
  ls()?.setItem(K.agent, p.agent)
  ls()?.setItem(K.model, p.model)
  subs.forEach((f) => f())
}

export async function fetchStatus(base = bridgeUrl(), signal?: AbortSignal): Promise<BridgeStatus> {
  // 연결 코드를 저장한 사람만 내 컴퓨터(127.0.0.1)를 조회. 처음 온 방문자에게는 요청도 콘솔 오류도 없음
  if (!getToken()) return { state: 'off' }
  try {
    const r = await fetch(`${base}/status`, { signal, headers: authHeaders() })
    if (r.status === 401) return { state: 'error', message: LOCKED_MSG }
    if (!r.ok) return { state: 'error', message: `브리지가 ${r.status} 로 답함` }
    const j = await r.json()
    if (!j?.ok || !j.agents) return { state: 'error', message: '브리지 답을 읽지 못함' }
    return { state: 'on', agents: j.agents, busy: j.busy ?? 0 }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return { state: 'checking' }
    return { state: 'off' } // 연결 거절 = 꺼짐
  }
}

export interface AskReq { prompt: string; images?: string[]; timeoutMs?: number }
export async function askBridge(req: AskReq, prefs: AiPrefs = getPrefs(), base = bridgeUrl()): Promise<string> {
  let r: Response
  try {
    r = await fetch(`${base}/ask`, { method: 'POST', headers: { 'content-type': 'application/json', ...authHeaders() }, body: JSON.stringify({ ...req, agent: prefs.agent, model: prefs.model || undefined }) })
  } catch { throw new Error('브리지에 연결되지 않음') }
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error ?? `브리지 오류 ${r.status}`)
  return String(j.text ?? '')
}

/** 연결된 것 중 실제로 쓸 AI. 고른 AI 가 설치돼 있지 않으면 설치된 쪽으로 */
export function usableAgent(s: BridgeStatus, prefs: AiPrefs): AgentId | null {
  if (s.state !== 'on') return null
  if (s.agents[prefs.agent]?.installed) return prefs.agent
  return (['claude', 'codex'] as AgentId[]).find((a) => s.agents[a]?.installed) ?? null
}
export const connected = (s: BridgeStatus) => useFakeAi() || usableAgent(s, getPrefs()) !== null

const subs = new Set<() => void>()
/** 화면에서 연결 상태를 보는 훅. 6초마다 다시 확인 */
export function useBridge(): { status: BridgeStatus; ok: boolean; refresh: () => void; prefs: AiPrefs } {
  const [status, set] = useState<BridgeStatus>(() => (getToken() ? { state: 'checking' } : { state: 'off' }))
  const [prefs, setP] = useState(getPrefs)
  const refresh = useCallback(() => { if (!useFakeAi()) fetchStatus().then(set) }, [])
  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 6000)
    const f = () => { setP(getPrefs()); refresh() } // 연결 코드를 넣으면 바로 다시 확인
    subs.add(f)
    return () => { clearInterval(id); subs.delete(f) }
  }, [refresh])
  return { status, ok: useFakeAi() || usableAgent(status, prefs) !== null, refresh, prefs }
}
