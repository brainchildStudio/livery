import { lazy, Suspense } from 'react'
import { usePath } from './router'
import { useLang } from './app/i18n.ts'
import { HomeScreen } from './app/screens/Home'
import { EditorScreen } from './app/screens/Editor'
import { GuideScreen } from './app/screens/Guide'
import { SettingsScreen } from './app/screens/Settings'

// 설계 판·와이어는 개발 서버에서만(배포 빌드에서는 이 분기째 지워져 번들에 안 들어감)
const DevRoutes = import.meta.env.DEV ? lazy(() => import('./DevRoutes')) : null

export function App() {
  useLang() // 언어를 바꾸면 지금 화면 전체를 다시 그림
  const path = usePath().replace(/\/+$/, '') || '/'
  if (DevRoutes && (path.startsWith('/design/') || path.startsWith('/wire/'))) return <Suspense fallback={null}><DevRoutes path={path} /></Suspense>
  // 앱 주소(IA 5절)
  const ed = path.match(/^\/b\/([\w-]+)(\/export)?$/)
  if (ed) return <EditorScreen key={ed[1]} id={ed[1]} exportOpen={!!ed[2]} />
  if (path === '/settings') return <SettingsScreen />
  const gd = path.match(/^\/g\/([\w-]+)$/)
  if (gd) return <GuideScreen id={gd[1]} />
  return <HomeScreen />
}
