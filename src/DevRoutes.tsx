// 설계 판(/design/*)과 와이어(/wire/*). 개발 서버에서만 불러오고 배포 빌드에는 들어가지 않음(App.tsx 의 import.meta.env.DEV)
import { IaBoard } from './design/IaBoard'
import { FlowBoard } from './design/FlowBoard'
import { WIRES } from './wire/registry'

export default function DevRoutes({ path }: { path: string }) {
  if (path === '/design/ia') return <IaBoard />
  if (path === '/design/flow') return <FlowBoard />
  const wire = path.match(/^\/wire\/([\w-]+)$/)
  const s = wire && WIRES.find((w) => w.id === wire[1])
  if (!s) return null
  const state = new URLSearchParams(window.location.search).get('state') ?? s.states[0]?.key ?? ''
  return <s.Page state={state} />
}
