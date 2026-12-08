import type { WireScreen } from '../registry'
import { SCENES, STATES } from './data'
import { Editor } from './Editor'
import './ed.css'

function Page({ state }: { state: string }) {
  const scene = SCENES.find((s) => s.key === state) ?? SCENES[0]
  return <Editor key={scene.key} scene={scene} />
}

export const screen: WireScreen = { id: 'ED', title: 'ED 편집기', states: STATES, Page }
